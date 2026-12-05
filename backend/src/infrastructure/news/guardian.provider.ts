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

const DEFAULT_ENDPOINT = 'https://content.guardianapis.com/search';
const PUBLISHER_NAME = 'The Guardian';

/** The Guardian Open Platform adapter; results are nested under `response.results`. */
export class GuardianProvider implements NewsProvider {
  readonly name = 'guardian';

  constructor(
    private readonly apiKey: string | null,
    private readonly fetchImpl?: FetchJsonImpl,
  ) {}

  async fetchLatest(source: NewsSourceConfig, options: NewsFetchOptions): Promise<RawNewsItem[]> {
    if (!this.apiKey) {
      throw new Error('THE_GUARDIAN_KEY is not configured.');
    }

    const url = new URL(source.feedUrl?.trim() || DEFAULT_ENDPOINT);

    if (!url.searchParams.has('q')) {
      url.searchParams.set('q', 'environment');
    }

    url.searchParams.set('page-size', String(clampLimit(options.maxItems, 50)));
    url.searchParams.set('show-fields', 'trailText,thumbnail,bodyText');
    url.searchParams.set('api-key', this.apiKey);

    await assertPublicHttpUrl(url);
    const payload = record(await fetchJson(url, options.timeoutMs, this.fetchImpl));
    const results = list(record(payload?.response)?.results);

    return results.map((entry) => {
      const article = record(entry) ?? {};
      const fields = record(article.fields) ?? {};

      return {
        title: text(article.webTitle) ?? '',
        link: text(article.webUrl) ?? '',
        summary: text(fields.trailText),
        contentExcerpt: text(fields.bodyText),
        imageUrl: text(fields.thumbnail),
        publisherName: PUBLISHER_NAME,
        publishedAt: dateValue(article.webPublicationDate),
        externalId: text(article.id),
      };
    });
  }
}
