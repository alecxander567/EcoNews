import { logger } from '../logging/logger';
import type { NewsFetchOptions, NewsProvider, NewsSourceConfig, RawNewsItem } from './news.types';
import { parseFeedItems } from './news.parser';
import type { FetchJsonImpl } from './provider-http';
import { assertPublicHttpUrl } from './url-safety';

const USER_AGENT = 'EcoNewsBot/1.0 (+https://econews.app; rss ingestion)';
const MAX_FEED_BYTES = 5 * 1024 * 1024;

// Rate-limited and temporarily unavailable feeds are retried once.
const RETRYABLE_STATUSES = new Set([429, 503]);
const RETRY_DELAY_MS = 6_000;

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

async function fetchText(
  url: string,
  timeoutMs: number,
  fetchImpl: FetchJsonImpl,
): Promise<string> {
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const response = await fetchImpl(url, {
      signal: AbortSignal.timeout(timeoutMs),
      redirect: 'follow',
      credentials: 'omit',
      headers: {
        accept: 'application/rss+xml,application/atom+xml,application/xml,text/xml',
        'user-agent': USER_AGENT,
      },
    });

    if (!response.ok) {
      if (RETRYABLE_STATUSES.has(response.status) && attempt < 2) {
        await delay(RETRY_DELAY_MS);
        continue;
      }

      throw new Error(`Feed returned status ${response.status}.`);
    }

    const contentLength = Number.parseInt(response.headers.get('content-length') ?? '0', 10);

    if (Number.isFinite(contentLength) && contentLength > MAX_FEED_BYTES) {
      throw new Error('Feed exceeds the maximum allowed size.');
    }

    const text = await response.text();

    if (text.length > MAX_FEED_BYTES) {
      throw new Error('Feed exceeds the maximum allowed size.');
    }

    return text;
  }

  throw new Error('Feed could not be fetched.');
}

/** RSS 2.0 and Atom adapter. Feed URLs are revalidated before every fetch. */
export class RssNewsProvider implements NewsProvider {
  readonly name = 'rss';

  constructor(private readonly fetchImpl: FetchJsonImpl = fetch) {}

  async fetchLatest(source: NewsSourceConfig, options: NewsFetchOptions): Promise<RawNewsItem[]> {
    if (!source.feedUrl) {
      throw new Error('Source has no feed URL.');
    }

    const url = await assertPublicHttpUrl(source.feedUrl);
    const xml = await fetchText(url.toString(), options.timeoutMs, this.fetchImpl);

    if (!/<\s*(rss|feed|rdf:RDF)[\s>]/i.test(xml)) {
      throw new Error('Response is not an RSS or Atom feed.');
    }

    const items = parseFeedItems(xml, source.name);

    if (items.length === 0) {
      logger.warn('Feed contained no items', { sourceId: source.id });
    }

    return items.slice(0, options.maxItems).map((item) => ({
      title: item.title,
      link: item.link,
      summary: item.summary,
      contentExcerpt: item.contentExcerpt,
      imageUrl: item.imageUrl,
      publisherName: item.publisherName ?? source.name,
      publishedAt: item.publishedAt,
      externalId: item.externalId,
    }));
  }
}
