import type { ArticleStatus } from '@prisma/client';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { prisma, resetDatabase } from './helpers/database';
import { API, app, signUp } from './helpers/http';

interface TestUser {
  id: string;
  auth: { Authorization: string };
}

async function createUser(
  email = 'reader@example.com',
  username = 'econews_reader',
  displayName = 'EcoNews Reader',
): Promise<TestUser> {
  const response = await signUp({ email, username, displayName });
  expect(response.status).toBe(201);

  return {
    id: response.body.data.user.id as string,
    auth: { Authorization: `Bearer ${response.body.data.tokens.accessToken}` },
  };
}

async function createCategory(name: string, slug: string) {
  return prisma.articleCategory.create({
    data: { name, slug },
  });
}

async function createArticle(input: {
  title: string;
  canonicalUrl: string;
  categorySlugs?: string[];
  status?: ArticleStatus;
}) {
  return prisma.article.create({
    data: {
      origin: 'API',
      title: input.title,
      canonicalUrl: input.canonicalUrl,
      status: input.status ?? 'PUBLISHED',
      categoryAssignments: {
        create: (input.categorySlugs ?? []).map((slug) => ({
          category: { connect: { slug } },
        })),
      },
    },
  });
}

beforeEach(async () => {
  await resetDatabase();
});

describe('GET /api/v1/users/me/analytics', () => {
  it('requires authentication and rejects suspended accounts', async () => {
    const unauthenticated = await request(app).get(`${API}/users/me/analytics`);
    expect(unauthenticated.status).toBe(401);

    const user = await createUser();
    await prisma.user.update({
      where: { id: user.id },
      data: { accountStatus: 'SUSPENDED' },
    });

    const suspended = await request(app).get(`${API}/users/me/analytics`).set(user.auth);
    expect(suspended.status).toBe(403);
    expect(suspended.body.error.code).toBe('ACCOUNT_INACTIVE');
  });

  it('returns empty metrics for a user with no reads or bookmarks', async () => {
    const user = await createUser();

    const response = await request(app).get(`${API}/users/me/analytics`).set(user.auth);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({
      articlesReadCount: 0,
      totalViewsCount: 0,
      bookmarkedCount: 0,
      recentReads30d: 0,
      topCategory: null,
      categories: [],
    });
  });

  it('records authenticated article views with deduplication and ignores anonymous views', async () => {
    const user = await createUser();
    await createCategory('Climate', 'climate');
    const article = await createArticle({
      title: 'Solar grid storage',
      canonicalUrl: 'https://example.com/solar-storage',
      categorySlugs: ['climate'],
    });

    await request(app).get(`${API}/articles/${article.id}`).expect(200);
    expect(await prisma.articleView.count()).toBe(0);

    await request(app).get(`${API}/articles/${article.id}`).set(user.auth).expect(200);
    await request(app).get(`${API}/articles/${article.id}`).set(user.auth).expect(200);

    const views = await prisma.articleView.findMany({ where: { userId: user.id } });
    expect(views).toHaveLength(1);

    const analytics = await request(app).get(`${API}/users/me/analytics`).set(user.auth);
    expect(analytics.status).toBe(200);
    expect(analytics.body.data).toMatchObject({
      articlesReadCount: 1,
      totalViewsCount: 1,
      bookmarkedCount: 0,
      recentReads30d: 1,
      topCategory: { name: 'Climate', slug: 'climate' },
    });
  });

  it('aggregates reading and bookmarking interests per user and excludes non-published articles', async () => {
    const reader = await createUser();
    const other = await createUser('other@example.com', 'other_reader', 'Other Reader');

    await createCategory('Climate', 'climate');
    await createCategory('Wildlife', 'wildlife');

    const climateOne = await createArticle({
      title: 'Climate 1',
      canonicalUrl: 'https://example.com/climate-1',
      categorySlugs: ['climate'],
    });
    const climateTwo = await createArticle({
      title: 'Climate 2',
      canonicalUrl: 'https://example.com/climate-2',
      categorySlugs: ['climate'],
    });
    const wildlifeOne = await createArticle({
      title: 'Wildlife 1',
      canonicalUrl: 'https://example.com/wildlife-1',
      categorySlugs: ['wildlife'],
    });
    const archived = await createArticle({
      title: 'Archived climate story',
      canonicalUrl: 'https://example.com/climate-archived',
      categorySlugs: ['climate'],
      status: 'ARCHIVED',
    });

    await request(app).get(`${API}/articles/${climateOne.id}`).set(reader.auth).expect(200);
    await request(app).get(`${API}/articles/${climateTwo.id}`).set(reader.auth).expect(200);
    await request(app).get(`${API}/articles/${wildlifeOne.id}`).set(reader.auth).expect(200);

    await request(app).put(`${API}/articles/${climateOne.id}/bookmark`).set(reader.auth).expect(200);

    // Other user's activity must stay isolated.
    await request(app).get(`${API}/articles/${wildlifeOne.id}`).set(other.auth).expect(200);
    await request(app).put(`${API}/articles/${wildlifeOne.id}/bookmark`).set(other.auth).expect(200);

    // Historical (> 30 days) and non-published view rows.
    const fortyDaysAgo = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000);
    await prisma.articleView.createMany({
      data: [
        { articleId: climateOne.id, userId: reader.id, viewedAt: fortyDaysAgo },
        { articleId: archived.id, userId: reader.id, viewedAt: new Date() },
      ],
    });
    await prisma.articleBookmark.create({
      data: { articleId: archived.id, userId: reader.id },
    });

    const firstCheck = await request(app).get(`${API}/users/me/analytics`).set(reader.auth);
    expect(firstCheck.status).toBe(200);
    expect(firstCheck.body.data).toMatchObject({
      articlesReadCount: 3,
      totalViewsCount: 4,
      bookmarkedCount: 1,
      recentReads30d: 3,
      topCategory: { name: 'Climate', slug: 'climate' },
      categories: [
        {
          name: 'Climate',
          slug: 'climate',
          reads: 2,
          bookmarks: 1,
          totalInteractions: 3,
          sharePercent: 75,
        },
        {
          name: 'Wildlife',
          slug: 'wildlife',
          reads: 1,
          bookmarks: 0,
          totalInteractions: 1,
          sharePercent: 25,
        },
      ],
    });

    // Removing the bookmark immediately updates the user's interest breakdown.
    await request(app)
      .delete(`${API}/articles/${climateOne.id}/bookmark`)
      .set(reader.auth)
      .expect(200);

    const afterUnbookmark = await request(app).get(`${API}/users/me/analytics`).set(reader.auth);
    expect(afterUnbookmark.status).toBe(200);
    expect(afterUnbookmark.body.data).toMatchObject({
      articlesReadCount: 3,
      bookmarkedCount: 0,
      topCategory: { name: 'Climate', slug: 'climate' },
      categories: [
        {
          slug: 'climate',
          reads: 2,
          bookmarks: 0,
          totalInteractions: 2,
          sharePercent: 67,
        },
        {
          slug: 'wildlife',
          reads: 1,
          bookmarks: 0,
          totalInteractions: 1,
          sharePercent: 33,
        },
      ],
    });
  });
});
