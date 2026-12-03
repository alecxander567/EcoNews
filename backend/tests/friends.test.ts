import type { FriendRequestStatus } from '@prisma/client';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { prisma, resetDatabase } from './helpers/database';
import { API, app, signUp } from './helpers/http';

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

beforeEach(async () => {
  await resetDatabase();
});

describe('profiles', () => {
  it('GET /users/me requires authentication', async () => {
    const response = await request(app).get(`${API}/users/me`);
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('GET /users/:userId returns a public profile without secret fields', async () => {
    const owner = await createUser();

    const response = await request(app).get(`${API}/users/${owner.id}`).set(owner.auth);

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      id: owner.id,
      username: 'econews_reader',
      displayName: 'EcoNews Reader',
    });
    expect(response.body.data.email).toBeUndefined();
    expect(response.body.data.passwordHash).toBeUndefined();
  });

  it('GET /users/:userId returns 404 for unknown user', async () => {
    const user = await createUser();

    const response = await request(app)
      .get(`${API}/users/00000000-0000-0000-0000-000000000000`)
      .set(user.auth);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('PROFILE_NOT_FOUND');
  });

  it('GET /users/:userId returns 404 when viewer blocks the target', async () => {
    const viewer = await createUser('viewer@example.com', 'viewer_user', 'Viewer');
    const target = await createUser('target@example.com', 'target_user', 'Target');

    await prisma.userBlock.create({
      data: { blockerId: viewer.id, blockedId: target.id },
    });

    const response = await request(app).get(`${API}/users/${target.id}`).set(viewer.auth);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('PROFILE_NOT_FOUND');
  });

  it('PATCH /users/me/profile updates display name and bio', async () => {
    const user = await createUser();

    const response = await request(app)
      .patch(`${API}/users/me/profile`)
      .set(user.auth)
      .send({ displayName: 'Updated Name', bio: 'Environmental enthusiast' });

    expect(response.status).toBe(200);
    expect(response.body.data.displayName).toBe('Updated Name');
    expect(response.body.data.bio).toBe('Environmental enthusiast');

    const stored = await prisma.userProfile.findUnique({
      where: { userId: user.id },
    });
    expect(stored?.displayName).toBe('Updated Name');
    expect(stored?.bio).toBe('Environmental enthusiast');
  });

  it('PATCH /users/me/profile rejects empty body', async () => {
    const user = await createUser();

    const response = await request(app).patch(`${API}/users/me/profile`).set(user.auth).send({});

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('PATCH /users/me/profile requires authentication', async () => {
    const response = await request(app)
      .patch(`${API}/users/me/profile`)
      .send({ displayName: 'No Auth' });
    expect(response.status).toBe(401);
  });

  it('GET /users searches public profiles and hides the viewer', async () => {
    const viewer = await createUser('searcher@example.com', 'searcher_user', 'Searcher');
    const match = await createUser('watcher@example.com', 'birdwatcher', 'Bird Watcher');
    await createUser('gardener@example.com', 'gardener_user', 'Gardener');

    const response = await request(app)
      .get(`${API}/users`)
      .query({ search: 'watcher' })
      .set(viewer.auth);

    expect(response.status).toBe(200);
    expect(response.body.data.items).toHaveLength(1);
    expect(response.body.data.items[0]).toMatchObject({
      id: match.id,
      username: 'birdwatcher',
      displayName: 'Bird Watcher',
      relationship: 'NONE',
    });
    expect(response.body.data.items[0].email).toBeUndefined();
  });

  it('GET /users reports friendship and pending relationships', async () => {
    const viewer = await createUser('rel_viewer@example.com', 'rel_viewer', 'Rel Viewer');
    const friend = await createUser('rel_friend@example.com', 'rel_friend', 'Rel Friend');
    const pending = await createUser('rel_pending@example.com', 'rel_pending', 'Rel Pending');

    const [low, high] = viewer.id < friend.id ? [viewer.id, friend.id] : [friend.id, viewer.id];
    await prisma.userFriend.create({ data: { userIdLow: low, userIdHigh: high } });

    await request(app)
      .post(`${API}/friends/requests`)
      .set(viewer.auth)
      .send({ receiverId: pending.id });

    const response = await request(app)
      .get(`${API}/users`)
      .query({ search: 'rel' })
      .set(viewer.auth);

    expect(response.status).toBe(200);

    const relationships = new Map<string, string>(
      response.body.data.items.map((item: { id: string; relationship: string }) => [
        item.id,
        item.relationship,
      ]),
    );
    expect(relationships.get(friend.id)).toBe('FRIEND');
    expect(relationships.get(pending.id)).toBe('PENDING_SENT');
  });

  it('GET /users excludes blocked users and validates the search', async () => {
    const viewer = await createUser('block_viewer@example.com', 'block_viewer', 'Blocker');
    const blocked = await createUser('block_target@example.com', 'block_target', 'Blocked');

    await prisma.userBlock.create({
      data: { blockerId: viewer.id, blockedId: blocked.id },
    });

    const response = await request(app)
      .get(`${API}/users`)
      .query({ search: 'block' })
      .set(viewer.auth);

    expect(response.status).toBe(200);
    expect(response.body.data.items).toHaveLength(0);

    const anonymous = await request(app).get(`${API}/users`).query({ search: 'block' });
    expect(anonymous.status).toBe(401);

    const tooShort = await request(app).get(`${API}/users`).query({ search: 'b' }).set(viewer.auth);
    expect(tooShort.status).toBe(400);
    expect(tooShort.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('friend requests', () => {
  it('requires authentication to send a friend request', async () => {
    const response = await request(app)
      .post(`${API}/friends/requests`)
      .send({ receiverId: '00000000-0000-0000-0000-000000000000' });
    expect(response.status).toBe(401);
  });

  it('prevents sending a friend request to yourself', async () => {
    const user = await createUser();

    const response = await request(app)
      .post(`${API}/friends/requests`)
      .set(user.auth)
      .send({ receiverId: user.id });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FRIEND_REQUEST_SELF');
  });

  it('rejects friend request to unknown user', async () => {
    const user = await createUser();

    const response = await request(app)
      .post(`${API}/friends/requests`)
      .set(user.auth)
      .send({ receiverId: '00000000-0000-0000-0000-000000000000' });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('USER_NOT_FOUND');
  });

  it('creates a friend request and lists it as received and sent', async () => {
    const sender = await createUser('sender@example.com', 'sender_user', 'Sender');
    const receiver = await createUser('receiver@example.com', 'receiver_user', 'Receiver');

    const created = await request(app)
      .post(`${API}/friends/requests`)
      .set(sender.auth)
      .send({ receiverId: receiver.id });

    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      senderId: sender.id,
      receiverId: receiver.id,
      status: 'PENDING',
    });

    const received = await request(app).get(`${API}/friends/requests/received`).set(receiver.auth);

    expect(received.status).toBe(200);
    expect(received.body.data).toMatchObject({
      total: 1,
      items: [{ id: created.body.data.id, status: 'PENDING' }],
    });

    const sent = await request(app).get(`${API}/friends/requests/sent`).set(sender.auth);

    expect(sent.status).toBe(200);
    expect(sent.body.data).toMatchObject({
      total: 1,
      items: [{ id: created.body.data.id, status: 'PENDING' }],
    });
  });

  it('prevents duplicate pending requests in either direction', async () => {
    const alice = await createUser('alice@example.com', 'alice_user', 'Alice');
    const bob = await createUser('bob@example.com', 'bob_user', 'Bob');

    await request(app)
      .post(`${API}/friends/requests`)
      .set(alice.auth)
      .send({ receiverId: bob.id })
      .then((r) => expect(r.status).toBe(201));

    const sameDirection = await request(app)
      .post(`${API}/friends/requests`)
      .set(alice.auth)
      .send({ receiverId: bob.id });
    expect(sameDirection.status).toBe(409);
    expect(sameDirection.body.error.code).toBe('FRIEND_REQUEST_ALREADY_EXISTS');

    const reverseDirection = await request(app)
      .post(`${API}/friends/requests`)
      .set(bob.auth)
      .send({ receiverId: alice.id });
    expect(reverseDirection.status).toBe(409);
    expect(reverseDirection.body.error.code).toBe('FRIEND_REQUEST_ALREADY_EXISTS');

    expect(await prisma.friendRequest.count()).toBe(1);
  });

  it('allows a new request after the previous one is declined', async () => {
    const alice = await createUser('alice2@example.com', 'alice2_user', 'Alice2');
    const bob = await createUser('bob2@example.com', 'bob2_user', 'Bob2');

    const created = await request(app)
      .post(`${API}/friends/requests`)
      .set(alice.auth)
      .send({ receiverId: bob.id });
    expect(created.status).toBe(201);

    const declined = await request(app)
      .post(`${API}/friends/requests/${created.body.data.id}/decline`)
      .set(bob.auth);
    expect(declined.status).toBe(200);
    expect(declined.body.data.status).toBe('DECLINED');

    const again = await request(app)
      .post(`${API}/friends/requests`)
      .set(alice.auth)
      .send({ receiverId: bob.id });
    expect(again.status).toBe(201);
  });

  it('only the receiver can accept or decline', async () => {
    const sender = await createUser('sender2@example.com', 'sender2_user', 'Sender2');
    const receiver = await createUser('receiver2@example.com', 'receiver2_user', 'Receiver2');
    const other = await createUser('other2@example.com', 'other2_user', 'Other2');

    const created = await request(app)
      .post(`${API}/friends/requests`)
      .set(sender.auth)
      .send({ receiverId: receiver.id });

    const acceptBySender = await request(app)
      .post(`${API}/friends/requests/${created.body.data.id}/accept`)
      .set(sender.auth);
    expect(acceptBySender.status).toBe(403);

    const declineByOther = await request(app)
      .post(`${API}/friends/requests/${created.body.data.id}/decline`)
      .set(other.auth);
    expect(declineByOther.status).toBe(403);
  });

  it('accepting a request creates a friendship atomically', async () => {
    const alice = await createUser('alice3@example.com', 'alice3_user', 'Alice3');
    const bob = await createUser('bob3@example.com', 'bob3_user', 'Bob3');

    const created = await request(app)
      .post(`${API}/friends/requests`)
      .set(alice.auth)
      .send({ receiverId: bob.id });

    const accepted = await request(app)
      .post(`${API}/friends/requests/${created.body.data.id}/accept`)
      .set(bob.auth);
    expect(accepted.status).toBe(200);
    expect(accepted.body.data.status).toBe('ACCEPTED');

    const friendship = await prisma.userFriend.findFirst({
      where: {
        OR: [
          { userIdLow: alice.id, userIdHigh: bob.id },
          { userIdLow: bob.id, userIdHigh: alice.id },
        ],
      },
    });
    expect(friendship).not.toBeNull();

    const storedRequest = await prisma.friendRequest.findUnique({
      where: { id: created.body.data.id },
    });
    expect(storedRequest?.status).toBe('ACCEPTED');
    expect(storedRequest?.respondedAt).not.toBeNull();
  });

  it('serializes concurrent accepts so only one friendship exists', async () => {
    const alice = await createUser('concurrent_alice@example.com', 'concurrent_alice', 'Alice');
    const bob = await createUser('concurrent_bob@example.com', 'concurrent_bob', 'Bob');

    const created = await request(app)
      .post(`${API}/friends/requests`)
      .set(alice.auth)
      .send({ receiverId: bob.id });
    const requestId = created.body.data.id;

    const [first, second] = await Promise.all([
      request(app).post(`${API}/friends/requests/${requestId}/accept`).set(bob.auth),
      request(app).post(`${API}/friends/requests/${requestId}/accept`).set(bob.auth),
    ]);

    expect([first.status, second.status].sort()).toEqual([200, 404]);

    const friendshipCount = await prisma.userFriend.count({
      where: {
        OR: [
          { userIdLow: alice.id, userIdHigh: bob.id },
          { userIdLow: bob.id, userIdHigh: alice.id },
        ],
      },
    });
    expect(friendshipCount).toBe(1);
  });

  it('declining a request marks it DECLINED', async () => {
    const alice = await createUser('alice4@example.com', 'alice4_user', 'Alice4');
    const bob = await createUser('bob4@example.com', 'bob4_user', 'Bob4');

    const created = await request(app)
      .post(`${API}/friends/requests`)
      .set(alice.auth)
      .send({ receiverId: bob.id });

    const declined = await request(app)
      .post(`${API}/friends/requests/${created.body.data.id}/decline`)
      .set(bob.auth);
    expect(declined.status).toBe(200);
    expect(declined.body.data.status).toBe('DECLINED');
    expect(declined.body.data.respondedAt).not.toBeNull();

    expect(await prisma.userFriend.count()).toBe(0);
  });

  it('only the sender can cancel a pending request', async () => {
    const sender = await createUser('sender3@example.com', 'sender3_user', 'Sender3');
    const receiver = await createUser('receiver3@example.com', 'receiver3_user', 'Receiver3');

    const created = await request(app)
      .post(`${API}/friends/requests`)
      .set(sender.auth)
      .send({ receiverId: receiver.id });

    const cancelByReceiver = await request(app)
      .delete(`${API}/friends/requests/${created.body.data.id}/cancel`)
      .set(receiver.auth);
    expect(cancelByReceiver.status).toBe(403);

    const cancelBySender = await request(app)
      .delete(`${API}/friends/requests/${created.body.data.id}/cancel`)
      .set(sender.auth);
    expect(cancelBySender.status).toBe(204);

    const remaining = await prisma.friendRequest.findUnique({
      where: { id: created.body.data.id },
    });
    expect(remaining).toBeNull();
  });

  it('canceling or declining removes the pending state so another request can be sent', async () => {
    const alice = await createUser('alice5@example.com', 'alice5_user', 'Alice5');
    const bob = await createUser('bob5@example.com', 'bob5_user', 'Bob5');

    const created = await request(app)
      .post(`${API}/friends/requests`)
      .set(alice.auth)
      .send({ receiverId: bob.id });

    await request(app)
      .delete(`${API}/friends/requests/${created.body.data.id}/cancel`)
      .set(alice.auth);

    const again = await request(app)
      .post(`${API}/friends/requests`)
      .set(alice.auth)
      .send({ receiverId: bob.id });
    expect(again.status).toBe(201);
  });

  it('rejects friend requests between blocked users', async () => {
    const blocker = await createUser('blocker@example.com', 'blocker_user', 'Blocker');
    const blocked = await createUser('blocked@example.com', 'blocked_user', 'Blocked');

    await prisma.userBlock.create({
      data: { blockerId: blocker.id, blockedId: blocked.id },
    });

    const response = await request(app)
      .post(`${API}/friends/requests`)
      .set(blocker.auth)
      .send({ receiverId: blocked.id });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FRIEND_REQUEST_BLOCKED');
    expect(await prisma.friendRequest.count()).toBe(0);
  });
});

describe('friendships', () => {
  it('lists friends after accepting a request', async () => {
    const alice = await createUser('alice6@example.com', 'alice6_user', 'Alice6');
    const bob = await createUser('bob6@example.com', 'bob6_user', 'Bob6');

    const created = await request(app)
      .post(`${API}/friends/requests`)
      .set(alice.auth)
      .send({ receiverId: bob.id });

    await request(app).post(`${API}/friends/requests/${created.body.data.id}/accept`).set(bob.auth);

    const list = await request(app).get(`${API}/friends`).set(alice.auth);
    expect(list.status).toBe(200);
    expect(list.body.data).toMatchObject({
      total: 1,
      items: [{ userId: bob.id }],
    });

    const bobList = await request(app).get(`${API}/friends`).set(bob.auth);
    expect(bobList.body.data).toMatchObject({
      total: 1,
      items: [{ userId: alice.id }],
    });
  });

  it('removes a friendship', async () => {
    const alice = await createUser('alice7@example.com', 'alice7_user', 'Alice7');
    const bob = await createUser('bob7@example.com', 'bob7_user', 'Bob7');

    const created = await request(app)
      .post(`${API}/friends/requests`)
      .set(alice.auth)
      .send({ receiverId: bob.id });

    await request(app).post(`${API}/friends/requests/${created.body.data.id}/accept`).set(bob.auth);

    const removed = await request(app).delete(`${API}/friends/${bob.id}`).set(alice.auth);
    expect(removed.status).toBe(200);
    expect(removed.body.data).toEqual({ removed: true });

    const areFriends = await request(app).get(`${API}/friends/${bob.id}/status`).set(alice.auth);
    expect(areFriends.body.data).toMatchObject({ areFriends: false });

    const empty = await request(app).get(`${API}/friends`).set(alice.auth);
    expect(empty.body.data).toMatchObject({ total: 0, items: [] });
  });

  it('cannot remove a non-existent friendship', async () => {
    const alice = await createUser('alice8@example.com', 'alice8_user', 'Alice8');
    const bob = await createUser('bob8@example.com', 'bob8_user', 'Bob8');

    const response = await request(app).delete(`${API}/friends/${bob.id}`).set(alice.auth);
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FRIENDS');
  });

  it('checks friendship status correctly', async () => {
    const alice = await createUser('alice9@example.com', 'alice9_user', 'Alice9');
    const bob = await createUser('bob9@example.com', 'bob9_user', 'Bob9');

    let status = await request(app).get(`${API}/friends/${bob.id}/status`).set(alice.auth);
    expect(status.body.data).toMatchObject({
      areFriends: false,
      pendingRequest: null,
    });

    const created = await request(app)
      .post(`${API}/friends/requests`)
      .set(alice.auth)
      .send({ receiverId: bob.id });

    status = await request(app).get(`${API}/friends/${bob.id}/status`).set(alice.auth);
    expect(status.body.data).toMatchObject({
      areFriends: false,
      pendingRequest: { id: created.body.data.id, status: 'PENDING' },
    });

    await request(app).post(`${API}/friends/requests/${created.body.data.id}/accept`).set(bob.auth);

    status = await request(app).get(`${API}/friends/${bob.id}/status`).set(alice.auth);
    expect(status.body.data).toMatchObject({
      areFriends: true,
      pendingRequest: null,
    });
  });
});
