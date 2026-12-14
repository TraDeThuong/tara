/**
 * Unit tests for Journal reading-time calculation, principle link sanitization,
 * and Mail header/HTML sanitization (Stage 5, Step 5.3 + DEC-061). DB-free.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { describe, it } from 'node:test';
import { escapeHtml, sanitizeHeaderValue } from '../../shared/mail/mail.provider.js';
import {
  computeReadingTimeMinutes,
  mapJournalProfileDto,
  parseStoredJournalValues,
} from './journal.mappers.js';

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

describe('journal profile value mapping & public draft sanitization', () => {
  const publishedPostId = randomUUID();
  const draftPostId = randomUUID();
  const now = new Date('2026-12-14T00:00:00.000Z');
  const record = {
    id: randomUUID(),
    ownerId: randomUUID(),
    headline: 'Behind the Systems',
    subheadline: null,
    storyMarkdown: 'Story',
    valuesJson: [
      {
        code: '01 / CLARITY',
        title: 'Architecture Before Hype',
        description: 'Keep boundaries crisp.',
        postId: publishedPostId,
      },
      {
        code: '02 / DEPTH',
        title: 'Evidence Over Claims',
        description: 'Measure everything.',
        postId: draftPostId,
      },
    ],
    futureMarkdown: 'Future',
    horizonsJson: [],
    isPublished: true,
    createdAt: now,
    updatedAt: now,
  };

  it('preserves raw postId in admin mode while keeping linkedPost null', () => {
    const dto = mapJournalProfileDto(record);
    assert.equal(dto.values[0]?.postId, publishedPostId);
    assert.equal(dto.values[0]?.linkedPost, null);
    assert.equal(dto.values[1]?.postId, draftPostId);
    assert.equal(dto.values[1]?.linkedPost, null);
  });

  it('strips unpublished postId and hydrates only published linkedPost in public mode', () => {
    const linkedPostsById = new Map([
      [
        publishedPostId,
        {
          id: publishedPostId,
          slug: 'architecture-before-hype',
          title: 'Architecture Before Hype',
          readingTimeMinutes: 4,
          projectEvidenceCount: 2,
          experienceEvidenceCount: 1,
        },
      ],
    ]);

    const dto = mapJournalProfileDto(record, { linkedPostsById, publicMode: true });
    assert.equal(dto.values[0]?.postId, publishedPostId);
    assert.equal(dto.values[0]?.linkedPost?.slug, 'architecture-before-hype');
    assert.equal(dto.values[1]?.postId, null);
    assert.equal(dto.values[1]?.linkedPost, null);
  });

  it('parses malformed valuesJson safely as empty array', () => {
    assert.deepEqual(parseStoredJournalValues('invalid'), []);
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
