import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { JD_MAX_CHARS } from '@tara/contracts';
import { MockAgent } from 'undici';
import { AppError } from '../../../shared/errors/app-error.js';
import { assertValidNormalizedJd, computeContentHash, normalizeJdText } from './jd-normalizer.js';
import { checkJdQuality } from './jd-quality-checker.js';
import {
  extractTextFromJobUrl,
  isBlockedIp,
  ssrfGuardedLookup,
  URL_MAX_BYTES,
} from './url-fetcher.js';

function assertAppError(err: unknown, statusCode: number, code: string): true {
  assert.ok(err instanceof AppError, `expected AppError, got ${String(err)}`);
  assert.equal(err.statusCode, statusCode);
  assert.equal(err.code, code);
  return true;
}

const LONG_JD = [
  'Frontend Developer (Vue / Nuxt)',
  'Responsibilities: build and maintain customer-facing web applications with Vue 3 and Nuxt.',
  'Requirements: 2+ years of TypeScript, experience with REST APIs, Git, and automated testing.',
  'Nice to have: Tailwind CSS, PostgreSQL, Docker.',
].join('\n');

// ---------------------------------------------------------------------------
// JD normalizer
// ---------------------------------------------------------------------------

describe('jd-normalizer', () => {
  it('removes control characters, unifies line endings, and collapses whitespace', () => {
    const raw = '  Role:\u0000 Engineer\x07\r\n\r\n\r\n\r\nTabs\t\tand   spaces  \rEnd  ';
    assert.equal(normalizeJdText(raw), 'Role: Engineer\n\nTabs and spaces\nEnd');
  });

  it('is idempotent and produces a stable content hash', () => {
    const once = normalizeJdText(`${LONG_JD}\n\n\n`);
    assert.equal(normalizeJdText(once), once);
    assert.equal(computeContentHash(once), computeContentHash(normalizeJdText(LONG_JD)));
    assert.match(computeContentHash(once), /^[0-9a-f]{64}$/);
  });

  it('rejects empty and oversized text', () => {
    assert.throws(() => assertValidNormalizedJd(''), (err) =>
      assertAppError(err, 400, 'VALIDATION_ERROR'),
    );
    assert.throws(() => assertValidNormalizedJd('x'.repeat(JD_MAX_CHARS + 1)), (err) =>
      assertAppError(err, 400, 'VALIDATION_ERROR'),
    );
    assert.doesNotThrow(() => assertValidNormalizedJd('x'.repeat(JD_MAX_CHARS)));
  });
});

// ---------------------------------------------------------------------------
// JD quality checker
// ---------------------------------------------------------------------------

describe('jd-quality-checker', () => {
  it('marks a clean pasted JD READY', () => {
    const report = checkJdQuality(LONG_JD, 'PASTE');
    assert.deepEqual(report.warnings, []);
    assert.equal(report.recommendedStatus, 'READY');
    assert.ok(report.wordCount > 20);
  });

  it('always requires review for PDF and URL sources', () => {
    assert.equal(checkJdQuality(LONG_JD, 'PDF').recommendedStatus, 'NEEDS_REVIEW');
    assert.equal(checkJdQuality(LONG_JD, 'URL').recommendedStatus, 'NEEDS_REVIEW');
  });

  it('flags short text, garbled font glyphs, and webpage boilerplate', () => {
    assert.ok(checkJdQuality('Short JD', 'PASTE').warnings.some((w) => w.includes('very short')));

    const garbled = `${LONG_JD}${'�'.repeat(40)}`;
    const garbledReport = checkJdQuality(garbled, 'PASTE');
    assert.ok(garbledReport.garbledRatio > 0.05);
    assert.equal(garbledReport.recommendedStatus, 'NEEDS_REVIEW');

    const boilerplate = `${LONG_JD}\nAccept all cookies\nPrivacy Policy\nTerms of Use\nSign in to apply`;
    assert.ok(
      checkJdQuality(boilerplate, 'PASTE').warnings.some((w) => w.includes('boilerplate')),
    );
  });
});

// ---------------------------------------------------------------------------
// SSRF matrix
// ---------------------------------------------------------------------------

describe('url-fetcher SSRF guard', () => {
  it('classifies private, loopback, metadata, and reserved IPs as blocked', () => {
    for (const ip of [
      '127.0.0.1',
      '10.0.0.1',
      '172.16.5.4',
      '192.168.1.1',
      '169.254.169.254',
      '100.64.0.1',
      '0.0.0.0',
      '224.0.0.1',
      '::1',
      '::',
      '::ffff:127.0.0.1',
      '::ffff:7f00:1',
      'fd00::1',
      'fe80::1',
      'not-an-ip',
    ]) {
      assert.equal(isBlockedIp(ip), true, `${ip} should be blocked`);
    }
    for (const ip of ['8.8.8.8', '1.1.1.1', '172.32.0.1', '2606:4700:4700::1111']) {
      assert.equal(isBlockedIp(ip), false, `${ip} should be allowed`);
    }
  });

  it('rejects blocked URLs before any network access', async () => {
    const cases: Array<[string, number, string]> = [
      ['http://127.0.0.1/admin', 403, 'SSRF_BLOCKED'],
      ['http://localhost:4000/', 403, 'SSRF_BLOCKED'],
      ['http://api.internal/', 403, 'SSRF_BLOCKED'],
      ['http://10.0.0.1/', 403, 'SSRF_BLOCKED'],
      ['http://169.254.169.254/latest/meta-data/', 403, 'SSRF_BLOCKED'],
      ['http://[::1]/', 403, 'SSRF_BLOCKED'],
      ['http://[::ffff:127.0.0.1]/', 403, 'SSRF_BLOCKED'],
      ['file:///etc/passwd', 400, 'INVALID_URL'],
      ['ftp://example.com/jd.txt', 400, 'INVALID_URL'],
      ['not a url', 400, 'INVALID_URL'],
    ];
    for (const [url, status, code] of cases) {
      await assert.rejects(extractTextFromJobUrl(url), (err) => assertAppError(err, status, code), url);
    }
  });

  it('blocks hostnames whose DNS resolution is private (DNS-rebinding guard)', async () => {
    const error = await new Promise<unknown>((resolve) => {
      ssrfGuardedLookup('localhost', {}, (err) => resolve(err));
    });
    assertAppError(error, 403, 'SSRF_BLOCKED');
  });
});

// ---------------------------------------------------------------------------
// URL fetch behaviour against a mocked HTTP transport
// ---------------------------------------------------------------------------

describe('url-fetcher HTTP handling (undici MockAgent)', () => {
  const ORIGIN = 'https://jobs.example.com';
  let mockAgent: MockAgent;

  before(() => {
    mockAgent = new MockAgent();
    mockAgent.disableNetConnect();
  });

  after(async () => {
    await mockAgent.close();
  });

  const html = (body: string, title = 'Frontend Developer') =>
    `<!doctype html><html><head><title>${title}</title><script>track()</script></head><body><nav>Home Jobs</nav>${body}<footer>© Example</footer></body></html>`;

  it('extracts the main article text and strips navigation chrome', async () => {
    mockAgent
      .get(ORIGIN)
      .intercept({ path: '/jobs/1', method: 'GET' })
      .reply(200, html(`<main><h1>Frontend Developer</h1><p>${LONG_JD}</p></main>`), {
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });

    const result = await extractTextFromJobUrl(`${ORIGIN}/jobs/1`, { dispatcher: mockAgent });
    assert.equal(result.pageTitle, 'Frontend Developer');
    assert.equal(result.redirectCount, 0);
    assert.ok(result.rawText.includes('Vue 3 and Nuxt'));
    assert.equal(result.rawText.includes('track()'), false);
    assert.equal(result.rawText.includes('Home Jobs'), false);
  });

  it('keeps list items and table cells apart on minified pages', async () => {
    mockAgent
      .get(ORIGIN)
      .intercept({ path: '/jobs/minified', method: 'GET' })
      .reply(
        200,
        html(`<main><h2>Requirements</h2><ul><li>Docker</li><li>React</li></ul><table><tr><td>2+ years</td><td>Go<br>Kafka</td></tr></table><p>${LONG_JD}</p></main>`),
        { headers: { 'content-type': 'text/html' } },
      );
    const { rawText } = await extractTextFromJobUrl(`${ORIGIN}/jobs/minified`, { dispatcher: mockAgent });
    assert.match(rawText, /Requirements\s+Docker\s+React\s+2\+ years\s+Go\s+Kafka/);
  });

  it('follows up to 3 redirects and reports the final URL', async () => {
    const pool = mockAgent.get(ORIGIN);
    pool.intercept({ path: '/r1', method: 'GET' }).reply(301, '', { headers: { location: '/r2' } });
    pool.intercept({ path: '/r2', method: 'GET' }).reply(302, '', { headers: { location: '/final' } });
    pool
      .intercept({ path: '/final', method: 'GET' })
      .reply(200, html(`<article>${LONG_JD}</article>`), { headers: { 'content-type': 'text/html' } });

    const result = await extractTextFromJobUrl(`${ORIGIN}/r1`, { dispatcher: mockAgent });
    assert.equal(result.redirectCount, 2);
    assert.equal(result.finalUrl, `${ORIGIN}/final`);
  });

  it('rejects redirect chains longer than 3 hops', async () => {
    const pool = mockAgent.get(ORIGIN);
    for (let i = 1; i <= 4; i += 1) {
      pool
        .intercept({ path: `/loop${i}`, method: 'GET' })
        .reply(302, '', { headers: { location: `/loop${i + 1}` } });
    }
    await assert.rejects(
      extractTextFromJobUrl(`${ORIGIN}/loop1`, { dispatcher: mockAgent }),
      (err) => assertAppError(err, 422, 'URL_BLOCKED'),
    );
  });

  it('blocks redirects that point to private or metadata addresses', async () => {
    const pool = mockAgent.get(ORIGIN);
    for (const [path, target] of [
      ['/to-metadata', 'http://169.254.169.254/latest/meta-data/'],
      ['/to-loopback', 'http://127.0.0.1:4000/api/v1/admin'],
      ['/to-localhost', 'http://localhost/'],
      ['/to-private', 'http://192.168.0.10/'],
      ['/to-ipv6-loopback', 'http://[::1]:4000/'],
    ] as const) {
      pool.intercept({ path, method: 'GET' }).reply(302, '', { headers: { location: target } });
      await assert.rejects(
        extractTextFromJobUrl(`${ORIGIN}${path}`, { dispatcher: mockAgent }),
        (err) => assertAppError(err, 403, 'SSRF_BLOCKED'),
        target,
      );
    }
  });

  it('maps anti-bot / blocked responses to URL_BLOCKED', async () => {
    const pool = mockAgent.get(ORIGIN);
    pool.intercept({ path: '/forbidden', method: 'GET' }).reply(403, 'Forbidden');
    pool
      .intercept({ path: '/challenge', method: 'GET' })
      .reply(200, html('<p>Just a moment...</p>', 'Attention Required! | Cloudflare'), {
        headers: { 'content-type': 'text/html' },
      });

    for (const path of ['/forbidden', '/challenge']) {
      await assert.rejects(
        extractTextFromJobUrl(`${ORIGIN}${path}`, { dispatcher: mockAgent }),
        (err) => assertAppError(err, 422, 'URL_BLOCKED'),
      );
    }
  });

  it('detects empty SPA shells that need JavaScript', async () => {
    mockAgent
      .get(ORIGIN)
      .intercept({ path: '/spa', method: 'GET' })
      .reply(200, '<html><body><div id="app"></div></body></html>', {
        headers: { 'content-type': 'text/html' },
      });
    await assert.rejects(
      extractTextFromJobUrl(`${ORIGIN}/spa`, { dispatcher: mockAgent }),
      (err) => assertAppError(err, 422, 'URL_JS_REQUIRED'),
    );
  });

  it('rejects payloads above the 2MB cap', async () => {
    mockAgent
      .get(ORIGIN)
      .intercept({ path: '/huge', method: 'GET' })
      .reply(200, 'a'.repeat(URL_MAX_BYTES + 1), { headers: { 'content-type': 'text/plain' } });
    await assert.rejects(
      extractTextFromJobUrl(`${ORIGIN}/huge`, { dispatcher: mockAgent }),
      (err) => assertAppError(err, 413, 'PAYLOAD_TOO_LARGE'),
    );
  });

  it('times out slow servers with 504 URL_TIMEOUT', async () => {
    mockAgent
      .get(ORIGIN)
      .intercept({ path: '/slow', method: 'GET' })
      .reply(200, 'late')
      .delay(500);
    await assert.rejects(
      extractTextFromJobUrl(`${ORIGIN}/slow`, { dispatcher: mockAgent, timeoutMs: 50 }),
      (err) => assertAppError(err, 504, 'URL_TIMEOUT'),
    );
  });
});
