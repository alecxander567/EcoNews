import type { SubmissionStatus, VoteType } from '@prisma/client';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { prisma, resetDatabase } from './helpers/database';
import { API, app, signUp } from './helpers/http';

const baseUrl = `${API}/articles`;

interface TestUser {
  id: string;
  token: string;
  auth: { Authorization: string };
}

async function createUser(
  email = 'reader@example.com',
  username = 'econews_reader',
  displayName = 'EcoNews Reader',
): Promise<TestUser> {
  const response = await signUp({ email, username, displayName });
  expect(response.status).toBe(201);

  const token = response.body.data.tokens.accessToken as string;
  return {
    id: response.body.data.user.id,
    token,
    auth: { Authorization: `Bearer ${token}` },
  };
}

async function createArticle(input: {
  title?: string;
  canonicalUrl?: string;
  publishedAt?: string;
}) {
  return prisma.article.create({
    data: {
      origin: 'API',
      title: input.title ?? 'Test article',
      canonicalUrl: input.canonicalUrl ?? 'https://example.com/story',
      publisherName: 'Test Publisher',
      publishedAt: input.publishedAt ? new Date(input.publishedAt) : new Date(),
    },
  });
}

beforeEach(async () => {
  await resetDatabase();
});

describe('article votes', () => {
  it('requires authentication', async () => {
    const article = await createArticle({});

    const response = await request(app)
      .put(`${baseUrl}/${article.id}/vote`)
      .send({ vote: 'UPVOTE' });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('creates one vote per user and updates an existing vote', async () => {
    const first = await createUser();
    const second = await createUser('second@example.com', 'second_reader', 'Second Reader');
    const article = await createArticle({});

    const firstVote = await request(app)
      .put(`${baseUrl}/${article.id}/vote`)
      .set(first.auth)
      .send({ vote: 'UPVOTE' });
    expect(firstVote.status).toBe(200);
    expect(firstVote.body.data).toMatchObject({
      articleId: article.id,
      upvotes: 1,
      downvotes: 0,
      score: 1,
      viewerVote: 'UPVOTE',
    });

    const secondVote = await request(app)
      .put(`${baseUrl}/${article.id}/vote`)
      .set(second.auth)
      .send({ vote: 'DOWNVOTE' });
    expect(secondVote.body.data).toMatchObject({ upvotes: 1, downvotes: 1, score: 0 });

    const changedVote = await request(app)
      .put(`${baseUrl}/${article.id}/vote`)
      .set(first.auth)
      .send({ vote: 'DOWNVOTE' });
    expect(changedVote.body.data).toMatchObject({
      upvotes: 0,
      downvotes: 2,
      score: -2,
      viewerVote: 'DOWNVOTE',
    });

    expect(await prisma.articleVote.count({ where: { articleId: article.id } })).toBe(2);
  });

  it('returns viewer state and stats on article detail', async () => {
    const user = await createUser();
    const article = await createArticle({});
    await request(app).put(`${baseUrl}/${article.id}/vote`).set(user.auth).send({ vote: 'UPVOTE' });
    await request(app).put(`${baseUrl}/${article.id}/bookmark`).set(user.auth).send();

    const response = await request(app).get(`${baseUrl}/${article.id}`).set(user.auth);

    expect(response.status).toBe(200);
    expect(response.body.data.viewer).toEqual({ vote: 'UPVOTE', bookmarked: true });
    expect(response.body.data.stats).toMatchObject({
      upvotes: 1,
      downvotes: 0,
      score: 1,
      commentCount: 0,
      bookmarkCount: 1,
    });
  });

  it('removes a vote and rejects malformed input or missing articles', async () => {
    const user = await createUser();
    const article = await createArticle({});

    await request(app).put(`${baseUrl}/${article.id}/vote`).set(user.auth).send({ vote: 'UPVOTE' });

    const removed = await request(app).delete(`${baseUrl}/${article.id}/vote`).set(user.auth);
    expect(removed.status).toBe(200);
    expect(removed.body.data).toMatchObject({ score: 0, viewerVote: null });

    const invalidVote = await request(app)
      .put(`${baseUrl}/${article.id}/vote`)
      .set(user.auth)
      .send({ vote: 'SIDEWAYS' as VoteType });
    expect(invalidVote.status).toBe(400);

    const malformedId = await request(app)
      .put(`${baseUrl}/not-a-uuid/vote`)
      .set(user.auth)
      .send({ vote: 'UPVOTE' });
    expect(malformedId.status).toBe(400);

    const missing = await request(app)
      .put(`${baseUrl}/00000000-0000-0000-0000-000000000000/vote`)
      .set(user.auth)
      .send({ vote: 'UPVOTE' });
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('ARTICLE_NOT_FOUND');
  });
});

describe('article bookmarks', () => {
  it('requires authentication', async () => {
    const article = await createArticle({});

    const add = await request(app).put(`${baseUrl}/${article.id}/bookmark`).send();
    const list = await request(app).get(`${baseUrl}/bookmarks`);

    expect(add.status).toBe(401);
    expect(list.status).toBe(401);
  });

  it('adds idempotently, lists persisted bookmarks, and removes them', async () => {
    const user = await createUser();
    const article = await createArticle({ title: 'Saved story' });

    const firstAdd = await request(app)
      .put(`${baseUrl}/${article.id}/bookmark`)
      .set(user.auth)
      .send();
    const secondAdd = await request(app)
      .put(`${baseUrl}/${article.id}/bookmark`)
      .set(user.auth)
      .send();

    expect(firstAdd.body.data).toEqual({ articleId: article.id, bookmarked: true });
    expect(secondAdd.body.data).toEqual({ articleId: article.id, bookmarked: true });
    expect(await prisma.articleBookmark.count()).toBe(1);

    const list = await request(app).get(`${baseUrl}/bookmarks`).set(user.auth);
    expect(list.status).toBe(200);
    expect(list.body.data).toMatchObject({ total: 1, page: 1, totalPages: 1 });
    expect(list.body.data.items[0]).toMatchObject({
      id: article.id,
      title: 'Saved story',
      viewer: { vote: null, bookmarked: true },
    });

    const removed = await request(app).delete(`${baseUrl}/${article.id}/bookmark`).set(user.auth);
    expect(removed.body.data).toEqual({ articleId: article.id, bookmarked: false });

    const empty = await request(app).get(`${baseUrl}/bookmarks`).set(user.auth);
    expect(empty.body.data).toMatchObject({ total: 0, items: [] });
  });

  it('does not expose one user bookmarks to another', async () => {
    const owner = await createUser();
    const other = await createUser('other@example.com', 'other_reader', 'Other Reader');
    const article = await createArticle({});
    await request(app).put(`${baseUrl}/${article.id}/bookmark`).set(owner.auth).send();

    const otherList = await request(app).get(`${baseUrl}/bookmarks`).set(other.auth);

    expect(otherList.body.data).toMatchObject({ total: 0, items: [] });
  });

  it('includes viewer bookmark state in the feed without making it private', async () => {
    const owner = await createUser();
    const article = await createArticle({});
    await request(app).put(`${baseUrl}/${article.id}/bookmark`).set(owner.auth).send();

    const authenticated = await request(app).get(baseUrl).set(owner.auth);
    const anonymous = await request(app).get(baseUrl);

    expect(authenticated.body.data.items[0].viewer).toEqual({
      vote: null,
      bookmarked: true,
    });
    expect(anonymous.body.data.items[0].viewer).toBeNull();
  });
});

describe('article comments', () => {
  it('requires authentication to write but lists publicly', async () => {
    const article = await createArticle({});

    const anonymousPost = await request(app)
      .post(`${baseUrl}/${article.id}/comments`)
      .send({ content: 'Hello' });
    expect(anonymousPost.status).toBe(401);

    const list = await request(app).get(`${baseUrl}/${article.id}/comments`);
    expect(list.status).toBe(200);
    expect(list.body.data).toMatchObject({ total: 0, items: [] });
  });

  it('creates and paginates comments with author DTOs', async () => {
    const user = await createUser();
    const article = await createArticle({});

    for (const content of ['First', 'Second', 'Third']) {
      const created = await request(app)
        .post(`${baseUrl}/${article.id}/comments`)
        .set(user.auth)
        .send({ content });
      expect(created.status).toBe(201);
      expect(created.body.data.author).toMatchObject({
        id: user.id,
        username: 'econews_reader',
        displayName: 'EcoNews Reader',
      });
    }

    const firstPage = await request(app).get(`${baseUrl}/${article.id}/comments?limit=2&page=1`);
    const secondPage = await request(app).get(`${baseUrl}/${article.id}/comments?limit=2&page=2`);

    expect(firstPage.body.data).toMatchObject({ page: 1, limit: 2, total: 3, totalPages: 2 });
    expect(
      firstPage.body.data.items.map((comment: { content: string }) => comment.content),
    ).toEqual(['Third', 'Second']);
    expect(
      secondPage.body.data.items.map((comment: { content: string }) => comment.content),
    ).toEqual(['First']);
  });

  it('supports replies only within the same article', async () => {
    const user = await createUser();
    const article = await createArticle({});
    const otherArticle = await createArticle({
      title: 'Other article',
      canonicalUrl: 'https://example.com/other',
    });
    const parent = await request(app)
      .post(`${baseUrl}/${article.id}/comments`)
      .set(user.auth)
      .send({ content: 'Parent comment' });

    const reply = await request(app)
      .post(`${baseUrl}/${article.id}/comments`)
      .set(user.auth)
      .send({ content: 'A reply', parentCommentId: parent.body.data.id });
    expect(reply.status).toBe(201);
    expect(reply.body.data.parentCommentId).toBe(parent.body.data.id);

    const unrelatedParent = await request(app)
      .post(`${baseUrl}/${otherArticle.id}/comments`)
      .set(user.auth)
      .send({ content: 'Elsewhere' });

    const invalid = await request(app)
      .post(`${baseUrl}/${article.id}/comments`)
      .set(user.auth)
      .send({ content: 'Bad reply', parentCommentId: unrelatedParent.body.data.id });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('INVALID_PARENT_COMMENT');
  });

  it('enforces comment ownership for edits and deletes', async () => {
    const owner = await createUser();
    const other = await createUser('other@example.com', 'other_reader', 'Other Reader');
    const article = await createArticle({});
    const comment = await request(app)
      .post(`${baseUrl}/${article.id}/comments`)
      .set(owner.auth)
      .send({ content: 'Original comment' });

    const forbiddenEdit = await request(app)
      .patch(`${baseUrl}/${article.id}/comments/${comment.body.data.id}`)
      .set(other.auth)
      .send({ content: 'Hijacked' });
    expect(forbiddenEdit.status).toBe(403);
    expect(forbiddenEdit.body.error.code).toBe('COMMENT_FORBIDDEN');

    const edited = await request(app)
      .patch(`${baseUrl}/${article.id}/comments/${comment.body.data.id}`)
      .set(owner.auth)
      .send({ content: 'Edited comment' });
    expect(edited.status).toBe(200);
    expect(edited.body.data.content).toBe('Edited comment');

    const forbiddenDelete = await request(app)
      .delete(`${baseUrl}/${article.id}/comments/${comment.body.data.id}`)
      .set(other.auth);
    expect(forbiddenDelete.status).toBe(403);

    const deleted = await request(app)
      .delete(`${baseUrl}/${article.id}/comments/${comment.body.data.id}`)
      .set(owner.auth);
    expect(deleted.status).toBe(200);

    const stored = await prisma.articleComment.findUnique({
      where: { id: comment.body.data.id },
    });
    expect(stored?.deletedAt).toBeInstanceOf(Date);

    const list = await request(app).get(`${baseUrl}/${article.id}/comments`);
    expect(list.body.data).toMatchObject({ total: 0, items: [] });
  });

  it('rejects invalid content and missing articles', async () => {
    const user = await createUser();
    const article = await createArticle({});

    const blank = await request(app)
      .post(`${baseUrl}/${article.id}/comments`)
      .set(user.auth)
      .send({ content: '   ' });
    expect(blank.status).toBe(400);

    const long = await request(app)
      .post(`${baseUrl}/${article.id}/comments`)
      .set(user.auth)
      .send({ content: 'x'.repeat(2001) });
    expect(long.status).toBe(400);

    const missing = await request(app)
      .post(`${baseUrl}/00000000-0000-0000-0000-000000000000/comments`)
      .set(user.auth)
      .send({ content: 'No article' });
    expect(missing.status).toBe(404);
  });
});

describe('article submissions', () => {
  it('requires authentication', async () => {
    const response = await request(app)
      .post(`${baseUrl}/submissions`)
      .send({ sourceUrl: 'https://example.com/new-story' });

    expect(response.status).toBe(401);
  });

  it('normalizes submitted URLs and lists only the caller submissions', async () => {
    const user = await createUser();
    const other = await createUser('other@example.com', 'other_reader', 'Other Reader');

    const created = await request(app).post(`${baseUrl}/submissions`).set(user.auth).send({
      sourceUrl: 'HTTPS://Example.com/story/?utm_source=newsletter&b=2&a=1#section',
      proposedTitle: '  A better future  ',
    });

    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      sourceUrl: 'https://example.com/story?a=1&b=2',
      proposedTitle: 'A better future',
      status: 'PENDING' satisfies SubmissionStatus,
      articleId: null,
    });

    await request(app)
      .post(`${baseUrl}/submissions`)
      .set(other.auth)
      .send({ sourceUrl: 'https://example.com/another-story' });

    const mine = await request(app).get(`${baseUrl}/submissions/mine`).set(user.auth);
    expect(mine.status).toBe(200);
    expect(mine.body.data).toMatchObject({ total: 1, page: 1, totalPages: 1 });
    expect(mine.body.data.items[0].sourceUrl).toBe('https://example.com/story?a=1&b=2');
  });

  it('rejects duplicate submissions after normalization', async () => {
    const user = await createUser();

    const first = await request(app)
      .post(`${baseUrl}/submissions`)
      .set(user.auth)
      .send({ sourceUrl: 'https://example.com/duplicate-submission' });
    expect(first.status).toBe(201);

    const duplicate = await request(app)
      .post(`${baseUrl}/submissions`)
      .set(user.auth)
      .send({ sourceUrl: 'https://example.com/duplicate-submission/?utm_campaign=x' });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('SUBMISSION_ALREADY_EXISTS');
    expect(await prisma.articleSubmission.count()).toBe(1);
  });

  it('rejects URLs that already exist as canonical articles', async () => {
    const user = await createUser();
    await createArticle({
      title: 'Existing story',
      canonicalUrl: 'https://example.com/existing-story',
    });

    const response = await request(app)
      .post(`${baseUrl}/submissions`)
      .set(user.auth)
      .send({ sourceUrl: 'https://example.com/existing-story?utm_source=feed' });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('ARTICLE_ALREADY_EXISTS');
    expect(await prisma.articleSubmission.count()).toBe(0);
  });

  it('rejects invalid or unsafe URLs', async () => {
    const user = await createUser();
    const invalidUrls = [
      'not-a-url',
      '/relative/path',
      'ftp://example.com/story',
      'javascript:alert(1)',
      'https://user:password@example.com/story',
    ];

    for (const sourceUrl of invalidUrls) {
      const response = await request(app)
        .post(`${baseUrl}/submissions`)
        .set(user.auth)
        .send({ sourceUrl });

      expect(response.status, sourceUrl).toBe(400);
      expect(response.body.error.code, sourceUrl).toBe('INVALID_ARTICLE_URL');
    }

    expect(await prisma.articleSubmission.count()).toBe(0);
  });
});
