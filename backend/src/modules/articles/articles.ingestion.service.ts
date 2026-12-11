import type { ArticleOrigin, ArticleSourceType } from '@prisma/client';

import { env } from '../../config/env';
import { getNewsProvider, previewExternalUrl, UrlUpstreamError } from '../../infrastructure/news';
import type { NewsSourceConfig, RawNewsItem } from '../../infrastructure/news/news.types';
import { logger } from '../../infrastructure/logging/logger';
import { HttpError } from '../../shared/errors/http-error';
import { articleIngestionRepository } from './articles.ingestion.repository';
import type {
  IngestedArticleInput,
  IngestionRunSummary,
  IngestionSourceHealthDto,
  IngestionSourceRecord,
  IngestionSourceResult,
  UrlPreviewDto,
} from './articles.ingestion.types';
import { UrlSafetyError } from '../../infrastructure/news/url-safety';
import { categorizeArticle } from './articles.categorization';
import { normalizeArticleUrl } from './articles.url';

// article.canonical_url is VarChar(768) so longer links cannot be stored or deduplicated.
const MAX_CANONICAL_URL_LENGTH = 768;
const MAX_TITLE_LENGTH = 500;

function toSourceConfig(source: IngestionSourceRecord): NewsSourceConfig {
  return {
    id: source.id,
    name: source.name,
    sourceType: source.sourceType,
    feedUrl: source.feedUrl,
    websiteUrl: source.websiteUrl,
    externalSourceKey: source.externalSourceKey,
  };
}

function originFor(sourceType: ArticleSourceType): ArticleOrigin {
  if (sourceType === 'API') {
    return 'API';
  }

  if (sourceType === 'USER_SUBMITTED') {
    return 'USER_SUBMITTED';
  }

  return 'RSS';
}

/** Collapses control characters and whitespace so untrusted provider text stays display-safe. */
function cleanText(value: string | null | undefined, maxLength: number): string | null {
  if (!value) {
    return null;
  }

  const cleaned = value
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    return null;
  }

  return cleaned.length > maxLength ? cleaned.slice(0, maxLength).trimEnd() : cleaned;
}

function toIngestedArticle(
  source: IngestionSourceRecord,
  item: RawNewsItem,
): IngestedArticleInput | null {
  const title = cleanText(item.title, MAX_TITLE_LENGTH);

  if (!title) {
    return null;
  }

  const canonicalUrl = normalizeArticleUrl(item.link);

  if (!canonicalUrl || canonicalUrl.length > MAX_CANONICAL_URL_LENGTH) {
    return null;
  }

  const summary = cleanText(item.summary, 2000);
  const contentExcerpt = cleanText(item.contentExcerpt, 5000);

  return {
    sourceId: source.id,
    origin: originFor(source.sourceType),
    title,
    summary,
    contentExcerpt,
    canonicalUrl,
    imageUrl: cleanText(item.imageUrl, 2048),
    publisherName: cleanText(item.publisherName ?? source.name, 200),
    publishedAt: item.publishedAt ?? null,
    categorySlugs: categorizeArticle({ title, summary, contentExcerpt }),
  };
}

function safeErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return 'Unknown provider error.';
}

export const articlesIngestionService = {
  /**
   * Idempotent ingestion run. A failure on one source is recorded in that
   * source's health and does not abort the remaining sources.
   */
  async run(options: { sourceIds?: string[] } = {}): Promise<IngestionRunSummary> {
    const startedAt = new Date();
    const sources = await articleIngestionRepository.findActiveSources(options.sourceIds);
    const results: IngestionSourceResult[] = [];

    for (const source of sources) {
      const result: IngestionSourceResult = {
        sourceId: source.id,
        sourceName: source.name,
        status: 'SUCCEEDED',
        fetched: 0,
        created: 0,
        updated: 0,
        unchanged: 0,
        skipped: 0,
        errorCode: null,
      };

      try {
        // Provider adapters either use their documented default endpoint or
        // require the source's feedUrl, so a missing URL is their error to report.
        const provider = getNewsProvider(toSourceConfig(source));
        const items = await provider.fetchLatest(toSourceConfig(source), {
          timeoutMs: env.INGESTION_TIMEOUT_MS,
          maxItems: env.INGESTION_MAX_ITEMS_PER_SOURCE,
        });

        result.fetched = items.length;

        for (const item of items) {
          const article = toIngestedArticle(source, item);

          if (!article) {
            result.skipped += 1;
            continue;
          }

          const outcome = await articleIngestionRepository.upsertIngestedArticle(article);

          if (outcome === 'CREATED') {
            result.created += 1;
          } else if (outcome === 'UPDATED') {
            result.updated += 1;
          } else {
            result.unchanged += 1;
          }
        }

        await articleIngestionRepository.recordSourceSuccess(source.id);
      } catch (error) {
        result.status = 'FAILED';
        result.errorCode =
          error instanceof Error && 'code' in error ? String(error.code) : 'SOURCE_FAILED';

        const message = safeErrorMessage(error);
        await articleIngestionRepository.recordSourceFailure(source.id, message);

        logger.warn('News source ingestion failed', {
          sourceId: source.id,
          errorCode: result.errorCode,
          errorName: error instanceof Error ? error.name : 'UnknownError',
        });
      }

      results.push(result);
    }

    const summary: IngestionRunSummary = {
      startedAt: startedAt.toISOString(),
      finishedAt: new Date().toISOString(),
      created: results.reduce((total, result) => total + result.created, 0),
      updated: results.reduce((total, result) => total + result.updated, 0),
      unchanged: results.reduce((total, result) => total + result.unchanged, 0),
      skipped: results.reduce((total, result) => total + result.skipped, 0),
      failedSources: results.filter((result) => result.status === 'FAILED').length,
      sources: results,
    };

    logger.info('News ingestion run finished', {
      sources: summary.sources.length,
      created: summary.created,
      updated: summary.updated,
      unchanged: summary.unchanged,
      skipped: summary.skipped,
      failedSources: summary.failedSources,
    });

    return summary;
  },

  listSourceHealth(): Promise<IngestionSourceHealthDto[]> {
    return articleIngestionRepository.findSourceHealth();
  },

  /** SSRF-guarded link preview used before a user submits an article. */
  async preview(rawUrl: string): Promise<UrlPreviewDto> {
    const normalized = normalizeArticleUrl(rawUrl);

    if (!normalized) {
      throw new HttpError(400, 'Enter a valid HTTP or HTTPS article URL.', 'INVALID_ARTICLE_URL');
    }

    let preview;

    try {
      preview = await previewExternalUrl(normalized);
    } catch (error) {
      if (error instanceof UrlUpstreamError) {
        throw new HttpError(
          502,
          'The page is temporarily unavailable. Please try again shortly.',
          'URL_PREVIEW_UPSTREAM_UNAVAILABLE',
        );
      }

      if (error instanceof UrlSafetyError) {
        throw new HttpError(400, error.message, `URL_PREVIEW_${error.code}`);
      }

      throw new HttpError(502, 'The page could not be previewed.', 'URL_PREVIEW_FAILED');
    }

    const existing = await articleIngestionRepository.findArticleIdByCanonicalUrl(
      preview.canonicalUrl,
    );

    return {
      url: preview.url,
      canonicalUrl: preview.canonicalUrl,
      title: preview.title,
      summary: preview.summary,
      imageUrl: preview.imageUrl,
      publisherName: preview.publisherName,
      alreadyOnEcoNews: Boolean(existing),
    };
  },
};
