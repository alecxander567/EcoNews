import type { ArticleSourceType } from '@prisma/client';

/** Provider-independent source configuration. Secrets stay in environment variables. */
export interface NewsSourceConfig {
  id: string;
  name: string;
  sourceType: ArticleSourceType;
  feedUrl: string | null;
  websiteUrl: string | null;
  externalSourceKey: string | null;
}

export interface NewsFetchOptions {
  timeoutMs: number;
  maxItems: number;
}

/**
 * Raw provider item. Fields are optional because provider payloads are
 * untrusted; the ingestion service validates and normalizes every value and
 * skips malformed items instead of failing the whole run.
 */
export interface RawNewsItem {
  title: string;
  link: string;
  summary?: string | null;
  contentExcerpt?: string | null;
  imageUrl?: string | null;
  publisherName?: string | null;
  publishedAt?: Date | null;
  externalId?: string | null;
}

/**
 * Replaceable news provider boundary. Concrete adapters live in
 * infrastructure so ingestion use cases never depend on a vendor.
 */
export interface NewsProvider {
  readonly name: string;
  fetchLatest(source: NewsSourceConfig, options: NewsFetchOptions): Promise<RawNewsItem[]>;
}
