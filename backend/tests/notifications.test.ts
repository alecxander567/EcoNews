import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { resetPushProvider, setPushProvider } from '../src/infrastructure/push';
import { resetWeatherProvider, setWeatherProvider } from '../src/infrastructure/weather';
import type {
  PushDeliveryResult,
  PushMessage,
  PushProvider,
} from '../src/infrastructure/push/push.types';
import { notificationsService } from '../src/modules/notifications/notifications.service';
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

async function makeFriends(user: TestUser, friend: TestUser): Promise<void> {
  const sent = await request(app)
    .post(`${API}/friends/requests`)
    .set(user.auth)
    .send({ receiverId: friend.id });

  expect(sent.status).toBe(201);

  const accepted = await request(app)
    .post(`${API}/friends/requests/${sent.body.data.id}/accept`)
    .set(friend.auth);

  expect(accepted.status).toBe(200);
}

class FakePushProvider implements PushProvider {
  readonly name = 'fake';

  calls: PushMessage[][] = [];

  constructor(
    private readonly handler: (messages: PushMessage[], attempt: number) => PushDeliveryResult[],
    private readonly configured = true,
  ) {}

  isConfigured(): boolean {
    return this.configured;
  }

  async send(messages: PushMessage[]): Promise<PushDeliveryResult[]> {
    this.calls.push(messages);
    return this.handler(messages, this.calls.length);
  }
}

function tokenResult(
  messages: PushMessage[],
  overrides: Partial<PushDeliveryResult> = {},
): PushDeliveryResult[] {
  return messages.map((message) => ({
    token: message.token,
    status: 'SENT',
    ...overrides,
  }));
}

async function registerToken(user: TestUser, token = 'device-token-abc-1234567890'): Promise<void> {
  const response = await request(app)
    .post(`${API}/notifications/push-tokens`)
    .set(user.auth)
    .send({ token, platform: 'ANDROID' });

  expect(response.status).toBe(201);
}

async function createStoredNotification(
  userId: string,
  type: 'NEW_MESSAGE' | 'SYSTEM' = 'SYSTEM',
): Promise<string> {
  const notification = await prisma.notification.create({
    data: { userId, notificationType: type },
    select: { id: true },
  });

  return notification.id;
}

beforeEach(async () => {
  await resetDatabase();
});

afterEach(() => {
  resetPushProvider();
  resetWeatherProvider();
});

describe('notification inbox', () => {
  it('requires authentication', async () => {
    const list = await request(app).get(`${API}/notifications`);
    const count = await request(app).get(`${API}/notifications/unread-count`);

    expect(list.status).toBe(401);
    expect(count.status).toBe(401);
  });

  it('creates friend request and acceptance notifications for the right recipient', async () => {
    const sender = await createUser('sender@example.com', 'sender_user', 'Sender');
    const receiver = await createUser('receiver@example.com', 'receiver_user', 'Receiver');

    const sent = await request(app)
      .post(`${API}/friends/requests`)
      .set(sender.auth)
      .send({ receiverId: receiver.id });

    expect(sent.status).toBe(201);

    const receiverInbox = await request(app).get(`${API}/notifications`).set(receiver.auth);

    expect(receiverInbox.status).toBe(200);
    expect(receiverInbox.body.data.items).toHaveLength(1);
    expect(receiverInbox.body.data.items[0]).toMatchObject({
      type: 'FRIEND_REQUEST',
      isRead: false,
      referenceType: 'FRIEND_REQUEST',
      referenceId: sent.body.data.id,
      actor: {
        userId: sender.id,
        username: 'sender_user',
        displayName: 'Sender',
      },
    });

    const senderInbox = await request(app).get(`${API}/notifications`).set(sender.auth);
    expect(senderInbox.body.data.items).toHaveLength(0);

    const accepted = await request(app)
      .post(`${API}/friends/requests/${sent.body.data.id}/accept`)
      .set(receiver.auth);
    expect(accepted.status).toBe(200);

    const acceptedInbox = await request(app).get(`${API}/notifications`).set(sender.auth);

    expect(acceptedInbox.body.data.items).toHaveLength(1);
    expect(acceptedInbox.body.data.items[0]).toMatchObject({
      type: 'FRIEND_ACCEPTED',
      referenceType: 'USER',
      referenceId: receiver.id,
    });
  });

  it('counts unread rows, filters unread-only, and paginates', async () => {
    const user = await createUser();

    for (let index = 0; index < 3; index += 1) {
      await createStoredNotification(user.id);
    }

    const firstRead = await prisma.notification.findFirstOrThrow({
      where: { userId: user.id },
      orderBy: { createdAt: 'asc' },
    });

    const marked = await request(app)
      .post(`${API}/notifications/${firstRead.id}/read`)
      .set(user.auth);

    expect(marked.status).toBe(200);
    expect(marked.body.data.isRead).toBe(true);

    const count = await request(app).get(`${API}/notifications/unread-count`).set(user.auth);
    expect(count.body.data.count).toBe(2);

    const unread = await request(app)
      .get(`${API}/notifications`)
      .query({ unreadOnly: 'true', page: 1, limit: 1 })
      .set(user.auth);

    expect(unread.status).toBe(200);
    expect(unread.body.data.items).toHaveLength(1);
    expect(unread.body.data.total).toBe(2);
    expect(unread.body.data.unreadCount).toBe(2);
    expect(unread.body.data.totalPages).toBe(2);

    const readAll = await request(app).post(`${API}/notifications/read-all`).set(user.auth);

    expect(readAll.status).toBe(200);
    expect(readAll.body.data.marked).toBe(2);

    const after = await request(app).get(`${API}/notifications/unread-count`).set(user.auth);
    expect(after.body.data.count).toBe(0);
  });

  it('does not let a user read or count another user notification', async () => {
    const owner = await createUser();
    const intruder = await createUser('intruder@example.com', 'intruder_user', 'Intruder');

    const notificationId = await createStoredNotification(owner.id);

    const attempt = await request(app)
      .post(`${API}/notifications/${notificationId}/read`)
      .set(intruder.auth);

    expect(attempt.status).toBe(404);
    expect(attempt.body.error.code).toBe('NOTIFICATION_NOT_FOUND');

    const stored = await prisma.notification.findUniqueOrThrow({
      where: { id: notificationId },
    });
    expect(stored.isRead).toBe(false);

    const readAll = await request(app).post(`${API}/notifications/read-all`).set(intruder.auth);
    expect(readAll.body.data.marked).toBe(0);

    const count = await request(app).get(`${API}/notifications/unread-count`).set(intruder.auth);
    expect(count.body.data.count).toBe(0);
  });

  it('keeps emission idempotent for a repeated dedupe key', async () => {
    const user = await createUser();

    const first = await notificationsService.emit({
      userId: user.id,
      type: 'SYSTEM',
      dedupeKey: `system:${user.id}:welcome`,
    });
    const second = await notificationsService.emit({
      userId: user.id,
      type: 'SYSTEM',
      dedupeKey: `system:${user.id}:welcome`,
    });

    expect(first.created).toBe(true);
    expect(second.created).toBe(false);

    const stored = await prisma.notification.count({ where: { userId: user.id } });
    expect(stored).toBe(1);
  });

  it('does not fail the caller when a notification cannot be stored', async () => {
    await expect(
      notificationsService.notify({
        userId: '00000000-0000-0000-0000-000000000000',
        type: 'SYSTEM',
      }),
    ).resolves.toBeUndefined();
  });

  it('notifies the article author and parent comment author without self-notifying', async () => {
    const author = await createUser('author@example.com', 'article_author', 'Author');
    const commenter = await createUser('commenter@example.com', 'commenter_user', 'Commenter');
    const replier = await createUser('replier@example.com', 'replier_user', 'Replier');

    const article = await prisma.article.create({
      data: {
        origin: 'API',
        title: 'Wetlands recovery',
        canonicalUrl: 'https://example.com/wetlands',
        publisherName: 'Test Publisher',
        publishedAt: new Date(),
        submittedById: author.id,
      },
    });

    const parent = await request(app)
      .post(`${API}/articles/${article.id}/comments`)
      .set(commenter.auth)
      .send({ content: 'This is encouraging.' });

    expect(parent.status).toBe(201);

    const reply = await request(app)
      .post(`${API}/articles/${article.id}/comments`)
      .set(replier.auth)
      .send({
        content: 'Agreed, great progress.',
        parentCommentId: parent.body.data.id,
      });

    expect(reply.status).toBe(201);

    const authorInbox = await request(app).get(`${API}/notifications`).set(author.auth);
    expect(authorInbox.body.data.items).toHaveLength(2);

    const parentAuthorInbox = await request(app).get(`${API}/notifications`).set(commenter.auth);
    expect(parentAuthorInbox.body.data.items).toHaveLength(1);
    expect(parentAuthorInbox.body.data.items[0]).toMatchObject({
      type: 'ARTICLE_COMMENT',
      referenceType: 'ARTICLE',
      referenceId: article.id,
    });

    const replierInbox = await request(app).get(`${API}/notifications`).set(replier.auth);
    expect(replierInbox.body.data.items).toHaveLength(0);
  });

  it('notifies conversation participants about new messages', async () => {
    const sender = await createUser('sender@example.com', 'sender_user', 'Sender');
    const receiver = await createUser('receiver@example.com', 'receiver_user', 'Receiver');
    await makeFriends(sender, receiver);

    const conversation = await request(app)
      .post(`${API}/conversations/direct`)
      .set(sender.auth)
      .send({ participantId: receiver.id });

    expect(conversation.status).toBe(201);

    const sent = await request(app)
      .post(`${API}/conversations/${conversation.body.data.id}/messages`)
      .set(sender.auth)
      .send({
        content: 'Meet at the river bank?',
        clientMessageId: 'client-message-0001',
      });

    expect(sent.status).toBe(201);

    const receiverInbox = await request(app).get(`${API}/notifications`).set(receiver.auth);

    const messageNotification = receiverInbox.body.data.items.find(
      (item: { type: string }) => item.type === 'NEW_MESSAGE',
    );

    expect(messageNotification).toMatchObject({
      type: 'NEW_MESSAGE',
      referenceType: 'CONVERSATION',
      referenceId: conversation.body.data.id,
    });
    expect(JSON.stringify(messageNotification)).not.toContain('Meet at the river bank?');

    const senderInbox = await request(app).get(`${API}/notifications`).set(sender.auth);
    expect(
      senderInbox.body.data.items.some((item: { type: string }) => item.type === 'NEW_MESSAGE'),
    ).toBe(false);
  });

  it('notifies a community post author when a moderator approves the post', async () => {
    const owner = await createUser('owner@example.com', 'community_owner', 'Owner');
    const member = await createUser('member@example.com', 'community_member', 'Member');

    const community = await request(app)
      .post(`${API}/communities`)
      .set(owner.auth)
      .send({ name: 'Reviewed Community', requiresPostApproval: true });

    expect(community.status).toBe(201);

    await prisma.communityMember.create({
      data: {
        communityId: community.body.data.id,
        userId: member.id,
        role: 'MEMBER',
        status: 'ACTIVE',
      },
    });

    const post = await request(app)
      .post(`${API}/communities/${community.body.data.id}/posts`)
      .set(member.auth)
      .send({ content: 'A pending report.' });

    expect(post.status).toBe(201);

    const approved = await request(app)
      .post(`${API}/communities/${community.body.data.id}/posts/${post.body.data.id}/approve`)
      .set(owner.auth);

    expect(approved.status).toBe(200);

    const inbox = await request(app).get(`${API}/notifications`).set(member.auth);

    expect(inbox.body.data.items).toHaveLength(1);
    expect(inbox.body.data.items[0]).toMatchObject({
      type: 'COMMUNITY_POST_APPROVED',
      referenceType: 'COMMUNITY',
      referenceId: community.body.data.id,
    });

    const ownerInbox = await request(app).get(`${API}/notifications`).set(owner.auth);
    expect(ownerInbox.body.data.items).toHaveLength(0);
  });

  it('notifies other community members when someone publishes a post', async () => {
    const owner = await createUser('owner@example.com', 'community_owner', 'Owner');
    const member = await createUser('member@example.com', 'community_member', 'Member');

    const community = await request(app)
      .post(`${API}/communities`)
      .set(owner.auth)
      .send({ name: 'River Guardians' });

    expect(community.status).toBe(201);

    await prisma.communityMember.create({
      data: {
        communityId: community.body.data.id,
        userId: member.id,
        role: 'MEMBER',
        status: 'ACTIVE',
      },
    });

    const post = await request(app)
      .post(`${API}/communities/${community.body.data.id}/posts`)
      .set(owner.auth)
      .send({ content: 'Clean-up on Saturday morning.' });

    expect(post.status).toBe(201);

    const memberInbox = await request(app).get(`${API}/notifications`).set(member.auth);

    expect(memberInbox.body.data.items).toHaveLength(1);
    expect(memberInbox.body.data.items[0]).toMatchObject({
      type: 'COMMUNITY_POST_CREATED',
      referenceType: 'COMMUNITY',
      referenceId: community.body.data.id,
      actor: { userId: owner.id },
    });

    const ownerInbox = await request(app).get(`${API}/notifications`).set(owner.auth);
    expect(ownerInbox.body.data.items).toHaveLength(0);
  });

  it('notifies a user when their community join request is approved', async () => {
    const owner = await createUser('owner@example.com', 'community_owner', 'Owner');
    const member = await createUser('member@example.com', 'community_member', 'Member');

    const community = await request(app)
      .post(`${API}/communities`)
      .set(owner.auth)
      .send({ name: 'River Guardians' });

    expect(community.status).toBe(201);

    const joined = await request(app)
      .post(`${API}/communities/${community.body.data.id}/join`)
      .set(member.auth);

    expect(joined.status).toBe(200);
    expect(joined.body.data.viewer).toEqual({ role: 'MEMBER', status: 'PENDING' });

    const approved = await request(app)
      .post(`${API}/communities/${community.body.data.id}/join-requests/${member.id}/approve`)
      .set(owner.auth);

    expect(approved.status).toBe(200);

    const inbox = await request(app).get(`${API}/notifications`).set(member.auth);

    expect(inbox.body.data.items).toHaveLength(1);
    expect(inbox.body.data.items[0]).toMatchObject({
      type: 'COMMUNITY_JOIN_APPROVED',
      referenceType: 'COMMUNITY',
      referenceId: community.body.data.id,
      actor: { userId: owner.id },
    });

    // The owner was told about the pending request earlier; approval itself is
    // reported only to the requester.
    const ownerInbox = await request(app).get(`${API}/notifications`).set(owner.auth);
    expect(
      ownerInbox.body.data.items.some(
        (item: { type: string }) => item.type === 'COMMUNITY_JOIN_APPROVED',
      ),
    ).toBe(false);
  });

  it('notifies an article submitter when someone votes on their article', async () => {
    const author = await createUser('author@example.com', 'article_author', 'Author');
    const voter = await createUser('voter@example.com', 'article_voter', 'Voter');

    const article = await prisma.article.create({
      data: {
        origin: 'API',
        title: 'Solar farms expand',
        canonicalUrl: 'https://example.com/solar-farms',
        publisherName: 'Test Publisher',
        publishedAt: new Date(),
        submittedById: author.id,
      },
    });

    const upvote = await request(app)
      .put(`${API}/articles/${article.id}/vote`)
      .set(voter.auth)
      .send({ vote: 'UPVOTE' });

    expect(upvote.status).toBe(200);

    const downvote = await request(app)
      .put(`${API}/articles/${article.id}/vote`)
      .set(voter.auth)
      .send({ vote: 'DOWNVOTE' });

    expect(downvote.status).toBe(200);

    const authorInbox = await request(app).get(`${API}/notifications`).set(author.auth);

    expect(authorInbox.body.data.items).toHaveLength(2);
    expect(authorInbox.body.data.items.map((item: { type: string }) => item.type)).toEqual([
      'ARTICLE_DOWNVOTE',
      'ARTICLE_UPVOTE',
    ]);

    const voterInbox = await request(app).get(`${API}/notifications`).set(voter.auth);
    expect(voterInbox.body.data.items).toHaveLength(0);
  });

  it('notifies a community post author and parent comment author about comments', async () => {
    const owner = await createUser('owner@example.com', 'community_owner', 'Owner');
    const member = await createUser('member@example.com', 'community_member', 'Member');
    const replier = await createUser('replier@example.com', 'community_replier', 'Replier');

    const community = await request(app)
      .post(`${API}/communities`)
      .set(owner.auth)
      .send({ name: 'River Guardians' });

    expect(community.status).toBe(201);

    for (const user of [member, replier]) {
      await prisma.communityMember.create({
        data: {
          communityId: community.body.data.id,
          userId: user.id,
          role: 'MEMBER',
          status: 'ACTIVE',
        },
      });
    }

    const post = await request(app)
      .post(`${API}/communities/${community.body.data.id}/posts`)
      .set(owner.auth)
      .send({ content: 'Clean-up on Saturday morning.' });

    expect(post.status).toBe(201);

    const comment = await request(app)
      .post(`${API}/communities/${community.body.data.id}/posts/${post.body.data.id}/comments`)
      .set(member.auth)
      .send({ content: 'I will be there.' });

    expect(comment.status).toBe(201);

    const reply = await request(app)
      .post(`${API}/communities/${community.body.data.id}/posts/${post.body.data.id}/comments`)
      .set(replier.auth)
      .send({ content: 'See you there.', parentCommentId: comment.body.data.id });

    expect(reply.status).toBe(201);

    const ownerInbox = await request(app).get(`${API}/notifications`).set(owner.auth);
    const ownerCommentNotifications = ownerInbox.body.data.items.filter(
      (item: { type: string }) => item.type === 'COMMUNITY_POST_COMMENT',
    );

    expect(ownerCommentNotifications).toHaveLength(2);
    expect(ownerCommentNotifications[0]).toMatchObject({
      referenceType: 'COMMUNITY',
      referenceId: community.body.data.id,
    });

    const memberInbox = await request(app).get(`${API}/notifications`).set(member.auth);
    const memberCommentNotifications = memberInbox.body.data.items.filter(
      (item: { type: string }) => item.type === 'COMMUNITY_POST_COMMENT',
    );

    expect(memberCommentNotifications).toHaveLength(1);
    expect(memberCommentNotifications[0]).toMatchObject({ actor: { userId: replier.id } });

    const replierInbox = await request(app).get(`${API}/notifications`).set(replier.auth);
    expect(
      replierInbox.body.data.items.some(
        (item: { type: string }) => item.type === 'COMMUNITY_POST_COMMENT',
      ),
    ).toBe(false);
  });

  it('notifies a community post author when someone votes on the post', async () => {
    const owner = await createUser('owner@example.com', 'community_owner', 'Owner');
    const member = await createUser('member@example.com', 'community_member', 'Member');

    const community = await request(app)
      .post(`${API}/communities`)
      .set(owner.auth)
      .send({ name: 'River Guardians' });

    expect(community.status).toBe(201);

    await prisma.communityMember.create({
      data: {
        communityId: community.body.data.id,
        userId: member.id,
        role: 'MEMBER',
        status: 'ACTIVE',
      },
    });

    const post = await request(app)
      .post(`${API}/communities/${community.body.data.id}/posts`)
      .set(owner.auth)
      .send({ content: 'Clean-up on Saturday morning.' });

    expect(post.status).toBe(201);

    const upvote = await request(app)
      .post(`${API}/communities/${community.body.data.id}/posts/${post.body.data.id}/vote`)
      .set(member.auth)
      .send({ vote: 'UPVOTE' });

    expect(upvote.status).toBe(200);

    const downvote = await request(app)
      .post(`${API}/communities/${community.body.data.id}/posts/${post.body.data.id}/vote`)
      .set(member.auth)
      .send({ vote: 'DOWNVOTE' });

    expect(downvote.status).toBe(200);

    const ownerInbox = await request(app).get(`${API}/notifications`).set(owner.auth);
    const voteNotifications = ownerInbox.body.data.items.filter((item: { type: string }) =>
      item.type.startsWith('COMMUNITY_POST_'),
    );

    expect(voteNotifications.map((item: { type: string }) => item.type)).toEqual([
      'COMMUNITY_POST_DOWNVOTE',
      'COMMUNITY_POST_UPVOTE',
    ]);

    const memberInbox = await request(app).get(`${API}/notifications`).set(member.auth);
    expect(
      memberInbox.body.data.items.some(
        (item: { type: string }) =>
          item.type.startsWith('COMMUNITY_POST_') && item.type.endsWith('VOTE'),
      ),
    ).toBe(false);
  });

  it('notifies the community owner when someone requests to join', async () => {
    const owner = await createUser('owner@example.com', 'community_owner', 'Owner');
    const requester = await createUser('requester@example.com', 'community_requester', 'Requester');

    const community = await request(app)
      .post(`${API}/communities`)
      .set(owner.auth)
      .send({ name: 'River Guardians' });

    expect(community.status).toBe(201);

    const joined = await request(app)
      .post(`${API}/communities/${community.body.data.id}/join`)
      .set(requester.auth);

    expect(joined.status).toBe(200);
    expect(joined.body.data.viewer).toEqual({ role: 'MEMBER', status: 'PENDING' });

    const ownerInbox = await request(app).get(`${API}/notifications`).set(owner.auth);

    expect(ownerInbox.body.data.items).toHaveLength(1);
    expect(ownerInbox.body.data.items[0]).toMatchObject({
      type: 'COMMUNITY_JOIN_REQUEST',
      referenceType: 'COMMUNITY',
      referenceId: community.body.data.id,
      actor: { userId: requester.id },
    });

    const requesterInbox = await request(app).get(`${API}/notifications`).set(requester.auth);
    expect(requesterInbox.body.data.items).toHaveLength(0);
  });

  it('notifies active users once when a new daily challenge selection is generated', async () => {
    setWeatherProvider({
      name: 'test-weather',
      isConfigured: () => true,
      fetchDaily: async (date) => ({
        date,
        temperatureMaxC: 22,
        temperatureMinC: 14,
        precipitationProbabilityMax: 10,
        weatherCode: 1,
        windSpeedMaxKmh: 12,
        uvIndexMax: 4,
      }),
    });
    const creator = await createUser('creator@example.com', 'challenge_creator', 'Creator');
    const reader = await createUser('reader@example.com', 'challenge_reader', 'Reader');
    await prisma.challengeCategory.create({
      data: {
        name: 'Climate Action',
        slug: 'climate-action',
        description: 'Reduce emissions and support climate solutions.',
      },
    });

    const today = new Date().toISOString().split('T')[0];

    const generated = await request(app)
      .post(`${API}/challenges/daily-challenges`)
      .set(creator.auth)
      .send({ date: today });

    expect(generated.status).toBe(201);

    for (const user of [creator, reader]) {
      const inbox = await request(app).get(`${API}/notifications`).set(user.auth);

      expect(inbox.body.data.items).toHaveLength(1);
      expect(inbox.body.data.items[0]).toMatchObject({
        type: 'CHALLENGE_AVAILABLE',
        referenceType: 'DAILY_CHALLENGE',
      });
    }

    const regenerated = await request(app)
      .post(`${API}/challenges/daily-challenges`)
      .set(creator.auth)
      .send({ date: today });

    expect(regenerated.status).toBe(201);

    const readerInbox = await request(app).get(`${API}/notifications`).set(reader.auth);
    expect(readerInbox.body.data.items).toHaveLength(1);
  });
});

describe('push token registration', () => {
  it('requires authentication', async () => {
    const response = await request(app)
      .post(`${API}/notifications/push-tokens`)
      .send({ token: 'device-token-abc-1234567890', platform: 'ANDROID' });

    expect(response.status).toBe(401);
  });

  it('registers a token, updates it on re-registration, and stores the latest owner', async () => {
    const first = await createUser('first@example.com', 'first_user', 'First');
    const second = await createUser('second@example.com', 'second_user', 'Second');
    const token = 'device-token-shared-1234567890';

    await registerToken(first, token);

    const update = await request(app)
      .post(`${API}/notifications/push-tokens`)
      .set(first.auth)
      .send({
        token,
        platform: 'IOS',
        deviceId: 'iphone-15',
      });

    expect(update.status).toBe(201);
    expect(update.body.data).toMatchObject({
      platform: 'IOS',
      deviceId: 'iphone-15',
    });

    await registerToken(second, token);

    const stored = await prisma.userPushToken.findUniqueOrThrow({
      where: { token },
    });
    expect(stored.userId).toBe(second.id);
  });

  it('only lets the owning user remove a token', async () => {
    const owner = await createUser();
    const intruder = await createUser('intruder@example.com', 'intruder_user', 'Intruder');
    const token = 'device-token-owned-1234567890';

    await registerToken(owner, token);

    const refused = await request(app)
      .delete(`${API}/notifications/push-tokens`)
      .set(intruder.auth)
      .send({ token });

    expect(refused.status).toBe(200);
    expect(refused.body.data.removed).toBe(false);

    expect(await prisma.userPushToken.count({ where: { token } })).toBe(1);

    const removed = await request(app)
      .delete(`${API}/notifications/push-tokens`)
      .set(owner.auth)
      .send({ token });

    expect(removed.status).toBe(200);
    expect(removed.body.data.removed).toBe(true);

    expect(await prisma.userPushToken.count({ where: { token } })).toBe(0);
  });

  it('validates the token payload', async () => {
    const user = await createUser();

    const response = await request(app)
      .post(`${API}/notifications/push-tokens`)
      .set(user.auth)
      .send({ token: 'short', platform: 'ANDROID' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('push delivery', () => {
  it('retries a transient provider failure and marks the token as used', async () => {
    const user = await createUser();
    const token = 'device-token-retry-1234567890';
    await registerToken(user, token);

    const notificationId = await createStoredNotification(user.id, 'NEW_MESSAGE');

    const provider = new FakePushProvider((messages, attempt) =>
      attempt === 1
        ? tokenResult(messages, { status: 'FAILED', errorCode: 'UNAVAILABLE' })
        : tokenResult(messages),
    );
    setPushProvider(provider);

    const summary = await notificationsService.deliverPush(notificationId);

    expect(provider.calls).toHaveLength(2);
    expect(summary).toMatchObject({
      attempted: 1,
      delivered: 1,
      failed: 0,
      skipped: 0,
      invalidatedTokens: 0,
    });

    const stored = await prisma.userPushToken.findUniqueOrThrow({
      where: { token },
    });
    expect(stored.lastUsedAt).not.toBeNull();
  });

  it('removes tokens the provider reports as invalid without retrying', async () => {
    const user = await createUser();
    const token = 'device-token-invalid-1234567890';
    await registerToken(user, token);

    const notificationId = await createStoredNotification(user.id, 'NEW_MESSAGE');

    const provider = new FakePushProvider((messages) =>
      tokenResult(messages, {
        status: 'FAILED',
        errorCode: 'UNREGISTERED',
        invalidToken: true,
      }),
    );
    setPushProvider(provider);

    const summary = await notificationsService.deliverPush(notificationId);

    expect(provider.calls).toHaveLength(1);
    expect(summary).toMatchObject({
      attempted: 1,
      delivered: 0,
      failed: 1,
      invalidatedTokens: 1,
    });

    expect(await prisma.userPushToken.count({ where: { token } })).toBe(0);
  });

  it('keeps the inbox usable when push is not configured', async () => {
    const user = await createUser();
    await registerToken(user, 'device-token-noconfig-1234567890');

    const notificationId = await createStoredNotification(user.id);

    const provider = new FakePushProvider(() => [], false);
    setPushProvider(provider);

    const summary = await notificationsService.deliverPush(notificationId);

    expect(provider.calls).toHaveLength(0);
    expect(summary).toMatchObject({
      attempted: 1,
      delivered: 0,
      skipped: 1,
    });

    const inbox = await request(app).get(`${API}/notifications`).set(user.auth);
    expect(inbox.body.data.items).toHaveLength(1);
  });

  it('skips push when the recipient disabled push in settings', async () => {
    const user = await createUser();
    await registerToken(user, 'device-token-disabled-1234567890');

    await prisma.userSettings.update({
      where: { userId: user.id },
      data: { pushEnabled: false },
    });

    const notificationId = await createStoredNotification(user.id);

    const provider = new FakePushProvider((messages) => tokenResult(messages));
    setPushProvider(provider);

    const summary = await notificationsService.deliverPush(notificationId);

    expect(provider.calls).toHaveLength(0);
    expect(summary).toMatchObject({ attempted: 0, delivered: 0 });
  });

  it('reports a provider exception without throwing', async () => {
    const user = await createUser();
    await registerToken(user, 'device-token-throw-1234567890');

    const notificationId = await createStoredNotification(user.id);

    const provider: PushProvider = {
      name: 'throwing',
      isConfigured: () => true,
      send: async () => {
        throw new Error('Provider is down.');
      },
    };
    setPushProvider(provider);

    const summary = await notificationsService.deliverPush(notificationId);

    expect(summary.failed).toBe(1);
  });
});
