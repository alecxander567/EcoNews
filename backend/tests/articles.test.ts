import type { ArticleStatus } from '@prisma/client';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { prisma, resetDatabase } from './helpers/database';
import { API, app } from './helpers/http';

interface ArticleInput {
  title: string;
  summary?: string;
  excerpt?: string;
  canonicalUrl: string;
  categorySlugs?: string[];
  publishedAt?: string;
  status?: ArticleStatus;
  tags?: Array<{ name: string; slug: string }>;
}

const baseUrl = `${API}/articles`;

async function createCategory(name: string, slug: string, description?: string) {
  return prisma.articleCategory.create({
    data: { name, slug, description },
  });
}

async function createArticle(input: ArticleInput) {
  return prisma.article.create({
    data: {
      origin: 'API',
      title: input.title,
      summary: input.summary,
      contentExcerpt: input.excerpt,
      canonicalUrl: input.canonicalUrl,
      publisherName: 'Test Publisher',
      publishedAt: input.publishedAt ? new Date(input.publishedAt) : null,
      status: input.status ?? 'PUBLISHED',
      categoryAssignments: {
        create: (input.categorySlugs ?? []).map((slug) => ({
          category: { connect: { slug } },
        })),
      },
      tagAssignments: {
        create: (input.tags ?? []).map((tag) => ({
          tag: {
            connectOrCreate: {
              where: { slug: tag.slug },
              create: tag,
            },
          },
        })),
      },
    },
  });
}

beforeEach(async () => {
  await resetDatabase();
});

describe('GET /api/v1/articles', () => {
  it('returns published articles newest-first with pagination metadata', async () => {
    await createArticle({
      title: 'Oldest story',
      canonicalUrl: 'https://example.com/oldest',
      publishedAt: '2026-01-01T00:00:00.000Z',
    });
    await createArticle({
      title: 'Newest story',
      canonicalUrl: 'https://example.com/newest',
      publishedAt: '2026-01-03T00:00:00.000Z',
    });
    await createArticle({
      title: 'Middle story',
      canonicalUrl: 'https://example.com/middle',
      publishedAt: '2026-01-02T00:00:00.000Z',
    });
    await createArticle({
      title: 'Archived story',
      canonicalUrl: 'https://example.com/archived',
      publishedAt: '2026-01-04T00:00:00.000Z',
      status: 'ARCHIVED',
    });

    const firstPage = await request(app).get(`${baseUrl}?limit=2&page=1`);

    expect(firstPage.status).toBe(200);
    expect(firstPage.body.data).toMatchObject({ page: 1, limit: 2, total: 3, totalPages: 2 });
    expect(firstPage.body.data.items.map((item: { title: string }) => item.title)).toEqual([
      'Newest story',
      'Middle story',
    ]);

    const secondPage = await request(app).get(`${baseUrl}?limit=2&page=2`);

    expect(secondPage.status).toBe(200);
    expect(secondPage.body.data.items.map((item: { title: string }) => item.title)).toEqual([
      'Oldest story',
    ]);
  });

  it('filters by category slug and returns explicit DTOs only', async () => {
    await createCategory('Climate', 'climate');
    await createCategory('Wildlife', 'wildlife');
    await createArticle({
      title: 'Climate story',
      canonicalUrl: 'https://example.com/climate',
      categorySlugs: ['climate'],
    });
    await createArticle({
      title: 'Wildlife story',
      canonicalUrl: 'https://example.com/wildlife',
      categorySlugs: ['wildlife'],
    });

    const response = await request(app).get(`${baseUrl}?category=climate`);

    expect(response.status).toBe(200);
    expect(response.body.data.total).toBe(1);
    expect(response.body.data.items[0]).toMatchObject({
      title: 'Climate story',
      categories: [{ slug: 'climate', name: 'Climate' }],
    });
    expect(response.body.data.items[0]).not.toHaveProperty('sourceId');
    expect(response.body.data.items[0]).not.toHaveProperty('categoryAssignments');
  });

  it('searches title, summary, and excerpt', async () => {
    await createArticle({
      title: 'Microforests cool streets',
      canonicalUrl: 'https://example.com/title-search',
    });
    await createArticle({
      title: 'Refill habits',
      summary: 'A practical guide to refill stations',
      canonicalUrl: 'https://example.com/summary-search',
    });
    await createArticle({
      title: 'Farmland habitats',
      excerpt: 'Wildflower strips help pollinators move between fields.',
      canonicalUrl: 'https://example.com/excerpt-search',
    });

    const titleSearch = await request(app).get(`${baseUrl}?search=microforests`);
    const summarySearch = await request(app).get(`${baseUrl}?search=refill`);
    const excerptSearch = await request(app).get(`${baseUrl}?search=pollinators`);
    const noMatch = await request(app).get(`${baseUrl}?search=desertification`);

    expect(titleSearch.body.data.items.map((item: { title: string }) => item.title)).toEqual([
      'Microforests cool streets',
    ]);
    expect(summarySearch.body.data.items.map((item: { title: string }) => item.title)).toEqual([
      'Refill habits',
    ]);
    expect(excerptSearch.body.data.items.map((item: { title: string }) => item.title)).toEqual([
      'Farmland habitats',
    ]);
    expect(noMatch.body.data).toMatchObject({ total: 0, totalPages: 1, items: [] });
  });

  it('rejects malformed query parameters', async () => {
    const cases = ['page=0', 'page=abc', 'limit=101', 'category=Not A Slug', 'search='];

    for (const queryString of cases) {
      const response = await request(app).get(`${baseUrl}?${queryString}`);
      expect(response.status, queryString).toBe(400);
      expect(response.body.error.code, queryString).toBe('VALIDATION_ERROR');
    }
  });
});

describe('GET /api/v1/articles/:id', () => {
  it('returns an article detail with categories, tags, and source', async () => {
    await createCategory('Wildlife', 'wildlife');
    const source = await prisma.articleSource.create({
      data: {
        name: 'Example Wire',
        sourceType: 'API',
        websiteUrl: 'https://example.com',
      },
    });
    const article = await prisma.article.create({
      data: {
        sourceId: source.id,
        origin: 'API',
        title: 'Pollinator corridors',
        summary: 'Connecting habitat across farmland.',
        contentExcerpt: 'Wildflower strips link isolated patches of habitat.',
        canonicalUrl: 'https://example.com/pollinators',
        publishedAt: new Date('2026-02-01T10:00:00.000Z'),
        categoryAssignments: {
          create: [{ category: { connect: { slug: 'wildlife' } } }],
        },
        tagAssignments: {
          create: [
            {
              tag: {
                connectOrCreate: {
                  where: { slug: 'bees' },
                  create: { name: 'Bees', slug: 'bees' },
                },
              },
            },
          ],
        },
      },
    });

    const response = await request(app).get(`${baseUrl}/${article.id}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      id: article.id,
      title: 'Pollinator corridors',
      origin: 'API',
      status: 'PUBLISHED',
      source: { id: source.id, name: 'Example Wire' },
      categories: [{ slug: 'wildlife', name: 'Wildlife' }],
      tags: [{ slug: 'bees', name: 'Bees' }],
    });
    expect(JSON.stringify(response.body)).not.toMatch(
      /sourceId|submittedById|contentExcerpt|categoryAssignments|tagAssignments/,
    );
  });

  it('returns 404 for missing and non-published articles', async () => {
    const archived = await createArticle({
      title: 'Archived story',
      canonicalUrl: 'https://example.com/archived-detail',
      status: 'ARCHIVED',
    });

    const missing = await request(app).get(`${baseUrl}/00000000-0000-0000-0000-000000000000`);
    const hidden = await request(app).get(`${baseUrl}/${archived.id}`);

    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('ARTICLE_NOT_FOUND');
    expect(hidden.status).toBe(404);
    expect(hidden.body.error.code).toBe('ARTICLE_NOT_FOUND');
  });
});

describe('GET /api/v1/articles/categories', () => {
  it('returns categories ordered by name', async () => {
    await createCategory('Wildlife', 'wildlife', 'Habitats and species.');
    await createCategory('Climate', 'climate', 'A warming world.');

    const response = await request(app).get(`${baseUrl}/categories`);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([
      { id: expect.any(String), name: 'Climate', slug: 'climate', description: 'A warming world.' },
      {
        id: expect.any(String),
        name: 'Wildlife',
        slug: 'wildlife',
        description: 'Habitats and species.',
      },
    ]);
  });
});

describe('article canonical URLs', () => {
  it('enforces uniqueness at the database boundary', async () => {
    await createArticle({
      title: 'First article',
      canonicalUrl: 'https://example.com/duplicate',
    });

    await expect(
      createArticle({
        title: 'Duplicate article',
        canonicalUrl: 'https://example.com/duplicate',
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });
});
