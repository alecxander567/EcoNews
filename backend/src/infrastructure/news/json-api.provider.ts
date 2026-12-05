import type { NewsFetchOptions, NewsProvider, NewsSourceConfig, RawNewsItem } from './news.types';
import { assertPublicHttpUrl } from './url-safety';

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function readString(record: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const value = record[key];

    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
  }

  return null;
}

function readDate(record: Record<string, unknown>, keys: string[]): Date | null {
  const value = readString(record, keys);

  if (!value) {
    return null;
  }

  const parsed = new Date(value);

  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function extractList(payload: unknown): unknown[] {
  if (Array.isArray(payload)) {
    return payload;
  }

  const record = asRecord(payload);

  if (!record) {
    return [];
  }

  for (const key of ['articles', 'results', 'data', 'items']) {
    const value = record[key];

    if (Array.isArray(value)) {
      return value;
    }
  }

  return [];
}

/**
 * Adapter for JSON news APIs that return a list of `{title, url, ...}` objects
 * either directly, under `articles`/`results`/`data`/`items`, or nested there.
 * The key is read from configuration, never from the database or client.
 */
export class JsonNewsApiProvider implements NewsProvider {
  readonly name = 'json-api';

  constructor(private readonly apiKey: string | null) {}

  async fetchLatest(source: NewsSourceConfig, options: NewsFetchOptions): Promise<RawNewsItem[]> {
    if (!source.feedUrl) {
      throw new Error('Source has no feed URL.');
    }

    const url = await assertPublicHttpUrl(source.feedUrl);
    const headers: Record<string, string> = {
      accept: 'application/json',
      'user-agent': 'EcoNewsBot/1.0 (+https://econews.app; api ingestion)',
    };

    if (this.apiKey) {
      // The key stays in a header so it never appears in URLs or access logs.
      headers['x-api-key'] = this.apiKey;
    }

    const response = await fetch(url.toString(), {
      signal: AbortSignal.timeout(options.timeoutMs),
      redirect: 'follow',
      credentials: 'omit',
      headers,
    });

    if (!response.ok) {
      throw new Error(`News API returned status ${response.status}.`);
    }

    const payload: unknown = await response.json();
    const entries = extractList(payload).slice(0, options.maxItems);

    return entries.map((entry) => {
      const record = asRecord(entry) ?? {};

      return {
        title: readString(record, ['title', 'headline', 'name']) ?? '',
        link: readString(record, ['url', 'link', 'webUrl', 'web_url']) ?? '',
        summary: readString(record, ['description', 'summary']),
        contentExcerpt: readString(record, ['content', 'snippet', 'excerpt']),
        imageUrl: readString(record, ['imageUrl', 'image_url', 'image', 'thumbnail']),
        publisherName: readString(record, ['publisher', 'source', 'publication']) ?? source.name,
        publishedAt: readDate(record, ['publishedAt', 'published_at', 'pubDate', 'date']),
        externalId: readString(record, ['id', 'articleId', 'guid']),
      };
    });
  }
}
