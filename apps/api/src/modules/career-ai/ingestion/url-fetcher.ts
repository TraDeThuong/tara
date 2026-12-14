import dns from 'node:dns';
import net from 'node:net';
import * as cheerio from 'cheerio';
import { Agent, type Dispatcher, fetch as undiciFetch } from 'undici';
import { AppError } from '../../../shared/errors/app-error.js';
import { logger } from '../../../shared/logging/logger.js';

export const URL_FETCH_TIMEOUT_MS = 8_000;
export const URL_MAX_BYTES = 2 * 1024 * 1024;
export const URL_MAX_REDIRECTS = 3;

const MIN_HTML_TEXT_CHARS = 80;

const ANTI_BOT_PATTERNS = [
  /cf-browser-verification/i,
  /attention required! \| cloudflare/i,
  /just a moment\.\.\./i,
  /access denied/i,
  /please verify you are a human/i,
  /enable cookies and reload/i,
];

const SPA_SHELL_PATTERNS = [
  /<div id=["'](__nuxt|__next|app|root)["'][^>]*>\s*<\/div>/i,
  /you need to enable javascript to run this app/i,
  /please enable javascript/i,
];

function ipv4ToUint32(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (octet < 0 || octet > 255) return null;
    value = (value << 8) | octet;
  }
  return value >>> 0;
}

function isBlockedIpv4(ip: string): boolean {
  const n = ipv4ToUint32(ip);
  if (n === null) return true;
  const b0 = (n >>> 24) & 0xff;
  const b1 = (n >>> 16) & 0xff;

  if (b0 === 0) return true; // 0.0.0.0/8
  if (b0 === 10) return true; // 10.0.0.0/8
  if (b0 === 100 && b1 >= 64 && b1 <= 127) return true; // 100.64.0.0/10 CGNAT
  if (b0 === 127) return true; // 127.0.0.0/8 loopback
  if (b0 === 169 && b1 === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
  if (b0 === 172 && b1 >= 16 && b1 <= 31) return true; // 172.16.0.0/12
  if (b0 === 192 && b1 === 168) return true; // 192.168.0.0/16
  if (b0 === 192 && b1 === 0) return true; // 192.0.0.0/24 & 192.0.2.0/24
  if (b0 === 198 && (b1 === 18 || b1 === 19 || b1 === 51)) return true; // Benchmarking / TEST-NET-2
  if (b0 === 203 && b1 === 0) return true; // 203.0.113.0/24
  if (b0 >= 224) return true; // Multicast & reserved

  return false;
}

function extractMappedIpv4FromIpv6(ipLower: string): string | null {
  const dottedMatch = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(ipLower);
  if (dottedMatch?.[1]) {
    return dottedMatch[1];
  }
  const hexMatch = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(ipLower);
  if (hexMatch?.[1] && hexMatch[2]) {
    const hi = Number.parseInt(hexMatch[1], 16);
    const lo = Number.parseInt(hexMatch[2], 16);
    return `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
  }
  return null;
}

/**
 * Determine whether an IP address belongs to loopback, private, link-local, metadata,
 * or reserved ranges (including IPv4-mapped IPv6 addresses).
 */
export function isBlockedIp(rawIp: string): boolean {
  const ip = rawIp.split('%')[0]?.trim().toLowerCase() ?? '';
  const family = net.isIP(ip);
  if (family === 4) {
    return isBlockedIpv4(ip);
  }
  if (family === 6) {
    if (ip === '::' || ip === '::1') return true;
    const mappedIpv4 = extractMappedIpv4FromIpv6(ip);
    if (mappedIpv4) {
      return isBlockedIpv4(mappedIpv4);
    }
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // fc00::/7 ULA
    if (/^fe[89ab]/.test(ip)) return true; // fe80::/10 link-local
    if (ip.startsWith('ff')) return true; // ff00::/8 multicast
    return false;
  }
  return true;
}

function validateTargetUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw AppError.badRequest('INVALID_URL', 'The provided URL is malformed.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw AppError.badRequest(
      'INVALID_URL',
      'Only http:// and https:// URLs are supported.',
    );
  }

  // WHATWG URL keeps IPv6 literals bracketed (`[::1]`); strip them so `net.isIP`
  // recognizes the address. Undici connects to IP literals without a DNS lookup,
  // so this check is the only guard for them.
  const host = parsed.hostname.toLowerCase().replace(/^\[(.*)\]$/, '$1');
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw AppError.forbidden(
      'SSRF_BLOCKED',
      'Access to local or internal network hosts is forbidden.',
    );
  }

  if (net.isIP(host) && isBlockedIp(host)) {
    throw AppError.forbidden(
      'SSRF_BLOCKED',
      'Access to private or loopback IP addresses is forbidden.',
    );
  }

  return parsed;
}

type LookupCallback = (
  err: NodeJS.ErrnoException | null,
  address: string | dns.LookupAddress[],
  family?: number,
) => void;

/**
 * DNS lookup that rejects any hostname resolving to a blocked IP. Runs right before
 * the TCP socket opens, preventing DNS-rebinding TOCTOU SSRF attacks (DEC-042).
 */
export function ssrfGuardedLookup(
  hostname: string,
  options: dns.LookupOptions,
  callback: LookupCallback,
): void {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) {
      callback(err, [], 4);
      return;
    }
    if (!addresses || addresses.length === 0) {
      callback(AppError.forbidden('SSRF_BLOCKED', 'Host did not resolve to any IP.'), [], 4);
      return;
    }
    for (const entry of addresses) {
      if (isBlockedIp(entry.address)) {
        callback(
          AppError.forbidden(
            'SSRF_BLOCKED',
            'Target host resolved to a blocked private or loopback IP.',
          ),
          [],
          4,
        );
        return;
      }
    }

    if (options.all) {
      callback(null, addresses);
    } else {
      const first = addresses[0]!;
      callback(null, first.address, first.family);
    }
  });
}

function createSsrfGuardedAgent(): Agent {
  return new Agent({
    connect: {
      lookup: ssrfGuardedLookup,
    },
  });
}

async function readResponseWithCap(
  response: Awaited<ReturnType<typeof undiciFetch>>,
  maxBytes: number,
): Promise<string> {
  const declaredLength = Number(response.headers.get('content-length') ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    throw new AppError(
      413,
      'PAYLOAD_TOO_LARGE',
      'Remote page exceeds the 2MB download limit.',
    );
  }

  if (!response.body) {
    return '';
  }

  const reader = response.body.getReader();
  const chunks: Buffer[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new AppError(
        413,
        'PAYLOAD_TOO_LARGE',
        'Remote page exceeds the 2MB download limit.',
      );
    }
    chunks.push(Buffer.from(value));
  }

  return Buffer.concat(chunks).toString('utf8');
}

export interface UrlExtractionResult {
  rawText: string;
  pageTitle: string | null;
  finalUrl: string;
  redirectCount: number;
}

/**
 * Fetch a remote job posting URL with lookup-level SSRF protection, manual redirect
 * verification (max 3 hops), timeout & size caps, and HTML-to-text extraction.
 */
export interface UrlFetchTestOverrides {
  /**
   * Test-only transport (e.g. undici `MockAgent`). Replaces the DNS-level guard,
   * but URL/redirect validation (`validateTargetUrl`) still runs on every hop.
   */
  dispatcher?: Dispatcher;
  timeoutMs?: number;
}

export async function extractTextFromJobUrl(
  rawUrl: string,
  overrides?: UrlFetchTestOverrides,
): Promise<UrlExtractionResult> {
  let currentUrl = validateTargetUrl(rawUrl);
  const ownsAgent = !overrides?.dispatcher;
  const agent: Dispatcher = overrides?.dispatcher ?? createSsrfGuardedAgent();
  const timeoutMs = overrides?.timeoutMs ?? URL_FETCH_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let redirectCount = 0;

  try {
    let response = await undiciFetch(currentUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      dispatcher: agent,
      signal: controller.signal,
      headers: {
        'User-Agent': 'TARA-CareerAssistant/1.0 (+https://tara.local)',
        Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.1',
      },
    });

    while (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      await response.body?.cancel().catch(() => {});

      if (!location) {
        throw AppError.unprocessable(
          'URL_BLOCKED',
          'Remote URL returned a redirect without a target location.',
        );
      }

      redirectCount += 1;
      if (redirectCount > URL_MAX_REDIRECTS) {
        throw AppError.unprocessable(
          'URL_BLOCKED',
          `Remote URL exceeded the maximum of ${URL_MAX_REDIRECTS} redirects.`,
        );
      }

      currentUrl = validateTargetUrl(new URL(location, currentUrl).toString());
      response = await undiciFetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        dispatcher: agent,
        signal: controller.signal,
        headers: {
          'User-Agent': 'TARA-CareerAssistant/1.0 (+https://tara.local)',
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.1',
        },
      });
    }

    if (response.status === 403 || response.status === 429) {
      throw AppError.unprocessable(
        'URL_BLOCKED',
        'Target site blocked automated access (anti-bot protection). Please copy and paste the JD text manually.',
      );
    }

    if (!response.ok) {
      throw AppError.unprocessable(
        'URL_BLOCKED',
        `Target site responded with HTTP ${response.status}. Please copy and paste the JD text manually.`,
      );
    }

    const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
    const rawBody = await readResponseWithCap(response, URL_MAX_BYTES);

    if (contentType.includes('text/plain')) {
      return {
        rawText: rawBody,
        pageTitle: null,
        finalUrl: currentUrl.toString(),
        redirectCount,
      };
    }

    if (ANTI_BOT_PATTERNS.some((pattern) => pattern.test(rawBody))) {
      throw AppError.unprocessable(
        'URL_BLOCKED',
        'Target page appears to be an anti-bot verification challenge. Please paste the JD text manually.',
      );
    }

    const $ = cheerio.load(rawBody);
    const pageTitle = $('title').first().text().trim() || null;

    $(
      [
        'script',
        'style',
        'noscript',
        'svg',
        'iframe',
        'nav',
        'footer',
        'header',
        'aside',
        'form',
        '[role="complementary"]',
        '[role="navigation"]',
        '[role="banner"]',
        '[role="contentinfo"]',
        '.sidebar',
        '#sidebar',
        '.related-posts',
        '.related_posts',
        '#related-posts',
        '.yarpp-related',
        '.sharedaddy',
        '.social-share',
        '.post-share',
        '.comments',
        '#comments',
        '.breadcrumb',
        '.breadcrumbs',
      ].join(', '),
    ).remove();

    // Minified pages have no whitespace between tags; without explicit breaks `.text()`
    // glues neighbouring items together ("RequirementsDockerReact2+ years").
    $('br').replaceWith('\n');
    $(
      'p, div, section, article, header, footer, ul, ol, li, dl, dt, dd, tr, table, blockquote, pre, h1, h2, h3, h4, h5, h6',
    ).each((_, element) => {
      $(element).prepend('\n').append('\n');
    });
    $('td, th').append(' ');

    const containerSelectors = [
      'article .entry-content',
      'article .post-content',
      '.entry-content',
      '.post-content',
      'article',
      'main',
      '[role="main"]',
    ];
    let extractedText = '';
    for (const selector of containerSelectors) {
      const candidate = $(selector).first().text().trim();
      if (candidate.length >= MIN_HTML_TEXT_CHARS) {
        extractedText = candidate;
        break;
      }
    }
    const rawText = (extractedText || $('body').text()).trim();

    if (
      rawText.length < MIN_HTML_TEXT_CHARS &&
      SPA_SHELL_PATTERNS.some((pattern) => pattern.test(rawBody))
    ) {
      throw AppError.unprocessable(
        'URL_JS_REQUIRED',
        'This job page requires client-side JavaScript to render content. Please copy and paste the JD text manually.',
      );
    }

    if (rawText.length === 0) {
      throw AppError.unprocessable(
        'URL_JS_REQUIRED',
        'No readable job description text could be extracted from this page. Please paste the JD text manually.',
      );
    }

    return {
      rawText,
      pageTitle,
      finalUrl: currentUrl.toString(),
      redirectCount,
    };
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new AppError(
        504,
        'URL_TIMEOUT',
        `Fetching the job posting URL timed out after ${timeoutMs / 1000}s.`,
      );
    }
    logger.warn({ err, url: currentUrl.toString() }, 'URL JD fetch failed');
    throw AppError.unprocessable(
      'URL_BLOCKED',
      'Unable to fetch the job posting URL. Please copy and paste the JD text manually.',
    );
  } finally {
    clearTimeout(timer);
    if (ownsAgent) {
      await agent.close().catch(() => {});
    }
  }
}
