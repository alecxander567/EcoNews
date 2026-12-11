import type { ArticleSourceType } from '@prisma/client';

import { env } from '../../config/env';
import { GNewsProvider } from './gnews.provider';
import { GuardianProvider } from './guardian.provider';
import { JsonNewsApiProvider } from './json-api.provider';
import { NasaApodProvider } from './nasa.provider';
import type { NewsProvider, NewsSourceConfig } from './news.types';
import { NewsDataProvider } from './newsdata.provider';
import { RssNewsProvider } from './rss.provider';
import {
  fetchUrlPreview,
  type FetchUrlPreviewOptions,
  type UrlPreviewResult,
} from './url-preview.fetcher';

export type { NewsProvider, NewsSourceConfig } from './news.types';
export { UrlUpstreamError } from './url-preview.fetcher';

/**
 * Provider selection. `externalSourceKey` names the adapter so one database row
 * maps to exactly one provider; sources without a known adapter fall back to
 * the generic JSON/RSS behaviour.
 */
export function defaultNewsProvider(source: NewsSourceConfig): NewsProvider {
  switch (source.externalSourceKey) {
    case 'gnews':
      return new GNewsProvider(env.GNEWS_API_KEY?.trim() || null);
    case 'newsdata':
      return new NewsDataProvider(env.NEWS_DATA_IO_API_KEY?.trim() || null);
    case 'guardian':
      return new GuardianProvider(env.THE_GUARDIAN_KEY?.trim() || null);
    case 'nasa':
      return new NasaApodProvider(env.NASA_API_KEY?.trim() || null);
    default:
      break;
  }

  if (source.sourceType === ('API' as ArticleSourceType)) {
    return new JsonNewsApiProvider(env.NEWS_API_KEY?.trim() || null);
  }

  return new RssNewsProvider();
}

let providerFactory: (source: NewsSourceConfig) => NewsProvider = defaultNewsProvider;

/** Test seam: replace provider construction without touching use cases. */
export function setNewsProviderFactory(factory: (source: NewsSourceConfig) => NewsProvider): void {
  providerFactory = factory;
}

export function resetNewsProviderFactory(): void {
  providerFactory = defaultNewsProvider;
}

export function getNewsProvider(source: NewsSourceConfig): NewsProvider {
  return providerFactory(source);
}

let previewFetchImpl: typeof fetch | undefined;

/** Test seam: prevents live network access while exercising the SSRF guard. */
export function setUrlPreviewFetcher(fetchImpl: typeof fetch | undefined): void {
  previewFetchImpl = fetchImpl;
}

export function urlPreviewOptions(): FetchUrlPreviewOptions {
  return {
    timeoutMs: env.URL_PREVIEW_TIMEOUT_MS,
    maxBytes: env.URL_PREVIEW_MAX_BYTES,
    maxRedirects: env.URL_PREVIEW_MAX_REDIRECTS,
    fetchImpl: previewFetchImpl,
  };
}

const PREVIEW_CACHE_TTL_MS = 10 * 60_000;
const PREVIEW_CACHE_MAX_ENTRIES = 500;

interface CachedPreview {
  expiresAt: number;
  result: UrlPreviewResult;
}

const previewCache = new Map<string, CachedPreview>();

/** Test seam: the preview cache is process-local. */
export function clearUrlPreviewCache(): void {
  previewCache.clear();
}

/**
 * Cached preview lookup. External pages, especially YouTube, throttle repeated
 * requests, so a short-lived cache keeps re-pasting the same link cheap.
 */
export async function previewExternalUrl(rawUrl: string): Promise<UrlPreviewResult> {
  const now = Date.now();
  const cached = previewCache.get(rawUrl);

  if (cached && cached.expiresAt > now) {
    return cached.result;
  }

  if (cached) {
    previewCache.delete(rawUrl);
  }

  const result = await fetchUrlPreview(rawUrl, urlPreviewOptions());

  if (previewCache.size >= PREVIEW_CACHE_MAX_ENTRIES) {
    for (const [key, entry] of previewCache) {
      if (entry.expiresAt <= now) {
        previewCache.delete(key);
      }
    }

    if (previewCache.size >= PREVIEW_CACHE_MAX_ENTRIES) {
      const oldest = previewCache.keys().next();

      if (!oldest.done) {
        previewCache.delete(oldest.value);
      }
    }
  }

  previewCache.set(rawUrl, { expiresAt: now + PREVIEW_CACHE_TTL_MS, result });
  return result;
}
