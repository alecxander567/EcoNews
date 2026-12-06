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

async function grantRole(userId: string, role: 'MODERATOR' | 'ADMIN' | 'SUPER_ADMIN') {
  await prisma.userRole.create({ data: { userId, role } });
}

async function createSubmission(
  user: TestUser,
  sourceUrl = 'https://example.com/story',
  extra: { summary?: string; imageUrl?: string; categorySlug?: string } = {},
): Promise<string> {
  const response = await request(app)
    .post(`${API}/articles/submissions`)
    .set(user.auth)
    .send({ sourceUrl, proposedTitle: 'A submitted story', ...extra });

  expect(response.status).toBe(201);
  return response.body.data.id as string;
}

beforeEach(async () => {
  await resetDatabase();
});

describe('article submission review', () => {
  it('rejects an unknown category slug', async () => {
    const user = await createUser();

    const response = await request(app)
      .post(`${API}/articles/submissions`)
      .set(user.auth)
      .send({ sourceUrl: 'https://example.com/story', categorySlug: 'not-a-category' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_CATEGORY');
  });

  it('rejects a non-HTTP preview image URL', async () => {
    const user = await createUser();

    const response = await request(app)
      .post(`${API}/articles/submissions`)
      .set(user.auth)
      .send({ sourceUrl: 'https://example.com/story', imageUrl: 'ftp://example.com/a.jpg' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('notifies platform staff, and only staff, when a submission awaits review', async () => {
    const submitter = await createUser();
    const moderator = await createUser('mod@example.com', 'moderator', 'Moderator');
    await grantRole(moderator.id, 'MODERATOR');
    const regular = await createUser('regular@example.com', 'regular_user', 'Regular');

    await createSubmission(submitter);

    const staffNotifications = await prisma.notification.findMany({
      where: { userId: moderator.id },
    });
    expect(staffNotifications).toHaveLength(1);
    expect(staffNotifications[0]).toMatchObject({
      notificationType: 'ARTICLE_SUBMISSION_PENDING',
      actorId: submitter.id,
      referenceType: 'ARTICLE_SUBMISSION',
    });
    expect(await prisma.notification.count({ where: { userId: regular.id } })).toBe(0);
    expect(await prisma.notification.count({ where: { userId: submitter.id } })).toBe(0);
  });

  it('requires a moderator role', async () => {
    const user = await createUser();

    const unauthenticated = await request(app).get(`${API}/admin/submissions`);
    expect(unauthenticated.status).toBe(401);

    const forbidden = await request(app).get(`${API}/admin/submissions`).set(user.auth);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');
  });

  it('lists pending submissions for a moderator', async () => {
    const submitter = await createUser();
    const moderator = await createUser('mod@example.com', 'moderator', 'Moderator');
    await grantRole(moderator.id, 'MODERATOR');
    await createSubmission(submitter);

    const response = await request(app).get(`${API}/admin/submissions`).set(moderator.auth);

    expect(response.status).toBe(200);
    expect(response.body.data.items).toHaveLength(1);
    expect(response.body.data.items[0]).toMatchObject({
      status: 'PENDING',
      proposedTitle: 'A submitted story',
      submitter: { userId: submitter.id, displayName: 'EcoNews Reader' },
    });
  });

  it('approves a submission by creating and linking the article once', async () => {
    const submitter = await createUser();
    const moderator = await createUser('mod@example.com', 'moderator', 'Moderator');
    await grantRole(moderator.id, 'MODERATOR');
    const category = await prisma.articleCategory.create({
      data: { name: 'Climate', slug: 'climate', description: 'Climate coverage.' },
    });
    const submissionId = await createSubmission(submitter, 'https://example.com/story', {
      summary: 'Author-written summary.',
      imageUrl: 'https://example.com/cover.jpg',
      categorySlug: 'climate',
    });

    const queue = await request(app).get(`${API}/admin/submissions`).set(moderator.auth);
    expect(queue.body.data.items[0]).toMatchObject({
      proposedSummary: 'Author-written summary.',
      proposedImageUrl: 'https://example.com/cover.jpg',
    });

    // The admin only approves; the author's preview data is published as-is.
    const approved = await request(app)
      .post(`${API}/admin/submissions/${submissionId}/approve`)
      .set(moderator.auth)
      .send({});

    expect(approved.status).toBe(200);
    expect(approved.body.data.status).toBe('APPROVED');
    expect(approved.body.data.articleId).toBeTruthy();
    expect(approved.body.data.reviewer.userId).toBe(moderator.id);

    const article = await prisma.article.findUniqueOrThrow({
      where: { id: approved.body.data.articleId },
    });
    expect(article).toMatchObject({
      title: 'A submitted story',
      summary: 'Author-written summary.',
      imageUrl: 'https://example.com/cover.jpg',
      canonicalUrl: 'https://example.com/story',
      origin: 'USER_SUBMITTED',
      submittedById: submitter.id,
      status: 'PUBLISHED',
    });

    const assignment = await prisma.articleCategoryAssignment.findFirst({
      where: { articleId: article.id, categoryId: category.id },
    });
    expect(assignment).not.toBeNull();

    const log = await prisma.adminLog.findFirst({
      where: { action: 'ARTICLE_SUBMISSION_APPROVED' },
    });
    expect(log?.adminId).toBe(moderator.id);
    expect(log?.targetId).toBe(submissionId);

    const notification = await prisma.notification.findFirst({
      where: { userId: submitter.id, notificationType: 'ARTICLE_SUBMISSION_APPROVED' },
    });
    expect(notification).not.toBeNull();

    const again = await request(app)
      .post(`${API}/admin/submissions/${submissionId}/approve`)
      .set(moderator.auth)
      .send({});
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('SUBMISSION_ALREADY_REVIEWED');

    expect(await prisma.article.count()).toBe(1);
  });

  it('links an existing article instead of creating a duplicate', async () => {
    const submitter = await createUser();
    const moderator = await createUser('mod@example.com', 'moderator', 'Moderator');
    await grantRole(moderator.id, 'MODERATOR');
    const submissionId = await createSubmission(submitter, 'https://example.com/existing');

    const existing = await prisma.article.create({
      data: {
        origin: 'API',
        title: 'Existing story',
        canonicalUrl: 'https://example.com/existing',
      },
    });

    const approved = await request(app)
      .post(`${API}/admin/submissions/${submissionId}/approve`)
      .set(moderator.auth)
      .send({});

    expect(approved.status).toBe(200);
    expect(approved.body.data.articleId).toBe(existing.id);
    expect(await prisma.article.count()).toBe(1);
  });

  it('rejects a submission with an optional reason', async () => {
    const submitter = await createUser();
    const moderator = await createUser('mod@example.com', 'moderator', 'Moderator');
    await grantRole(moderator.id, 'MODERATOR');
    const submissionId = await createSubmission(submitter);

    const rejected = await request(app)
      .post(`${API}/admin/submissions/${submissionId}/reject`)
      .set(moderator.auth)
      .send({ reason: 'Not environmental news.' });

    expect(rejected.status).toBe(200);
    expect(rejected.body.data.status).toBe('REJECTED');
    expect(rejected.body.data.reviewReason).toBe('Not environmental news.');

    const log = await prisma.adminLog.findFirst({
      where: { action: 'ARTICLE_SUBMISSION_REJECTED' },
    });
    expect(log?.targetId).toBe(submissionId);

    const notification = await prisma.notification.findFirst({
      where: { userId: submitter.id, notificationType: 'ARTICLE_SUBMISSION_REJECTED' },
    });
    expect(notification).not.toBeNull();
  });

  it('returns queue and report counts in the admin overview', async () => {
    const submitter = await createUser();
    const moderator = await createUser('mod@example.com', 'moderator', 'Moderator');
    await grantRole(moderator.id, 'MODERATOR');
    await createSubmission(submitter);

    const target = await createUser('target@example.com', 'target_user', 'Target');
    await request(app)
      .post(`${API}/reports`)
      .set(submitter.auth)
      .send({ targetType: 'USER', targetId: target.id, reason: 'SPAM' });

    const response = await request(app).get(`${API}/admin/overview`).set(moderator.auth);

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      pendingReports: 1,
      pendingSubmissions: 1,
      resolvedReports: 0,
      dismissedReports: 0,
    });
  });
});
