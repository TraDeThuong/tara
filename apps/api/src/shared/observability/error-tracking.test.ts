/** Sends real SDK traffic to a local fake Sentry server and inspects the bytes that leave the API. */
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { gunzipSync } from 'node:zlib';
import express from 'express';
import { AppError } from '../errors/app-error.js';
import { errorHandler } from '../errors/error-handler.js';
import { toBullMqJobError } from '../queues/redis-connection.js';
import {
  captureError,
  flushErrorTracking,
  initErrorTracking,
  releaseFromImage,
  scrubMessage,
} from './error-tracking.js';

const received: string[] = [];
let sentry: Server;
let api: Server;
let apiUrl: string;

async function listen(server: Server): Promise<number> {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return (server.address() as AddressInfo).port;
}

async function takeEvents(): Promise<string[]> {
  await flushErrorTracking();
  return received.splice(0);
}

before(async () => {
  sentry = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      const body = Buffer.concat(chunks);
      received.push(
        (req.headers['content-encoding'] === 'gzip' ? gunzipSync(body) : body).toString(),
      );
      res.end('{}');
    });
  });
  const sentryPort = await listen(sentry);

  // Before init, capturing is a no-op.
  captureError(new Error('ignored before init'), { source: 'process' });
  initErrorTracking({ dsn: `http://publickey@127.0.0.1:${sentryPort}/1` });

  const app = express();
  app.use(express.json());
  app.post('/jobs/:id', (req) => {
    const kind = String(req.query.kind);
    if (kind === 'client') throw AppError.badRequest('BAD', 'client mistake');
    if (kind === 'upstream') throw new AppError(504, 'LLM_TIMEOUT', 'Gemini request timed out.');
    if (kind === 'json') JSON.parse('my secret cv text');
    const error = new Error(`Failed for owner@example.com "my secret cv text"`);
    Object.assign(error, { details: req.body, cause: new Error("bad 'my secret cv text'") });
    throw error;
  });
  app.use(errorHandler);
  api = createServer(app);
  apiUrl = `http://127.0.0.1:${await listen(api)}`;
});

after(() => {
  api.close();
  api.closeAllConnections();
  sentry.close();
  sentry.closeAllConnections();
});

function post(kind: string): Promise<Response> {
  return fetch(`${apiUrl}/jobs/private-id-123?kind=${kind}&token=query-secret`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      cookie: 'sid=cookie-secret',
      'user-agent': 'visitor-agent',
    },
    body: JSON.stringify({ message: 'body-secret' }),
  });
}

describe('error tracking', () => {
  it('reports an unhandled error without request data or personal content', async () => {
    assert.equal((await post('crash')).status, 500);
    const events = await takeEvents();
    assert.equal(events.length, 1);
    const payload = events[0]!;
    assert.match(payload, /error-tracking\.test/);
    assert.match(payload, /"route":"\/jobs\/:id"/);
    assert.match(payload, /Failed for \[email\]/);
    for (const secret of [
      'secret',
      'owner@example.com',
      'private-id-123',
      'visitor-agent',
      'ignored before init',
      '"user"',
      '"request"',
      '"breadcrumbs"',
      '"server_name"',
      '"ip_address"',
    ]) {
      assert.ok(!payload.includes(secret), `payload leaked ${secret}`);
    }
    assert.ok(!/infer_ip":"auto/.test(payload), 'Sentry must not infer the client IP');
  });

  it('removes input quoted by JSON parse errors', async () => {
    await post('json');
    const [payload] = await takeEvents();
    assert.match(payload!, /SyntaxError/);
    assert.ok(!payload!.includes('secret'));
  });

  it('reports 5xx application errors with their code but not 4xx errors', async () => {
    assert.equal((await post('client')).status, 400);
    assert.equal((await post('upstream')).status, 504);
    const events = await takeEvents();
    assert.equal(events.length, 1);
    assert.match(events[0]!, /"errorCode":"LLM_TIMEOUT"/);
  });

  it('reports the same error again when it happens again', async () => {
    await post('upstream');
    await post('upstream');
    assert.equal((await takeEvents()).length, 2);
  });

  it('reports the original error of a permanently failed job, without Prisma arguments', async () => {
    const prismaError = Object.assign(new Error('Invalid `create()` data: { bio: private bio }'), {
      name: 'PrismaClientKnownRequestError',
      code: 'P2003',
    });
    captureError(toBullMqJobError(prismaError), { source: 'queue', queue: 'q', jobId: '7' });
    const [payload] = await takeEvents();
    assert.match(payload!, /PrismaClientKnownRequestError/);
    assert.match(payload!, /"errorCode":"P2003"/);
    assert.match(payload!, /"jobId":"7"/);
    assert.ok(!payload!.includes('private bio'));
    assert.ok(!payload!.includes('UnrecoverableError'));
  });

  it('keeps identifiers but removes free text, URLs, emails, and tokens from messages', () => {
    assert.equal(
      scrubMessage("Cannot read properties of undefined (reading 'title')"),
      "Cannot read properties of undefined (reading 'title')",
    );
    assert.equal(
      scrubMessage(`connect redis://:pw@redis:6379 a@b.co ${'k'.repeat(40)}\nsecond line`),
      'connect [url] [email] [token]',
    );
  });

  it('builds a release name from the image tag', () => {
    assert.equal(releaseFromImage('ghcr.io/o/tara-api:sha-9b5f9fe'), 'tara-api@sha-9b5f9fe');
    assert.equal(releaseFromImage('localhost:5000/tara-api'), undefined);
    assert.equal(releaseFromImage(undefined), undefined);
  });
});
