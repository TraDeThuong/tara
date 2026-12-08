import { Document, isMap, isScalar, isSeq, parse } from 'yaml';

/**
 * Structured import helpers (DEC-049): parse pasted YAML/JSON, validate it with a
 * `@tara/contracts` schema, and serialize templates/current data back to YAML.
 * YAML 1.2 is a superset of JSON, so one parser accepts both formats.
 */

/**
 * Structural subset of a Zod schema (`safeParse`), so the web app does not need a
 * direct `zod` dependency to type `@tara/contracts` schemas.
 */
export interface ImportSchema<T> {
  safeParse(value: unknown):
    | { success: true; data: T }
    | {
        success: false;
        error: { issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }> };
      };
}

export interface ImportIssue {
  /** Dotted path inside the item (`techStack.2`), empty for the item itself. */
  path: string;
  message: string;
}

export type ParsedImport =
  | { kind: 'empty' }
  | { kind: 'error'; message: string }
  | { kind: 'single'; raw: Record<string, unknown> }
  | { kind: 'many'; raw: unknown[] };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Parse pasted text. An object is one item; a list (or a `{ items: [...] }` bulk body) is many.
 */
export function parseStructuredText(text: string): ParsedImport {
  if (!text.trim()) {
    return { kind: 'empty' };
  }

  let value: unknown;
  try {
    value = parse(text, { prettyErrors: true, uniqueKeys: true });
  } catch (err) {
    return {
      kind: 'error',
      message: err instanceof Error ? err.message : 'Unable to parse the pasted text.',
    };
  }

  if (Array.isArray(value)) {
    return { kind: 'many', raw: value };
  }
  if (isPlainObject(value)) {
    const keys = Object.keys(value);
    if (keys.length === 1 && keys[0] === 'items' && Array.isArray(value.items)) {
      return { kind: 'many', raw: value.items };
    }
    return { kind: 'single', raw: value };
  }
  return {
    kind: 'error',
    message: 'Expected one object (a single item) or a list of objects.',
  };
}

export function toImportIssues(error: {
  issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }>;
}): ImportIssue[] {
  return error.issues.map((issue) => ({
    path: issue.path.map(String).join('.'),
    message: issue.message,
  }));
}

/**
 * Group issues of a `{ items: [...] }` validation (or a server error's `details`) by item index.
 * Issues that do not point at an item (`items` too long, …) are returned under `-1`.
 */
export function groupIssuesByItem(
  issues: Array<{ path: string; message: string }>,
): Map<number, ImportIssue[]> {
  const grouped = new Map<number, ImportIssue[]>();
  for (const issue of issues) {
    const match = /^items\.(\d+)(?:\.(.*))?$/.exec(issue.path);
    const index = match ? Number(match[1]) : -1;
    const list = grouped.get(index) ?? [];
    list.push({ path: match?.[2] ?? (match ? '' : issue.path), message: issue.message });
    grouped.set(index, list);
  }
  return grouped;
}

/**
 * Keep only the keys the user actually wrote, so schema defaults (`sortOrder: 0`, `status: DRAFT`)
 * never overwrite values already in the form.
 */
export function pickProvidedKeys<T extends Record<string, unknown>>(
  data: T,
  raw: Record<string, unknown>,
): Partial<T> {
  const picked: Partial<T> = {};
  for (const key of Object.keys(raw) as Array<keyof T & string>) {
    if (key in data) {
      picked[key] = data[key];
    }
  }
  return picked;
}

/** `2024-03-01T00:00:00.000Z` → `2024-03-01` for hand editing; `''`/null stay as-is. */
export function toDateOnly<T extends string | null | undefined>(iso: T): T | string {
  return iso ? iso.slice(0, 10) : iso;
}

/**
 * Serialize to YAML with block scalars for multi-line strings and optional `# hint`
 * comments above keys (only on the first item of a list, to keep templates short).
 */
export function toYaml(
  value: unknown,
  options: { hints?: Record<string, string>; header?: string } = {},
): string {
  // No `&anchor`/`*alias` for repeated objects: every item must be editable on its own.
  const doc = new Document(value, { aliasDuplicateObjects: false });

  const target = isSeq(doc.contents) ? doc.contents.items[0] : doc.contents;
  if (options.hints && isMap(target)) {
    for (const pair of target.items) {
      if (isScalar(pair.key)) {
        const hint = options.hints[String(pair.key.value)];
        if (hint) {
          pair.key.commentBefore = ` ${hint}`;
        }
      }
    }
  }
  if (options.header) {
    doc.commentBefore = options.header
      .split('\n')
      .map((line) => ` ${line}`)
      .join('\n');
  }

  return doc.toString({ lineWidth: 0 });
}
