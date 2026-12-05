import { assertPublicHttpUrl, assertSafeHttpUrl, UrlSafetyError } from './url-safety';
import { extractUrlPreviewMetadata, type UrlPreviewMetadata } from './news.parser';

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

const USER_AGENT = 'EcoNewsBot/1.0 (+https://econews.app; article preview)';

const ALLOWED_CONTENT_TYPES = ['text/html', 'application/xhtml+xml'];

export interface UrlPreviewResult extends UrlPreviewMetadata {
  url: string;
  canonicalUrl: string;
}

export interface FetchUrlPreviewOptions {
  timeoutMs: number;
  maxBytes: number;
  maxRedirects: number;
  fetchImpl?: typeof fetch;
}

async function readLimitedText(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) {
    return '';
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (total < maxBytes) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      const remaining = maxBytes - total;
      const chunk = value.byteLength > remaining ? value.subarray(0, remaining) : value;
      chunks.push(chunk);
      total += chunk.byteLength;
    }
  } finally {
    void reader.cancel().catch(() => undefined);
  }

  return Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))).toString('utf8');
}

/**
 * Fetches an article page with SSRF protection: every hop is re-validated
 * against private/reserved addresses, redirects are followed manually and
 * capped, and the response body is size-limited.
 */
export async function fetchUrlPreview(
  rawUrl: string,
  options: FetchUrlPreviewOptions,
): Promise<UrlPreviewResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  let current = await assertPublicHttpUrl(rawUrl);

  for (let hop = 0; hop <= options.maxRedirects; hop += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs);

    try {
      const response = await fetchImpl(current, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        credentials: 'omit',
        headers: {
          accept: 'text/html,application/xhtml+xml',
          'user-agent': USER_AGENT,
        },
      });

      if (REDIRECT_STATUSES.has(response.status)) {
        const location = response.headers.get('location');

        if (!location) {
          throw new UrlSafetyError(
            'INVALID_URL',
            'The page returned a redirect without a location.',
          );
        }

        const next = new URL(location, current);

        // The redirect target is untrusted input, so it goes through the full check.
        current = await assertPublicHttpUrl(next);
        continue;
      }

      if (!response.ok) {
        throw new UrlSafetyError(
          'INVALID_URL',
          `The page could not be fetched (status ${response.status}).`,
        );
      }

      const contentType = (response.headers.get('content-type') ?? '').toLowerCase();

      if (!ALLOWED_CONTENT_TYPES.some((type) => contentType.includes(type))) {
        throw new UrlSafetyError('INVALID_URL', 'Only HTML pages can be previewed.');
      }

      const html = await readLimitedText(response, options.maxBytes);
      const metadata = extractUrlPreviewMetadata(html, current);

      return {
        url: current.toString(),
        canonicalUrl: current.toString(),
        ...metadata,
      };
    } catch (error) {
      if (error instanceof UrlSafetyError) {
        throw error;
      }

      if (error instanceof Error && error.name === 'AbortError') {
        throw new UrlSafetyError('INVALID_URL', 'The page took too long to respond.');
      }

      throw new UrlSafetyError('INVALID_URL', 'The page could not be fetched.');
    } finally {
      clearTimeout(timer);
    }
  }

  throw new UrlSafetyError('INVALID_URL', 'The page redirected too many times.');
}

/** Re-exported so callers can validate a URL without fetching it. */
export { assertSafeHttpUrl };
