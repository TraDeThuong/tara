import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

const ALLOWED_TAGS = [
  'h1',
  'h2',
  'h3',
  'h4',
  'p',
  'br',
  'hr',
  'ul',
  'ol',
  'li',
  'blockquote',
  'pre',
  'code',
  'strong',
  'em',
  'del',
  'a',
];

/**
 * Render untrusted or CMS-authored Markdown into XSS-safe HTML.
 */
export function renderSafeMarkdown(source: string | null | undefined): string {
  if (!source || !source.trim()) {
    return '';
  }

  const rawHtml = marked.parse(source, {
    async: false,
    gfm: true,
    breaks: true,
  });

  if (typeof rawHtml !== 'string') {
    return '';
  }

  return sanitizeHtml(rawHtml, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      a: ['href', 'target', 'rel'],
      code: ['class'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    transformTags: {
      a: sanitizeHtml.simpleTransform('a', {
        target: '_blank',
        rel: 'noopener noreferrer',
      }),
    },
  });
}
