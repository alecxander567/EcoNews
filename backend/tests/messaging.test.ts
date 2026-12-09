import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

import { io as createSocketClient, type Socket } from 'socket.io-client';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { createSocketServer } from '../src/sockets/socket.server';
import { prisma, resetDatabase } from './helpers/database';
import { API, app, signUp } from './helpers/http';

interface TestUser {
  id: string;
  token: string;
  auth: { Authorization: string };
}

interface ConversationBody {
  id: string;
  type: 'DIRECT' | 'COMMUNITY' | 'GROUP';
  community: { id: string; name: string; slug: string } | null;
  participants: { userId: string; lastReadAt: string | null }[];
  lastMessage: { id: string; content: string | null } | null;
  unreadCount: number;
}

interface MessageBody {
  id: string;
  conversationId: string;
  content: string | null;
  senderId: string | null;
  sender: { userId: string; username: string } | null;
  clientMessageId: string | null;
  createdAt: string;
}

let httpServer: ReturnType<typeof createServer>;
let socketServer: ReturnType<typeof createSocketServer>;
let port: number;
let clients: Socket[] = [];

async function createUser(
  email = 'reader@example.com',
  username = 'econews_reader',
  displayName = 'EcoNews Reader',
): Promise<TestUser> {
  const response = await signUp({ email, username, displayName });
  expect(response.status).toBe(201);

  const accessToken = response.body.data.tokens.accessToken as string;

  return {
    id: response.body.data.user.id as string,
    token: accessToken,
    auth: { Authorization: `Bearer ${accessToken}` },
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

async function createCommunity(owner: TestUser): Promise<string> {
  const response = await request(app)
    .post(`${API}/communities`)
    .set(owner.auth)
    .send({ name: 'River Guardians' });

  expect(response.status).toBe(201);
  return response.body.data.id as string;
}

async function addMember(communityId: string, user: TestUser): Promise<void> {
  await prisma.communityMember.create({
    data: { communityId, userId: user.id, role: 'MEMBER', status: 'ACTIVE' },
  });
}

function startDirectConversation(user: TestUser, participantId: string) {
  return request(app).post(`${API}/conversations/direct`).set(user.auth).send({ participantId });
}

async function createDirectConversation(user: TestUser, friend: TestUser): Promise<string> {
  const response = await startDirectConversation(user, friend.id);

  expect(response.status).toBe(201);
  return response.body.data.id as string;
}

function sendMessage(
  user: TestUser,
  conversationId: string,
  content = 'Hello from the river clean-up.',
  clientMessageId = `client-${Date.now()}-${Math.random().toString(36).slice(2)}`,
) {
  return request(app)
    .post(`${API}/conversations/${conversationId}/messages`)
    .set(user.auth)
    .send({ content, clientMessageId });
}

function connect(token?: string): Socket {
  const socket = createSocketClient(`http://127.0.0.1:${port}`, {
    auth: token ? { token } : {},
    transports: ['websocket'],
    reconnection: false,
    forceNew: true,
  });

  clients.push(socket);
  return socket;
}

async function waitForConnect(socket: Socket): Promise<void> {
  if (socket.connected) {
    return;
  }

  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Socket connection timed out.')), 5000);

    socket.once('connect', () => {
      clearTimeout(timer);
      resolve();
    });
    socket.once('connect_error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

function waitForEvent<T>(socket: Socket, event: string, timeoutMs = 5000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}.`)), timeoutMs);

    socket.once(event, (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

function emitWithAck<T>(
  socket: Socket,
  event: string,
  payload: unknown,
  timeoutMs = 5000,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`Timed out acknowledging ${event}.`)),
      timeoutMs,
    );

    socket.emit(event, payload, (response: T) => {
      clearTimeout(timer);
      resolve(response);
    });
  });
}

async function joinConversation(socket: Socket, conversationId: string): Promise<void> {
  const response = await emitWithAck<{ ok: boolean; code?: string }>(socket, 'conversation:join', {
    conversationId,
  });

  expect(response.ok).toBe(true);
}

beforeAll(async () => {
  httpServer = createServer(app);
  socketServer = createSocketServer(httpServer);

  await new Promise<void>((resolve) => {
    httpServer.listen(0, '127.0.0.1', () => resolve());
  });

  port = (httpServer.address() as AddressInfo).port;
});

afterEach(() => {
  for (const client of clients) {
    client.disconnect();
  }
  clients = [];
});

afterAll(async () => {
  await new Promise<void>((resolve) => {
    socketServer.close(() => resolve());
  });
});

beforeEach(async () => {
  await resetDatabase();
});

describe('messaging REST', () => {
  it('requires authentication for the conversation list', async () => {
    const response = await request(app).get(`${API}/conversations`);

    expect(response.status).toBe(401);
  });

  it('only allows direct conversations between friends and reuses the sorted pair', async () => {
    const alice = await createUser('alice@example.com', 'alice_river', 'Alice');
    const bob = await createUser('bob@example.com', 'bob_river', 'Bob');
    const stranger = await createUser('stranger@example.com', 'stranger_river', 'Stranger');

    const refused = await startDirectConversation(alice, stranger.id);
    expect(refused.status).toBe(403);
    expect(refused.body.error.code).toBe('NOT_FRIENDS');

    await makeFriends(alice, bob);

    const created = await startDirectConversation(alice, bob.id);
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ type: 'DIRECT', unreadCount: 0 });
    expect(created.body.data.participants).toHaveLength(2);

    const reused = await startDirectConversation(bob, alice.id);
    expect(reused.body.data.id).toBe(created.body.data.id);

    const stored = await prisma.conversation.findFirstOrThrow({
      where: { id: created.body.data.id },
    });
    const expectedKey = alice.id < bob.id ? `${alice.id}:${bob.id}` : `${bob.id}:${alice.id}`;
    expect(stored.directKey).toBe(expectedKey);
    expect(stored.conversationType).toBe('DIRECT');

    const self = await startDirectConversation(alice, alice.id);
    expect(self.status).toBe(400);
    expect(self.body.error.code).toBe('SELF_CONVERSATION');
  });

  it('creates a community conversation once and enforces active membership', async () => {
    const owner = await createUser();
    const member = await createUser('member@example.com', 'river_member', 'River Member');
    const outsider = await createUser('outsider@example.com', 'outsider_user', 'Outsider');
    const communityId = await createCommunity(owner);
    await addMember(communityId, member);

    const opened = await request(app)
      .post(`${API}/conversations/communities/${communityId}`)
      .set(owner.auth);

    expect(opened.status).toBe(201);
    expect(opened.body.data.type).toBe('COMMUNITY');
    expect(opened.body.data.community.id).toBe(communityId);

    const reused = await request(app)
      .post(`${API}/conversations/communities/${communityId}`)
      .set(member.auth);
    expect(reused.body.data.id).toBe(opened.body.data.id);

    const memberRow = await prisma.conversationMember.findUnique({
      where: {
        conversationId_userId: {
          conversationId: opened.body.data.id,
          userId: member.id,
        },
      },
    });
    expect(memberRow).not.toBeNull();

    const refused = await request(app)
      .post(`${API}/conversations/communities/${communityId}`)
      .set(outsider.auth);
    expect(refused.status).toBe(403);
    expect(refused.body.error.code).toBe('COMMUNITY_NOT_MEMBER');

    await prisma.communityMember.update({
      where: { communityId_userId: { communityId, userId: member.id } },
      data: { status: 'BANNED' },
    });

    const banned = await request(app)
      .get(`${API}/conversations/${opened.body.data.id}`)
      .set(member.auth);
    expect(banned.status).toBe(403);
    expect(banned.body.error.code).toBe('MEMBERSHIP_BANNED');
  });

  it('persists messages and hides them from non-participants', async () => {
    const alice = await createUser('alice@example.com', 'alice_river', 'Alice');
    const bob = await createUser('bob@example.com', 'bob_river', 'Bob');
    const outsider = await createUser('outsider@example.com', 'outsider_user', 'Outsider');
    await makeFriends(alice, bob);
    const conversationId = await createDirectConversation(alice, bob);

    const sent = await sendMessage(alice, conversationId, 'First message.');
    expect(sent.status).toBe(201);
    expect(sent.body.data).toMatchObject({
      conversationId,
      content: 'First message.',
      senderId: alice.id,
      sender: { userId: alice.id, username: 'alice_river' },
    });

    const listed = await request(app)
      .get(`${API}/conversations/${conversationId}/messages`)
      .set(bob.auth);
    expect(listed.status).toBe(200);
    expect(listed.body.data.items).toHaveLength(1);
    expect(listed.body.data.items[0].id).toBe(sent.body.data.id);

    const conversation = await request(app)
      .get(`${API}/conversations/${conversationId}`)
      .set(bob.auth);
    expect(conversation.body.data.unreadCount).toBe(1);

    const participants = await request(app)
      .get(`${API}/conversations/${conversationId}/participants`)
      .set(bob.auth);
    expect(participants.status).toBe(200);
    expect(participants.body.data.items).toHaveLength(2);

    const outsiderRead = await request(app)
      .get(`${API}/conversations/${conversationId}/messages`)
      .set(outsider.auth);
    expect(outsiderRead.status).toBe(403);
    expect(outsiderRead.body.error.code).toBe('CONVERSATION_FORBIDDEN');

    const outsiderWrite = await sendMessage(outsider, conversationId, 'Let me in.');
    expect(outsiderWrite.status).toBe(403);
    expect(outsiderWrite.body.error.code).toBe('CONVERSATION_FORBIDDEN');
  });

  it('returns the original message for a repeated client message id', async () => {
    const alice = await createUser('alice@example.com', 'alice_river', 'Alice');
    const bob = await createUser('bob@example.com', 'bob_river', 'Bob');
    await makeFriends(alice, bob);
    const conversationId = await createDirectConversation(alice, bob);

    const first = await sendMessage(alice, conversationId, 'Only once.', 'retry-12345678');
    const replay = await sendMessage(alice, conversationId, 'Only once.', 'retry-12345678');

    expect(replay.status).toBe(201);
    expect(replay.body.data.id).toBe(first.body.data.id);

    const stored = await prisma.message.findMany({ where: { conversationId } });
    expect(stored).toHaveLength(1);
  });

  it('advances read state and clears the unread count', async () => {
    const alice = await createUser('alice@example.com', 'alice_river', 'Alice');
    const bob = await createUser('bob@example.com', 'bob_river', 'Bob');
    await makeFriends(alice, bob);
    const conversationId = await createDirectConversation(alice, bob);
    const message = await sendMessage(alice, conversationId, 'Read me.');

    const read = await request(app)
      .post(`${API}/conversations/${conversationId}/read`)
      .set(bob.auth)
      .send({ messageId: message.body.data.id });

    expect(read.status).toBe(200);
    expect(read.body.data.readMessageIds).toEqual([message.body.data.id]);

    const conversation = await request(app)
      .get(`${API}/conversations/${conversationId}`)
      .set(bob.auth);
    expect(conversation.body.data.unreadCount).toBe(0);

    const bobState = (conversation.body.data.participants as ConversationBody['participants']).find(
      (participant) => participant.userId === bob.id,
    );
    expect(bobState?.lastReadAt).not.toBeNull();

    const receipt = await prisma.messageReadReceipt.findUnique({
      where: {
        messageId_userId: { messageId: message.body.data.id, userId: bob.id },
      },
    });
    expect(receipt).not.toBeNull();
  });

  it('reports total unread messages for the header badge', async () => {
    const alice = await createUser('alice@example.com', 'alice_river', 'Alice');
    const bob = await createUser('bob@example.com', 'bob_river', 'Bob');
    await makeFriends(alice, bob);
    const conversationId = await createDirectConversation(alice, bob);

    await sendMessage(alice, conversationId, 'First.');
    await sendMessage(alice, conversationId, 'Second.');

    const bobUnread = await request(app).get(`${API}/conversations/unread-count`).set(bob.auth);
    expect(bobUnread.status).toBe(200);
    expect(bobUnread.body.data.count).toBe(2);

    const aliceUnread = await request(app).get(`${API}/conversations/unread-count`).set(alice.auth);
    expect(aliceUnread.body.data.count).toBe(0);

    const unauthenticated = await request(app).get(`${API}/conversations/unread-count`);
    expect(unauthenticated.status).toBe(401);
  });

  it('rejects invalid message payloads and unknown conversations', async () => {
    const alice = await createUser('alice@example.com', 'alice_river', 'Alice');
    const bob = await createUser('bob@example.com', 'bob_river', 'Bob');
    await makeFriends(alice, bob);
    const conversationId = await createDirectConversation(alice, bob);

    const empty = await request(app)
      .post(`${API}/conversations/${conversationId}/messages`)
      .set(alice.auth)
      .send({ content: '   ', clientMessageId: 'validation-12345678' });
    expect(empty.status).toBe(400);
    expect(empty.body.error.code).toBe('VALIDATION_ERROR');

    const missingClientId = await request(app)
      .post(`${API}/conversations/${conversationId}/messages`)
      .set(alice.auth)
      .send({ content: 'No idempotency key.' });
    expect(missingClientId.status).toBe(400);

    const unknown = await request(app)
      .get(`${API}/conversations/11111111-1111-4111-8111-111111111111`)
      .set(alice.auth);
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('CONVERSATION_NOT_FOUND');
  });
});

describe('messaging sockets', () => {
  it('rejects connections without a valid access token', async () => {
    const socket = connect();
    const error = await waitForEvent<Error>(socket, 'connect_error');

    expect(error.message).toBe('UNAUTHORIZED');
  });

  it('rejects a non-participant join without leaking the conversation', async () => {
    const alice = await createUser('alice@example.com', 'alice_river', 'Alice');
    const bob = await createUser('bob@example.com', 'bob_river', 'Bob');
    const outsider = await createUser('outsider@example.com', 'outsider_user', 'Outsider');
    await makeFriends(alice, bob);
    const conversationId = await createDirectConversation(alice, bob);

    const socket = connect(outsider.token);
    await waitForConnect(socket);

    const response = await emitWithAck<{ ok: boolean; code?: string }>(
      socket,
      'conversation:join',
      { conversationId },
    );

    expect(response.ok).toBe(false);
    expect(response.code).toBe('CONVERSATION_FORBIDDEN');
  });

  it('does not broadcast to a socket whose send was refused', async () => {
    const alice = await createUser('alice@example.com', 'alice_river', 'Alice');
    const bob = await createUser('bob@example.com', 'bob_river', 'Bob');
    const outsider = await createUser('outsider@example.com', 'outsider_user', 'Outsider');
    await makeFriends(alice, bob);
    const conversationId = await createDirectConversation(alice, bob);

    const aliceSocket = connect(alice.token);
    const outsiderSocket = connect(outsider.token);
    await Promise.all([waitForConnect(aliceSocket), waitForConnect(outsiderSocket)]);
    await joinConversation(aliceSocket, conversationId);

    const refused = await emitWithAck<{ ok: boolean; code?: string }>(
      outsiderSocket,
      'message:send',
      {
        conversationId,
        content: 'Let me in.',
        clientMessageId: 'outsider-send-12345678',
      },
    );
    expect(refused.ok).toBe(false);
    expect(refused.code).toBe('CONVERSATION_FORBIDDEN');

    const leaked = new Promise<boolean>((resolve) => {
      let received = false;
      outsiderSocket.once('message:created', () => {
        received = true;
      });
      setTimeout(() => resolve(received), 700);
    });

    await emitWithAck(aliceSocket, 'message:send', {
      conversationId,
      content: 'A legitimate message.',
      clientMessageId: 'owner-send-12345678',
    });

    await expect(leaked).resolves.toBe(false);
  });

  it('persists a socket message before broadcasting it and replays idempotently', async () => {
    const alice = await createUser('alice@example.com', 'alice_river', 'Alice');
    const bob = await createUser('bob@example.com', 'bob_river', 'Bob');
    await makeFriends(alice, bob);
    const conversationId = await createDirectConversation(alice, bob);

    const aliceSocket = connect(alice.token);
    const bobSocket = connect(bob.token);
    await Promise.all([waitForConnect(aliceSocket), waitForConnect(bobSocket)]);
    await Promise.all([
      joinConversation(aliceSocket, conversationId),
      joinConversation(bobSocket, conversationId),
    ]);

    const received = waitForEvent<MessageBody>(bobSocket, 'message:created');
    const payload = {
      conversationId,
      content: 'Socket-first message.',
      clientMessageId: 'socket-retry-12345678',
    };

    const ack = await emitWithAck<{ ok: boolean; message?: MessageBody }>(
      aliceSocket,
      'message:send',
      payload,
    );

    expect(ack.ok).toBe(true);
    const broadcast = await received;

    // The event must never arrive before the durable row exists.
    const stored = await prisma.message.findUnique({ where: { id: broadcast.id } });
    expect(stored).not.toBeNull();
    expect(broadcast.id).toBe(ack.message?.id);

    const replay = await emitWithAck<{ ok: boolean; message?: MessageBody }>(
      aliceSocket,
      'message:send',
      payload,
    );
    expect(replay.message?.id).toBe(broadcast.id);

    const rows = await prisma.message.findMany({ where: { conversationId } });
    expect(rows).toHaveLength(1);

    const validation = await emitWithAck<{ ok: boolean; code?: string }>(
      aliceSocket,
      'message:send',
      { conversationId, content: '   ', clientMessageId: 'socket-invalid-12345678' },
    );
    expect(validation.ok).toBe(false);
    expect(validation.code).toBe('VALIDATION_ERROR');
  });

  it('broadcasts typing and read events to conversation participants', async () => {
    const alice = await createUser('alice@example.com', 'alice_river', 'Alice');
    const bob = await createUser('bob@example.com', 'bob_river', 'Bob');
    await makeFriends(alice, bob);
    const conversationId = await createDirectConversation(alice, bob);
    const message = await sendMessage(alice, conversationId, 'Read receipt target.');

    const aliceSocket = connect(alice.token);
    const bobSocket = connect(bob.token);
    await Promise.all([waitForConnect(aliceSocket), waitForConnect(bobSocket)]);
    await Promise.all([
      joinConversation(aliceSocket, conversationId),
      joinConversation(bobSocket, conversationId),
    ]);

    const typing = waitForEvent<{
      conversationId: string;
      userId: string;
      isTyping: boolean;
    }>(bobSocket, 'typing:update');

    aliceSocket.emit('conversation:typing', { conversationId, isTyping: true });

    await expect(typing).resolves.toMatchObject({
      conversationId,
      userId: alice.id,
      isTyping: true,
    });

    const readBroadcast = waitForEvent<{
      conversationId: string;
      userId: string;
      lastReadAt: string;
    }>(aliceSocket, 'conversation:read');

    const readAck = await emitWithAck<{ ok: boolean }>(bobSocket, 'conversation:read', {
      conversationId,
      messageId: message.body.data.id,
    });
    expect(readAck.ok).toBe(true);

    await expect(readBroadcast).resolves.toMatchObject({
      conversationId,
      userId: bob.id,
    });

    const member = await prisma.conversationMember.findUnique({
      where: { conversationId_userId: { conversationId, userId: bob.id } },
    });
    expect(member?.lastReadAt).not.toBeNull();
  });
});
