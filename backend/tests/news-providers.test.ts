import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { GNewsProvider } from '../src/infrastructure/news/gnews.provider';
import { GuardianProvider } from '../src/infrastructure/news/guardian.provider';
import { NasaApodProvider } from '../src/infrastructure/news/nasa.provider';
import type { NewsProvider, NewsSourceConfig } from '../src/infrastructure/news/news.types';
import { NewsDataProvider } from '../src/infrastructure/news/newsdata.provider';
import { RssNewsProvider } from '../src/infrastructure/news/rss.provider';
import {
  resetHostAddressResolver,
  setHostAddressResolver,
} from '../src/infrastructure/news/url-safety';

const options = { timeoutMs: 2000, maxItems: 5 };

function source(overrides: Partial<NewsSourceConfig> = {}): NewsSourceConfig {
  return {
    id: 'source-1',
    name: 'Test Source',
    sourceType: 'API',
    feedUrl: null,
    websiteUrl: 'https://example.com',
    externalSourceKey: null,
    ...overrides,
  };
}

function jsonFetch(payload: unknown): typeof fetch {
  return async () =>
    new Response(JSON.stringify(payload), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
}

async function fetchAll(provider: NewsProvider, config = source()) {
  const items = await provider.fetchLatest(config, options);
  return items;
}

beforeEach(() => {
  setHostAddressResolver(async () => ['93.184.216.34']);
});

afterEach(() => {
  resetHostAddressResolver();
});

describe('GNews adapter', () => {
  it('maps article fields including the nested source name', async () => {
    const provider = new GNewsProvider(
      'test-key',
      jsonFetch({
        articles: [
          {
            id: 'gnews-1',
            title: 'Solar farms help pollinators',
            description: 'A short summary.',
            content: 'Longer content.',
            url: 'https://news.example.com/solar-farms',
            image: 'https://news.example.com/solar.jpg',
            publishedAt: '2026-04-01T08:00:00Z',
            source: { name: 'Green Wire', url: 'https://greenwire.example.com' },
          },
        ],
      }),
    );

    const items = await fetchAll(provider);

    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      title: 'Solar farms help pollinators',
      link: 'https://news.example.com/solar-farms',
      summary: 'A short summary.',
      imageUrl: 'https://news.example.com/solar.jpg',
      publisherName: 'Green Wire',
    });
    expect(items[0].publishedAt?.toISOString()).toBe('2026-04-01T08:00:00.000Z');
  });

  it('fails clearly when the key is missing', async () => {
    await expect(fetchAll(new GNewsProvider(null))).rejects.toThrow('GNEWS_API_KEY');
  });
});

describe('NewsData.io adapter', () => {
  it('maps results from the response envelope', async () => {
    const provider = new NewsDataProvider(
      'test-key',
      jsonFetch({
        status: 'success',
        results: [
          {
            article_id: 'newsdata-1',
            title: 'River restoration works',
            link: 'https://news.example.com/rivers',
            description: 'Wetlands return.',
            content: 'Body text.',
            image_url: 'https://news.example.com/rivers.jpg',
            source_name: 'Water Weekly',
            pubDate: '2026-04-02 09:30:00',
          },
        ],
      }),
    );

    const items = await fetchAll(provider);

    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      title: 'River restoration works',
      link: 'https://news.example.com/rivers',
      imageUrl: 'https://news.example.com/rivers.jpg',
      publisherName: 'Water Weekly',
      externalId: 'newsdata-1',
    });
  });
});

describe('Guardian adapter', () => {
  it('maps nested response.results and show-fields values', async () => {
    const provider = new GuardianProvider(
      'test-key',
      jsonFetch({
        response: {
          results: [
            {
              id: 'guardian/environment/2026/apr/03',
              webTitle: 'Heat pumps gain ground',
              webUrl: 'https://www.theguardian.com/environment/heat-pumps',
              webPublicationDate: '2026-04-03T06:00:00Z',
              fields: {
                trailText: 'Installations rose again.',
                thumbnail: 'https://i.guim.co.uk/heat-pumps.jpg',
                bodyText: 'Full article body.',
              },
            },
          ],
        },
      }),
    );

    const items = await fetchAll(provider);

    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      title: 'Heat pumps gain ground',
      link: 'https://www.theguardian.com/environment/heat-pumps',
      summary: 'Installations rose again.',
      publisherName: 'The Guardian',
    });
  });
});

describe('NASA APOD adapter', () => {
  it('links each item to its archived APOD page', async () => {
    const provider = new NasaApodProvider(
      'test-key',
      jsonFetch([
        {
          date: '2026-04-04',
          title: 'A distant nebula',
          explanation: 'Star formation in progress.',
          url: 'https://apod.nasa.gov/apod/image/nebula.jpg',
          copyright: 'NASA/JPL',
        },
      ]),
    );

    const items = await fetchAll(provider);

    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      title: 'A distant nebula',
      link: 'https://apod.nasa.gov/apod/ap260404.html',
      summary: 'Star formation in progress.',
      imageUrl: 'https://apod.nasa.gov/apod/image/nebula.jpg',
      publisherName: 'NASA/JPL',
    });
  });
});

describe('RSS adapter', () => {
  it('rejects an HTML page instead of reporting an empty success', async () => {
    const provider = new RssNewsProvider(
      async () =>
        new Response('<!doctype html><html><body>Not a feed</body></html>', {
          status: 200,
          headers: { 'content-type': 'text/html' },
        }),
    );

    await expect(
      provider.fetchLatest(
        source({ sourceType: 'RSS', feedUrl: 'https://example.com/feed' }),
        options,
      ),
    ).rejects.toThrow('not an RSS or Atom feed');
  });
});
