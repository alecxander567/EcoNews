import { randomUUID } from 'node:crypto';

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

async function createArticle(): Promise<string> {
  const article = await prisma.article.create({
    data: {
      origin: 'API',
      title: 'A reportable article',
      canonicalUrl: `https://example.com/${randomUUID()}`,
    },
    select: { id: true },
  });

  return article.id;
}

async function createConversationWithMessage(
  participantId: string,
  senderId: string,
): Promise<string> {
  const conversation = await prisma.conversation.create({
    data: {
      conversationType: 'DIRECT',
      directKey: [participantId, senderId].sort().join(':'),
    },
    select: { id: true },
  });

  await prisma.conversationMember.createMany({
    data: [participantId, senderId].map((userId) => ({
      conversationId: conversation.id,
      userId,
    })),
  });

  const message = await prisma.message.create({
    data: {
      conversationId: conversation.id,
      senderId,
      content: 'A reportable message',
    },
    select: { id: true },
  });

  return message.id;
}

function report(user: TestUser, body: Record<string, unknown>) {
  return request(app).post(`${API}/reports`).set(user.auth).send(body);
}

beforeEach(async () => {
  await resetDatabase();
});

describe('content reports', () => {
  it('requires authentication', async () => {
    const response = await request(app)
      .post(`${API}/reports`)
      .send({ targetType: 'USER', targetId: randomUUID(), reason: 'SPAM' });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects an unknown target type and a malformed target id', async () => {
    const user = await createUser();

    const unknownType = await report(user, {
      targetType: 'PRIVATE_MESSAGE',
      targetId: randomUUID(),
      reason: 'SPAM',
    });
    expect(unknownType.status).toBe(400);
    expect(unknownType.body.error.code).toBe('VALIDATION_ERROR');

    const malformedId = await report(user, {
      targetType: 'USER',
      targetId: 'not-a-uuid',
      reason: 'SPAM',
    });
    expect(malformedId.status).toBe(400);
  });

  it('rejects a target that does not exist or exists under another type', async () => {
    const user = await createUser();
    const articleId = await createArticle();

    const missing = await report(user, {
      targetType: 'USER',
      targetId: randomUUID(),
      reason: 'SPAM',
    });
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('REPORT_TARGET_NOT_FOUND');

    const wrongType = await report(user, {
      targetType: 'COMMUNITY_POST',
      targetId: articleId,
      reason: 'SPAM',
    });
    expect(wrongType.status).toBe(404);
  });

  it('creates a report without leaking moderation metadata', async () => {
    const user = await createUser();
    const other = await createUser('other@example.com', 'other_user', 'Other');
    const articleId = await createArticle();

    const response = await report(user, {
      targetType: 'ARTICLE',
      targetId: articleId,
      reason: 'MISINFORMATION',
      description: 'This claim is not supported by the linked source.',
    });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      targetType: 'ARTICLE',
      targetId: articleId,
      reason: 'MISINFORMATION',
      status: 'PENDING',
    });
    expect(response.body.data.reporter).toBeUndefined();
    expect(response.body.data.reviewer).toBeUndefined();
    expect(response.body.data.description).toBeUndefined();
    expect(response.body.data.reviewedAt).toBeUndefined();

    const stored = await prisma.contentReport.findFirst({
      where: { reporterId: user.id, targetId: articleId },
    });
    expect(stored?.description).toContain('not supported');
    expect(stored?.reviewedById).toBeNull();
    expect(other.id).toBeTruthy();
  });

  it('rejects a duplicate pending report from the same reporter', async () => {
    const user = await createUser();
    const target = await createUser('target@example.com', 'target_user', 'Target');

    const first = await report(user, {
      targetType: 'USER',
      targetId: target.id,
      reason: 'HARASSMENT',
    });
    expect(first.status).toBe(201);

    const duplicate = await report(user, {
      targetType: 'USER',
      targetId: target.id,
      reason: 'SPAM',
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('REPORT_ALREADY_PENDING');
  });

  it('rejects reporting yourself', async () => {
    const user = await createUser();

    const response = await report(user, {
      targetType: 'USER',
      targetId: user.id,
      reason: 'OTHER',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('CANNOT_REPORT_SELF');
  });

  it('only lets conversation participants report a message', async () => {
    const participant = await createUser('participant@example.com', 'participant', 'Participant');
    const sender = await createUser('sender@example.com', 'sender', 'Sender');
    const outsider = await createUser('outsider@example.com', 'outsider', 'Outsider');
    const messageId = await createConversationWithMessage(participant.id, sender.id);

    const forbidden = await report(outsider, {
      targetType: 'MESSAGE',
      targetId: messageId,
      reason: 'HARASSMENT',
    });
    expect(forbidden.status).toBe(403);

    const allowed = await report(participant, {
      targetType: 'MESSAGE',
      targetId: messageId,
      reason: 'HARASSMENT',
    });
    expect(allowed.status).toBe(201);
  });
});

describe('moderation queue', () => {
  async function createPendingReport(reporter: TestUser, targetId: string): Promise<string> {
    const response = await report(reporter, {
      targetType: 'USER',
      targetId,
      reason: 'SPAM',
    });
    expect(response.status).toBe(201);
    return response.body.data.id as string;
  }

  it('forbids regular users from the moderation queue', async () => {
    const user = await createUser();

    const response = await request(app).get(`${API}/admin/reports`).set(user.auth);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('lists reports for a moderator and supports filters', async () => {
    const reporter = await createUser();
    const moderator = await createUser('mod@example.com', 'moderator', 'Moderator');
    await grantRole(moderator.id, 'MODERATOR');
    const target = await createUser('target@example.com', 'target_user', 'Target');

    await createPendingReport(reporter, target.id);

    const response = await request(app)
      .get(`${API}/admin/reports?status=PENDING&targetType=USER`)
      .set(moderator.auth);

    expect(response.status).toBe(200);
    expect(response.body.data.items).toHaveLength(1);
    expect(response.body.data.items[0].reporter.userId).toBe(reporter.id);
    expect(response.body.data.items[0].targetType).toBe('USER');

    const empty = await request(app)
      .get(`${API}/admin/reports?status=RESOLVED`)
      .set(moderator.auth);
    expect(empty.body.data.items).toHaveLength(0);
  });

  it('resolves a report once and writes an audit entry', async () => {
    const reporter = await createUser();
    const moderator = await createUser('mod@example.com', 'moderator', 'Moderator');
    await grantRole(moderator.id, 'MODERATOR');
    const target = await createUser('target@example.com', 'target_user', 'Target');
    const reportId = await createPendingReport(reporter, target.id);

    const resolved = await request(app)
      .post(`${API}/admin/reports/${reportId}/resolve`)
      .set(moderator.auth)
      .send({ note: 'Confirmed spam.' });

    expect(resolved.status).toBe(200);
    expect(resolved.body.data.status).toBe('RESOLVED');
    expect(resolved.body.data.reviewer.userId).toBe(moderator.id);
    expect(resolved.body.data.reviewedAt).toBeTruthy();

    const log = await prisma.adminLog.findFirst({ where: { action: 'REPORT_RESOLVED' } });
    expect(log?.adminId).toBe(moderator.id);
    expect(log?.targetId).toBe(reportId);
    expect(log?.metadata).toMatchObject({ reportTargetType: 'USER', note: 'Confirmed spam.' });

    const again = await request(app)
      .post(`${API}/admin/reports/${reportId}/resolve`)
      .set(moderator.auth)
      .send({});
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('REPORT_ALREADY_REVIEWED');
  });

  it('dismisses a report and records the decision', async () => {
    const reporter = await createUser();
    const moderator = await createUser('mod@example.com', 'moderator', 'Moderator');
    await grantRole(moderator.id, 'MODERATOR');
    const target = await createUser('target@example.com', 'target_user', 'Target');
    const reportId = await createPendingReport(reporter, target.id);

    const dismissed = await request(app)
      .post(`${API}/admin/reports/${reportId}/dismiss`)
      .set(moderator.auth)
      .send({});

    expect(dismissed.status).toBe(200);
    expect(dismissed.body.data.status).toBe('DISMISSED');

    const log = await prisma.adminLog.findFirst({ where: { action: 'REPORT_DISMISSED' } });
    expect(log?.targetId).toBe(reportId);
  });

  it('returns 404 for an unknown report', async () => {
    const moderator = await createUser('mod@example.com', 'moderator', 'Moderator');
    await grantRole(moderator.id, 'MODERATOR');

    const response = await request(app)
      .post(`${API}/admin/reports/${randomUUID()}/resolve`)
      .set(moderator.auth)
      .send({});

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('REPORT_NOT_FOUND');
  });
});

describe('platform role administration', () => {
  it('requires the admin tier to read roles', async () => {
    const moderator = await createUser('mod@example.com', 'moderator', 'Moderator');
    await grantRole(moderator.id, 'MODERATOR');
    const target = await createUser('target@example.com', 'target_user', 'Target');

    const forbidden = await request(app)
      .get(`${API}/admin/users/${target.id}/roles`)
      .set(moderator.auth);
    expect(forbidden.status).toBe(403);

    const admin = await createUser('admin@example.com', 'admin', 'Admin');
    await grantRole(admin.id, 'ADMIN');

    const allowed = await request(app).get(`${API}/admin/users/${target.id}/roles`).set(admin.auth);
    expect(allowed.status).toBe(200);
    expect(allowed.body.data.roles).toEqual(['USER']);
  });

  it('lets an admin manage moderators but not the admin tier', async () => {
    const admin = await createUser('admin@example.com', 'admin', 'Admin');
    await grantRole(admin.id, 'ADMIN');
    const target = await createUser('target@example.com', 'target_user', 'Target');

    const moderator = await request(app)
      .put(`${API}/admin/users/${target.id}/roles`)
      .set(admin.auth)
      .send({ roles: ['USER', 'MODERATOR'] });
    expect(moderator.status).toBe(200);
    expect(moderator.body.data.roles).toEqual(['MODERATOR', 'USER']);

    const escalation = await request(app)
      .put(`${API}/admin/users/${target.id}/roles`)
      .set(admin.auth)
      .send({ roles: ['ADMIN'] });
    expect(escalation.status).toBe(403);
    expect(escalation.body.error.code).toBe('ROLE_ESCALATION_FORBIDDEN');
  });

  it('lets a super admin grant admin roles and writes an audit entry', async () => {
    const superAdmin = await createUser('root@example.com', 'root', 'Root');
    await grantRole(superAdmin.id, 'SUPER_ADMIN');
    const target = await createUser('target@example.com', 'target_user', 'Target');

    const response = await request(app)
      .put(`${API}/admin/users/${target.id}/roles`)
      .set(superAdmin.auth)
      .send({ roles: ['USER', 'ADMIN'] });

    expect(response.status).toBe(200);
    expect(response.body.data.roles).toEqual(['ADMIN', 'USER']);

    const log = await prisma.adminLog.findFirst({ where: { action: 'USER_ROLES_UPDATED' } });
    expect(log?.targetId).toBe(target.id);
    expect(log?.metadata).toMatchObject({ before: ['USER'], after: ['USER', 'ADMIN'] });
  });

  it('rejects changing your own roles and duplicate role payloads', async () => {
    const superAdmin = await createUser('root@example.com', 'root', 'Root');
    await grantRole(superAdmin.id, 'SUPER_ADMIN');

    const selfChange = await request(app)
      .put(`${API}/admin/users/${superAdmin.id}/roles`)
      .set(superAdmin.auth)
      .send({ roles: ['USER'] });
    expect(selfChange.status).toBe(400);
    expect(selfChange.body.error.code).toBe('CANNOT_CHANGE_OWN_ROLES');

    const target = await createUser('target@example.com', 'target_user', 'Target');
    const duplicates = await request(app)
      .put(`${API}/admin/users/${target.id}/roles`)
      .set(superAdmin.auth)
      .send({ roles: ['USER', 'USER'] });
    expect(duplicates.status).toBe(400);
  });

  it('exposes the paginated audit log to admins only', async () => {
    const admin = await createUser('admin@example.com', 'admin', 'Admin');
    await grantRole(admin.id, 'ADMIN');
    const target = await createUser('target@example.com', 'target_user', 'Target');

    await request(app)
      .put(`${API}/admin/users/${target.id}/roles`)
      .set(admin.auth)
      .send({ roles: ['MODERATOR'] });

    const response = await request(app).get(`${API}/admin/logs`).set(admin.auth);
    expect(response.status).toBe(200);
    expect(response.body.data.items).toHaveLength(1);
    expect(response.body.data.items[0].action).toBe('USER_ROLES_UPDATED');
    expect(response.body.data.items[0].admin.userId).toBe(admin.id);
  });
});
