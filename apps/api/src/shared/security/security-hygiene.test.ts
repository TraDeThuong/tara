/**
 * DB-free security hygiene checks (Stage 5, Step 5.1):
 * log redaction, CSRF origin middleware, rate-limit envelope, admin route guard
 * coverage, and Nuxt public runtime config secret hygiene.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { Writable } from 'node:stream';
import { describe, it } from 'node:test';
import express from 'express';
import { pino } from 'pino';
import { env } from '../config/env.js';
import { AppError } from '../errors/app-error.js';
import { REDACT_PATHS } from '../logging/logger.js';
import { csrfOriginCheck } from '../middleware/csrf-origin.js';
import { createRateLimiter } from '../middleware/rate-limiters.js';

const MODULES_DIR = path.resolve(__dirname, '../../modules');
const NUXT_CONFIG = path.resolve(__dirname, '../../../../web/nuxt.config.ts');

function readModuleFile(relativePath: string): string {
  return readFileSync(path.join(MODULES_DIR, relativePath), 'utf8');
}

/** Middleware chain text between a route path literal and its async handler. */
function routeChain(source: string, method: string, routePath: string): string {
  const marker = `.${method}(\n  '${routePath}',`;
  const start = source.indexOf(marker);
  assert.ok(start >= 0, `route ${method.toUpperCase()} ${routePath} not found`);
  const handlerStart = source.indexOf('async', start);
  return source.slice(start, handlerStart);
}

describe('log redaction', () => {
  it('redacts cookies, auth headers, passwords, API keys, and nested secrets', () => {
    const chunks: string[] = [];
    const sink = new Writable({
      write(chunk, _encoding, callback) {
        chunks.push(chunk.toString());
        callback();
      },
    });
    const testLogger = pino({ redact: { paths: REDACT_PATHS, censor: '[REDACTED]' } }, sink);

    testLogger.info(
      {
        req: {
          headers: {
            cookie: 'sid=secret-cookie',
            authorization: 'Bearer secret-bearer',
            'x-api-key': 'header-api-key',
          },
          body: { password: 'secret-body-password' },
        },
        err: {
          config: {
            headers: { authorization: 'Bearer err-secret', 'x-goog-api-key': 'gem-secret' },
          },
        },
        nested: { apiKey: 'nested-key', smtpPass: 'smtp-secret' },
      },
      'redaction probe',
    );

    const output = chunks.join('');
    for (const secret of [
      'secret-cookie',
      'secret-bearer',
      'header-api-key',
      'secret-body-password',
      'err-secret',
      'gem-secret',
      'nested-key',
      'smtp-secret',
    ]) {
      assert.ok(!output.includes(secret), `log output leaked "${secret}"`);
    }
    assert.ok(output.includes('[REDACTED]'));
  });
});

describe('csrfOriginCheck', () => {
  function runCheck(method: string, headers: Record<string, string>): unknown {
    let received: unknown = 'not-called';
    const req = {
      method,
      get: (name: string) => headers[name.toLowerCase()],
    };
    csrfOriginCheck(req as never, {} as never, (err?: unknown) => {
      received = err;
    });
    return received;
  }

  function assertForbidden(result: unknown): void {
    assert.ok(result instanceof AppError);
    assert.equal(result.statusCode, 403);
    assert.equal(result.code, 'CSRF_ORIGIN_MISMATCH');
  }

  it('lets safe methods through without an origin', () => {
    assert.equal(runCheck('GET', {}), undefined);
  });

  it('rejects mutations without Origin/Referer or from a foreign origin', () => {
    assertForbidden(runCheck('POST', {}));
    assertForbidden(runCheck('PATCH', { origin: 'https://evil.example' }));
  });

  it('accepts mutations from WEB_ORIGIN via Origin or Referer', () => {
    assert.equal(runCheck('DELETE', { origin: env.WEB_ORIGIN }), undefined);
    assert.equal(runCheck('POST', { referer: `${env.WEB_ORIGIN}/admin/skills` }), undefined);
  });
});

describe('createRateLimiter', () => {
  it('returns 429 with the standard error envelope above the limit', async () => {
    const app = express();
    app.post(
      '/test',
      createRateLimiter({ windowMs: 60_000, limit: 2, message: 'Slow down' }),
      (_req, res) => {
        res.json({ ok: true });
      },
    );
    const server = app.listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    const { port } = server.address() as AddressInfo;

    try {
      const statuses: number[] = [];
      let lastBody: unknown = null;
      for (let i = 0; i < 3; i += 1) {
        const response = await fetch(`http://127.0.0.1:${port}/test`, { method: 'POST' });
        statuses.push(response.status);
        lastBody = await response.json();
      }
      assert.deepEqual(statuses, [200, 200, 429]);
      assert.deepEqual(lastBody, { error: { code: 'RATE_LIMITED', message: 'Slow down' } });
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});

describe('admin route guard coverage', () => {
  const adminRouteFiles = [
    'auth/auth.routes.ts',
    'media/media.routes.ts',
    'contact/contact.routes.ts',
    'journal/journal.routes.ts',
    'insights/insights.routes.ts',
    'career-ai/career-ai.routes.ts',
    'portfolio/portfolio.admin.ts',
  ];

  it('every admin router file applies requireAuth', () => {
    for (const file of adminRouteFiles) {
      assert.match(readModuleFile(file), /requireAuth/, `${file} does not use requireAuth`);
    }
  });

  it('every mutating admin route is protected by csrfOriginCheck', () => {
    for (const file of adminRouteFiles) {
      const source = readModuleFile(file);
      const routePattern = /\w+Router\.(post|put|patch|delete)\(\n?\s*'([^']+)'/g;
      for (const match of source.matchAll(routePattern)) {
        const [, method, routePath] = match;
        // Public endpoints (login, public contact) are intentionally CSRF-free.
        if (routePath === '/login' || match[0].startsWith('public')) continue;
        const chain = source.slice(match.index, source.indexOf('async', match.index));
        assert.match(
          chain,
          /csrfOriginCheck/,
          `${file}: ${method!.toUpperCase()} ${routePath} is missing csrfOriginCheck`,
        );
      }
    }
  });

  it('applies careerAiLimiter to every LLM/ingestion entry point', () => {
    const source = readModuleFile('career-ai/career-ai.routes.ts');
    for (const routePath of [
      '/profile-digest/refresh',
      '/jds/upload-pdf',
      '/jds/fetch-url',
      '/jds/:id/structure',
      '/jds/:id/analyze',
      '/jds/:id/cvs/generate',
    ]) {
      assert.match(routeChain(source, 'post', routePath), /careerAiLimiter/, routePath);
    }
    // The limiter must run before the 5MB PDF body is buffered.
    const pdfChain = routeChain(source, 'post', '/jds/upload-pdf');
    assert.ok(pdfChain.indexOf('careerAiLimiter') < pdfChain.indexOf('handlePdfUpload'));
  });

  it('applies limiters to media presign and insights refresh', () => {
    assert.match(
      routeChain(readModuleFile('media/media.routes.ts'), 'post', '/presign'),
      /mediaPresignLimiter/,
    );
    assert.match(
      routeChain(readModuleFile('insights/insights.routes.ts'), 'post', '/refresh'),
      /careerAiLimiter/,
    );
  });
});

describe('Nuxt public runtime config', () => {
  it('does not expose server secrets to the client bundle', () => {
    const source = readFileSync(NUXT_CONFIG, 'utf8');
    const publicStart = source.indexOf('public: {');
    assert.ok(publicStart >= 0, 'runtimeConfig.public block not found');
    const publicBlock = source.slice(publicStart, source.indexOf('}', publicStart));
    assert.doesNotMatch(publicBlock, /API_KEY|apiKey|SECRET|secret|PASSWORD|password|DATABASE_URL|SMTP/i);
  });
});
