import type { NewsFetchOptions, NewsProvider, NewsSourceConfig, RawNewsItem } from './news.types';
import {
  clampLimit,
  dateValue,
  fetchJson,
  list,
  record,
  text,
  type FetchJsonImpl,
} from './provider-http';
import { assertPublicHttpUrl } from './url-safety';

const DEFAULT_ENDPOINT = 'https://api.nasa.gov/planetary/apod';

function apodPageUrl(date: Date | null): string | null {
  if (!date) {
    return null;
  }

  const year = String(date.getUTCFullYear()).slice(2);
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');

  return `https://apod.nasa.gov/apod/ap${year}${month}${day}.html`;
}

/**
 * NASA Astronomy Picture of the Day adapter. APOD has no canonical article URL,
 * so each item links to its archived APOD page derived from the item date.
 */
export class NasaApodProvider implements NewsProvider {
  readonly name = 'nasa';

  constructor(
    private readonly apiKey: string | null,
    private readonly fetchImpl?: FetchJsonImpl,
  ) {}

  async fetchLatest(source: NewsSourceConfig, options: NewsFetchOptions): Promise<RawNewsItem[]> {
    if (!this.apiKey) {
      throw new Error('NASA_API_KEY is not configured.');
    }

    const url = new URL(source.feedUrl?.trim() || DEFAULT_ENDPOINT);
    url.searchParams.set('api_key', this.apiKey);
    url.searchParams.set('count', String(clampLimit(options.maxItems, 20)));
    url.searchParams.set('thumbs', 'true');

    await assertPublicHttpUrl(url);
    const payload = await fetchJson(url, options.timeoutMs, this.fetchImpl);
    const entries = Array.isArray(payload) ? payload : [payload];

    return entries.map((entry) => {
      const item = record(entry) ?? {};
      const publishedAt = dateValue(item.date);

      return {
        title: text(item.title) ?? '',
        link: apodPageUrl(publishedAt) ?? '',
        summary: text(item.explanation),
        contentExcerpt: null,
        imageUrl: text(item.url),
        publisherName: text(item.copyright) ?? 'NASA',
        publishedAt,
        externalId: text(item.date),
      };
    });
  }
}
