/**
 * Unit tests for Journal reading-time calculation and Mail header/HTML sanitization
 * (Stage 5, Step 5.3). DB-free.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { escapeHtml, sanitizeHeaderValue } from '../../shared/mail/mail.provider.js';
import { computeReadingTimeMinutes } from './journal.mappers.js';

describe('computeReadingTimeMinutes', () => {
  it('returns at least 1 minute for empty or short markdown', () => {
    assert.equal(computeReadingTimeMinutes(''), 1);
    assert.equal(computeReadingTimeMinutes('# Hello\n\n```ts\nconst x = 1;\n```'), 1);
  });

  it('ignores fenced code blocks and rounds up at 200 wpm', () => {
    const words = Array.from({ length: 450 }, (_, i) => `word${i}`).join(' ');
    const markdown = `# Title\n\n${words}\n\n\`\`\`ts\n${'code '.repeat(500)}\n\`\`\``;
    assert.equal(computeReadingTimeMinutes(markdown), 3);
  });
});

describe('mail sanitization helpers', () => {
  it('strips CR/LF sequences to block SMTP header injection', () => {
    assert.equal(
      sanitizeHeaderValue('Hello\r\nBcc: attacker@evil.example\nSubject: Hijacked'),
      'Hello Bcc: attacker@evil.example Subject: Hijacked',
    );
  });

  it('escapes HTML special characters', () => {
    assert.equal(
      escapeHtml('<script>alert("xss" & \'1\')</script>'),
      '&lt;script&gt;alert(&quot;xss&quot; &amp; &#39;1&#39;)&lt;/script&gt;',
    );
  });
});
