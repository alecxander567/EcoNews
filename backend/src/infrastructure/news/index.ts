import type { ArticleSourceType } from '@prisma/client';

import { env } from '../../config/env';
import { JsonNewsApiProvider } from './json-api.provider';
import type { NewsProvider, NewsSourceConfig } from './news.types';
import { RssNewsProvider } from './rss.provider';
import {
  fetchUrlPreview,
  type FetchUrlPreviewOptions,
  type UrlPreviewResult,
} from './url-preview.fetcher';

export type { NewsProvider, NewsSourceConfig } from './news.types';

export function defaultNewsProvider(source: NewsSourceConfig): NewsProvider {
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

export function previewExternalUrl(rawUrl: string): Promise<UrlPreviewResult> {
  return fetchUrlPreview(rawUrl, urlPreviewOptions());
}
