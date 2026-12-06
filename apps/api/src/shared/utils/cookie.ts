function decodeCookieValue(rawValue: string): string {
  try {
    return decodeURIComponent(rawValue);
  } catch {
    return rawValue;
  }
}

/**
 * Parse a raw HTTP `Cookie` header string into a key-value map.
 * Keeps the first occurrence of each cookie name and ignores malformed segments.
 */
export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) {
    return {};
  }

  const cookies: Record<string, string> = {};
  const pairs = cookieHeader.split(';');

  for (const pair of pairs) {
    const trimmed = pair.trim();
    if (!trimmed) {
      continue;
    }

    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }

    const name = trimmed.slice(0, eqIndex).trim();
    if (!name || Object.prototype.hasOwnProperty.call(cookies, name)) {
      continue;
    }

    const rawValue = trimmed.slice(eqIndex + 1).trim();
    cookies[name] = decodeCookieValue(rawValue);
  }

  return cookies;
}

/**
 * Read a single named cookie from a raw HTTP `Cookie` header.
 */
export function getCookie(cookieHeader: string | undefined, name: string): string | undefined {
  const cookies = parseCookies(cookieHeader);
  return Object.prototype.hasOwnProperty.call(cookies, name) ? cookies[name] : undefined;
}
