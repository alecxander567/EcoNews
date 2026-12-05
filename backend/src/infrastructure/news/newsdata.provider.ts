import type { NewsFetchOptions, NewsProvider, NewsSourceConfig, RawNewsItem } from './news.types';
import { dateValue, fetchJson, list, record, text, type FetchJsonImpl } from './provider-http';
import { assertPublicHttpUrl } from './url-safety';

const DEFAULT_ENDPOINT = 'https://newsdata.io/api/1/latest';

/** NewsData.io adapter. The key is sent as the `apikey` query parameter required by the API. */
export class NewsDataProvider implements NewsProvider {
  readonly name = 'newsdata';

  constructor(
    private readonly apiKey: string | null,
    private readonly fetchImpl?: FetchJsonImpl,
  ) {}

  async fetchLatest(source: NewsSourceConfig, options: NewsFetchOptions): Promise<RawNewsItem[]> {
    if (!this.apiKey) {
      throw new Error('NEWS_DATA_IO_API_KEY is not configured.');
    }

    const url = new URL(source.feedUrl?.trim() || DEFAULT_ENDPOINT);

    if (!url.searchParams.has('q')) {
      url.searchParams.set('q', 'environment');
    }

    url.searchParams.set('language', url.searchParams.get('language') ?? 'en');
    url.searchParams.set('apikey', this.apiKey);

    await assertPublicHttpUrl(url);
    const payload = record(await fetchJson(url, options.timeoutMs, this.fetchImpl));
    const results = list(payload?.results).slice(0, options.maxItems);

    return results.map((entry) => {
      const article = record(entry) ?? {};

      return {
        title: text(article.title) ?? '',
        link: text(article.link) ?? '',
        summary: text(article.description),
        contentExcerpt: text(article.content),
        imageUrl: text(article.image_url),
        publisherName: text(article.source_name) ?? source.name,
        publishedAt: dateValue(article.pubDate),
        externalId: text(article.article_id),
      };
    });
  }
}
