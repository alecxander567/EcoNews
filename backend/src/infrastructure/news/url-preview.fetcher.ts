import { assertPublicHttpUrl, assertSafeHttpUrl, UrlSafetyError } from './url-safety';
import { extractUrlPreviewMetadata, type UrlPreviewMetadata } from './news.parser';
import { parseYouTubeOEmbed, youtubeOEmbedUrl, youtubeVideoId } from './youtube-preview';

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const RETRYABLE_STATUSES = new Set([429, 503]);

const MAX_FETCH_ATTEMPTS = 3;
const BASE_RETRY_DELAY_MS = 500;
const MAX_RETRY_DELAY_MS = 5_000;
const OEMBED_MAX_BYTES = 64 * 1024;

const USER_AGENT = 'EcoNewsBot/1.0 (+https://econews.app; article preview)';

const ALLOWED_CONTENT_TYPES = ['text/html', 'application/xhtml+xml'];

/**
 * The target page answered, but with a transient throttle/unavailability status
 * after retries. Callers should surface this as "try again" instead of
 * "invalid URL".
 */
export class UrlUpstreamError extends Error {
  constructor(readonly status: number) {
    super(`The page is temporarily unavailable (status ${status}).`);
    this.name = 'UrlUpstreamError';
  }
}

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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function retryDelayMs(response: Response, attempt: number): number {
  const retryAfter = response.headers.get('retry-after');

  if (retryAfter) {
    const seconds = Number(retryAfter);

    if (Number.isFinite(seconds)) {
      return Math.min(Math.max(0, seconds) * 1000, MAX_RETRY_DELAY_MS);
    }

    const retryAt = Date.parse(retryAfter);

    if (!Number.isNaN(retryAt)) {
      return Math.min(Math.max(0, retryAt - Date.now()), MAX_RETRY_DELAY_MS);
    }
  }

  return Math.min(BASE_RETRY_DELAY_MS * 2 ** attempt, MAX_RETRY_DELAY_MS);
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

interface FetchedPage {
  finalUrl: URL;
  html: string;
}

/**
 * Fetches an HTML page with SSRF protection: every hop is re-validated against
 * private/reserved addresses, redirects are followed manually and capped, the
 * response body is size-limited, and throttled responses are retried.
 */
async function fetchPage(
  startUrl: URL,
  options: FetchUrlPreviewOptions,
  maxAttempts = MAX_FETCH_ATTEMPTS,
): Promise<FetchedPage> {
  const fetchImpl = options.fetchImpl ?? fetch;
  let current = startUrl;

  for (let hop = 0; hop <= options.maxRedirects; hop += 1) {
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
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
          void response.body?.cancel().catch(() => undefined);

          if (!location) {
            throw new UrlSafetyError(
              'INVALID_URL',
              'The page returned a redirect without a location.',
            );
          }

          // The redirect target is untrusted input, so it goes through the full check.
          current = await assertPublicHttpUrl(new URL(location, current));
          break;
        }

        if (RETRYABLE_STATUSES.has(response.status)) {
          void response.body?.cancel().catch(() => undefined);

          if (attempt + 1 < maxAttempts) {
            clearTimeout(timer);
            const wait = retryDelayMs(response, attempt);

            if (wait > 0) {
              await delay(wait);
            }

            continue;
          }

          throw new UrlUpstreamError(response.status);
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
        return { finalUrl: current, html };
      } catch (error) {
        if (error instanceof UrlSafetyError || error instanceof UrlUpstreamError) {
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
  }

  throw new UrlSafetyError('INVALID_URL', 'The page redirected too many times.');
}

/**
 * Fetches YouTube oEmbed metadata (title, thumbnail, channel) for a video.
 * Returns null when oEmbed is unavailable so the caller can fall back to the
 * watch page.
 */
async function fetchYouTubeOEmbed(
  videoId: string,
  options: FetchUrlPreviewOptions,
): Promise<UrlPreviewMetadata | null> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs);

  try {
    const response = await fetchImpl(youtubeOEmbedUrl(videoId), {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      credentials: 'omit',
      headers: {
        accept: 'application/json',
        'user-agent': USER_AGENT,
      },
    });

    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined);
      return null;
    }

    const text = await readLimitedText(response, Math.min(options.maxBytes, OEMBED_MAX_BYTES));
    return parseYouTubeOEmbed(JSON.parse(text) as unknown);
  } catch {
    // Best-effort: an unreachable or malformed oEmbed response falls back to HTML.
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchUrlPreview(
  rawUrl: string,
  options: FetchUrlPreviewOptions,
): Promise<UrlPreviewResult> {
  const validated = await assertPublicHttpUrl(rawUrl);
  const videoId = youtubeVideoId(validated);

  if (videoId) {
    const oembed = await fetchYouTubeOEmbed(videoId, options);

    if (oembed) {
      let pageMetadata: UrlPreviewMetadata | null = null;

      try {
        // The watch page is the only keyless source for the description, so it
        // is a single best-effort attempt: a throttled page must not hide the
        // oEmbed metadata.
        const page = await fetchPage(validated, options, 1);
        pageMetadata = extractUrlPreviewMetadata(page.html, page.finalUrl);
      } catch {
        // Description stays null when the watch page is unavailable.
      }

      return {
        url: validated.toString(),
        canonicalUrl: validated.toString(),
        title: oembed.title ?? pageMetadata?.title ?? null,
        summary: pageMetadata?.summary ?? null,
        imageUrl: oembed.imageUrl ?? pageMetadata?.imageUrl ?? null,
        publisherName: oembed.publisherName ?? pageMetadata?.publisherName ?? null,
      };
    }
  }

  const page = await fetchPage(validated, options);
  const metadata = extractUrlPreviewMetadata(page.html, page.finalUrl);

  return {
    url: page.finalUrl.toString(),
    canonicalUrl: page.finalUrl.toString(),
    ...metadata,
  };
}

/** Re-exported so callers can validate a URL without fetching it. */
export { assertSafeHttpUrl };
