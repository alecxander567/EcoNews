import type { ArticleOrigin, ArticleSourceType } from '@prisma/client';

export interface IngestionSourceRecord {
  id: string;
  name: string;
  sourceType: ArticleSourceType;
  websiteUrl: string | null;
  feedUrl: string | null;
  externalSourceKey: string | null;
  isActive: boolean;
}

export interface IngestedArticleInput {
  sourceId: string;
  origin: ArticleOrigin;
  title: string;
  summary: string | null;
  contentExcerpt: string | null;
  canonicalUrl: string;
  imageUrl: string | null;
  publisherName: string | null;
  publishedAt: Date | null;
  categorySlugs: string[];
}

export type IngestionItemOutcome = 'CREATED' | 'UPDATED' | 'UNCHANGED';

export interface IngestionSourceResult {
  sourceId: string;
  sourceName: string;
  status: 'SUCCEEDED' | 'FAILED';
  fetched: number;
  created: number;
  updated: number;
  unchanged: number;
  skipped: number;
  errorCode: string | null;
}

export interface IngestionRunSummary {
  startedAt: string;
  finishedAt: string;
  sources: IngestionSourceResult[];
  created: number;
  updated: number;
  unchanged: number;
  skipped: number;
  failedSources: number;
}

export interface IngestionSourceHealthDto {
  id: string;
  name: string;
  sourceType: ArticleSourceType;
  isActive: boolean;
  feedUrl: string | null;
  lastFetchedAt: string | null;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
  consecutiveFailures: number;
  lastError: string | null;
  healthy: boolean;
}

export interface UrlPreviewDto {
  url: string;
  canonicalUrl: string;
  title: string | null;
  summary: string | null;
  imageUrl: string | null;
  publisherName: string | null;
  alreadyOnEcoNews: boolean;
}
