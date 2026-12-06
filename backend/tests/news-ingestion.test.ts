import type { ArticleSourceType } from '@prisma/client';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  resetNewsProviderFactory,
  setNewsProviderFactory,
  setUrlPreviewFetcher,
} from '../src/infrastructure/news';
import type { NewsProvider, RawNewsItem } from '../src/infrastructure/news/news.types';
import {
  resetHostAddressResolver,
  setHostAddressResolver,
} from '../src/infrastructure/news/url-safety';
import { articlesIngestionService } from '../src/modules/articles/articles.ingestion.service';
import { prisma, resetDatabase } from './helpers/database';
import { API, app, signUp } from './helpers/http';

const baseUrl = `${API}/articles`;
const INGESTION_TOKEN = 'test-ingestion-trigger-token-123456';

interface SourceInput {
  name?: string;
  sourceType?: ArticleSourceType;
  feedUrl?: string | null;
}

function createSource(input: SourceInput = {}) {
  return prisma.articleSource.create({
    data: {
      name: input.name ?? 'Test Feed',
      sourceType: input.sourceType ?? 'RSS',
      feedUrl: input.feedUrl === undefined ? 'https://feeds.example.com/rss' : input.feedUrl,
      websiteUrl: 'https://feeds.example.com',
    },
  });
}

function providerReturning(items: RawNewsItem[]): NewsProvider {
  return {
    name: 'test-provider',
    fetchLatest: async () => items,
  };
}

function item(overrides: Partial<RawNewsItem> = {}): RawNewsItem {
  return {
    title: 'Rewilding city rooftops',
    link: 'https://news.example.com/rewilding-rooftops',
    summary: 'Green roofs are becoming habitat.',
    publisherName: 'Green Wire',
    publishedAt: new Date('2026-03-01T09:00:00.000Z'),
    ...overrides,
  };
}

function htmlResponse(html: string): Response {
  return new Response(html, {
    status: 200,
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
}

async function authenticatedUser(auth: { Authorization: string } = { Authorization: '' }) {
  const response = await signUp();
  expect(response.status).toBe(201);

  const token = response.body.data.tokens.accessToken as string;
  auth.Authorization = `Bearer ${token}`;
  return auth;
}

beforeEach(async () => {
  await resetDatabase();
  // Keep SSRF resolution deterministic and offline.
  setHostAddressResolver(async () => ['93.184.216.34']);
});

afterEach(() => {
  resetNewsProviderFactory();
  resetHostAddressResolver();
  setUrlPreviewFetcher(undefined);
});

describe('news ingestion', () => {
  it('ingests provider items, deduplicates links, and skips malformed entries', async () => {
    await createSource();
    setNewsProviderFactory(() =>
      providerReturning([
        item({ link: 'https://news.example.com/rewilding-rooftops?utm_source=newsletter' }),
        item({ link: 'https://news.example.com/rewilding-rooftops#comments' }),
        item({ title: '' }),
        item({ link: 'ftp://news.example.com/file' }),
        item({ link: `https://news.example.com/${'a'.repeat(800)}` }),
      ]),
    );

    const summary = await articlesIngestionService.run();

    expect(summary.failedSources).toBe(0);
    expect(summary.created).toBe(1);
    expect(summary.updated).toBe(1);
    expect(summary.skipped).toBe(3);

    const articles = await prisma.article.findMany();
    expect(articles).toHaveLength(1);
    expect(articles[0]).toMatchObject({
      title: 'Rewilding city rooftops',
      canonicalUrl: 'https://news.example.com/rewilding-rooftops',
      origin: 'RSS',
      status: 'PUBLISHED',
      publisherName: 'Green Wire',
    });
  });

  it('is idempotent and never overwrites editorially managed articles', async () => {
    const source = await createSource();
    setNewsProviderFactory(() => providerReturning([item()]));

    await articlesIngestionService.run();
    await articlesIngestionService.run();

    expect(await prisma.article.count()).toBe(1);

    await prisma.article.updateMany({
      data: { editoriallyManaged: true, title: 'Editorial headline' },
    });

    setNewsProviderFactory(() =>
      providerReturning([item({ title: 'Feed headline', summary: 'Updated summary' })]),
    );

    const summary = await articlesIngestionService.run();
    const article = await prisma.article.findFirstOrThrow();

    expect(summary.unchanged).toBe(1);
    expect(summary.created).toBe(0);
    expect(article.title).toBe('Editorial headline');
    expect(article.sourceId).toBe(source.id);
  });

  it('assigns classifier categories to ingested articles idempotently', async () => {
    await prisma.articleCategory.createMany({
      data: [
        { name: 'Wildlife', slug: 'wildlife', description: 'Habitats and species.' },
        { name: 'Community', slug: 'community', description: 'Local action.' },
      ],
    });
    await createSource();
    setNewsProviderFactory(() => providerReturning([item()]));

    await articlesIngestionService.run();
    await articlesIngestionService.run();

    const article = await prisma.article.findFirstOrThrow({
      include: { categoryAssignments: { include: { category: true } } },
    });
    const slugs = article.categoryAssignments.map((assignment) => assignment.category.slug);

    expect(slugs).toContain('wildlife');
    expect(slugs.length).toBeLessThanOrEqual(2);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('records source failures and resets health after a successful run', async () => {
    await createSource();

    setNewsProviderFactory(() => ({
      name: 'failing-provider',
      fetchLatest: async () => {
        throw new Error('Feed returned status 503.');
      },
    }));

    const failed = await articlesIngestionService.run();
    const unhealthy = await prisma.articleSource.findFirstOrThrow();

    expect(failed.failedSources).toBe(1);
    expect(failed.sources[0]).toMatchObject({
      status: 'FAILED',
      errorCode: 'SOURCE_FAILED',
    });
    expect(unhealthy.consecutiveFailures).toBe(1);
    expect(unhealthy.lastError).toContain('503');
    expect(unhealthy.lastSuccessAt).toBeNull();
    expect(unhealthy.lastFailureAt).not.toBeNull();

    setNewsProviderFactory(() => providerReturning([item()]));

    const recovered = await articlesIngestionService.run();
    const healthy = await prisma.articleSource.findFirstOrThrow();

    expect(recovered.created).toBe(1);
    expect(healthy.consecutiveFailures).toBe(0);
    expect(healthy.lastError).toBeNull();
    expect(healthy.lastSuccessAt).not.toBeNull();
  });

  it('requires the shared token for operational ingestion endpoints', async () => {
    await createSource();

    const unauthorized = await request(app).get(`${baseUrl}/ingestion/sources`);
    const authorized = await request(app)
      .get(`${baseUrl}/ingestion/sources`)
      .set('x-ingestion-token', INGESTION_TOKEN);

    expect(unauthorized.status).toBe(401);
    expect(unauthorized.body.error.code).toBe('INGESTION_TOKEN_INVALID');
    expect(authorized.status).toBe(200);
    expect(authorized.body.data).toEqual([
      expect.objectContaining({ name: 'Test Feed', consecutiveFailures: 0, healthy: true }),
    ]);
  });
});

describe('URL previews', () => {
  it('blocks private, loopback, and metadata addresses', async () => {
    const auth = await authenticatedUser();

    const cases = [
      ['http://127.0.0.1/story', 'URL_PREVIEW_BLOCKED_ADDRESS'],
      ['http://localhost/story', 'URL_PREVIEW_BLOCKED_HOST'],
      ['http://169.254.169.254/latest/meta-data', 'URL_PREVIEW_BLOCKED_ADDRESS'],
      ['http://10.0.0.5/story', 'URL_PREVIEW_BLOCKED_ADDRESS'],
      // Non-HTTP schemes are rejected by URL normalization before any fetch.
      ['file:///etc/passwd', 'INVALID_ARTICLE_URL'],
    ] as const;

    for (const [url, code] of cases) {
      const response = await request(app).post(`${baseUrl}/url-preview`).set(auth).send({ url });

      expect(response.status, url).toBe(400);
      expect(response.body.error.code, url).toBe(code);
    }
  });

  it('blocks public hostnames that resolve to private addresses', async () => {
    setHostAddressResolver(async () => ['10.1.2.3']);
    const auth = await authenticatedUser();

    const response = await request(app)
      .post(`${baseUrl}/url-preview`)
      .set(auth)
      .send({ url: 'https://news.example.com/story' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('URL_PREVIEW_BLOCKED_ADDRESS');
  });

  it('returns metadata for a public HTML page and flags existing articles', async () => {
    setUrlPreviewFetcher(async () =>
      htmlResponse(`<!doctype html><html><head>
        <title>Fallback title</title>
        <meta property="og:title" content="Rewilding cities">
        <meta property="og:description" content="A practical look at urban habitat.">
        <meta property="og:image" content="/images/rewilding.jpg">
        <meta property="og:site_name" content="Green Wire">
      </head><body>Story</body></html>`),
    );

    const auth = await authenticatedUser();
    const first = await request(app)
      .post(`${baseUrl}/url-preview`)
      .set(auth)
      .send({ url: 'https://news.example.com/story?utm_source=share' });

    expect(first.status).toBe(200);
    expect(first.body.data).toMatchObject({
      canonicalUrl: 'https://news.example.com/story',
      title: 'Rewilding cities',
      summary: 'A practical look at urban habitat.',
      imageUrl: 'https://news.example.com/images/rewilding.jpg',
      publisherName: 'Green Wire',
      alreadyOnEcoNews: false,
    });

    await prisma.article.create({
      data: {
        origin: 'RSS',
        title: 'Rewilding cities',
        canonicalUrl: 'https://news.example.com/story',
      },
    });

    const second = await request(app)
      .post(`${baseUrl}/url-preview`)
      .set(auth)
      .send({ url: 'https://news.example.com/story' });

    expect(second.body.data.alreadyOnEcoNews).toBe(true);
  });

  it('revalidates redirect targets and caps redirect chains', async () => {
    setUrlPreviewFetcher(
      async () =>
        new Response(null, {
          status: 302,
          headers: { location: 'http://169.254.169.254/latest/meta-data' },
        }),
    );

    const auth = await authenticatedUser();
    const blockedRedirect = await request(app)
      .post(`${baseUrl}/url-preview`)
      .set(auth)
      .send({ url: 'https://news.example.com/redirect' });

    expect(blockedRedirect.status).toBe(400);
    expect(blockedRedirect.body.error.code).toBe('URL_PREVIEW_BLOCKED_ADDRESS');

    let hops = 0;
    setUrlPreviewFetcher(async () => {
      hops += 1;
      return new Response(null, {
        status: 302,
        headers: { location: `https://redirect.example.com/hop-${hops}` },
      });
    });

    const looping = await request(app)
      .post(`${baseUrl}/url-preview`)
      .set(auth)
      .send({ url: 'https://news.example.com/loop' });

    expect(looping.status).toBe(400);
    expect(looping.body.error.code).toBe('URL_PREVIEW_INVALID_URL');
    expect(hops).toBeLessThanOrEqual(5);
  });
});

describe('article submissions', () => {
  it('rejects private-network submission URLs', async () => {
    const auth = await authenticatedUser();

    const blocked = await request(app)
      .post(`${baseUrl}/submissions`)
      .set(auth)
      .send({ sourceUrl: 'http://192.168.1.10/environment-story' });
    const accepted = await request(app)
      .post(`${baseUrl}/submissions`)
      .set(auth)
      .send({ sourceUrl: 'https://example.com/environment-story' });

    expect(blocked.status).toBe(400);
    expect(blocked.body.error.code).toBe('UNSAFE_ARTICLE_URL');
    expect(accepted.status).toBe(201);
  });
});
