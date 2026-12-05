import type { NewsFetchOptions, NewsProvider, NewsSourceConfig, RawNewsItem } from './news.types';
import {
  clampLimit,
  dateValue,
  fetchJson,
  list,
  nestedText,
  record,
  text,
  type FetchJsonImpl,
} from './provider-http';
import { assertPublicHttpUrl } from './url-safety';

const DEFAULT_ENDPOINT = 'https://gnews.io/api/v4/search';

/**
 * GNews v4 adapter. GNews authenticates with an `apikey` query parameter, so
 * the key is added here and never persisted in the source row.
 */
export class GNewsProvider implements NewsProvider {
  readonly name = 'gnews';

  constructor(
    private readonly apiKey: string | null,
    private readonly fetchImpl?: FetchJsonImpl,
  ) {}

  async fetchLatest(source: NewsSourceConfig, options: NewsFetchOptions): Promise<RawNewsItem[]> {
    if (!this.apiKey) {
      throw new Error('GNEWS_API_KEY is not configured.');
    }

    const url = new URL(source.feedUrl?.trim() || DEFAULT_ENDPOINT);

    if (!url.searchParams.has('q')) {
      url.searchParams.set('q', 'environment OR climate OR conservation');
    }

    url.searchParams.set('lang', url.searchParams.get('lang') ?? 'en');
    url.searchParams.set('max', String(clampLimit(options.maxItems, 100)));
    url.searchParams.set('apikey', this.apiKey);

    await assertPublicHttpUrl(url);
    const payload = record(await fetchJson(url, options.timeoutMs, this.fetchImpl));
    const articles = list(payload?.articles);

    return articles.map((entry) => {
      const article = record(entry) ?? {};

      return {
        title: text(article.title) ?? '',
        link: text(article.url) ?? '',
        summary: text(article.description),
        contentExcerpt: text(article.content),
        imageUrl: text(article.image),
        publisherName: nestedText(article.source, 'name') ?? source.name,
        publishedAt: dateValue(article.publishedAt),
        externalId: text(article.id),
      };
    });
  }
}
