import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { prisma, resetDatabase } from './helpers/database';
import { API, app, signUp } from './helpers/http';

interface TestUser {
  id: string;
  auth: { Authorization: string };
}

interface CommunityBody {
  id: string;
  slug: string;
  viewer: { role: string | null; status: string | null };
  memberCount: number;
}

async function createUser(
  email = 'reader@example.com',
  username = 'econews_reader',
  displayName = 'EcoNews Reader',
): Promise<TestUser> {
  const response = await signUp({ email, username, displayName });
  expect(response.status).toBe(201);

  return {
    id: response.body.data.user.id,
    auth: { Authorization: `Bearer ${response.body.data.tokens.accessToken}` },
  };
}

async function createCommunity(
  user: TestUser,
  overrides: Record<string, unknown> = {},
): Promise<CommunityBody> {
  const response = await request(app)
    .post(`${API}/communities`)
    .set(user.auth)
    .send({ name: 'River Guardians', ...overrides });

  expect(response.status).toBe(201);
  return response.body.data as CommunityBody;
}

async function addMember(communityId: string, user: TestUser): Promise<void> {
  await prisma.communityMember.upsert({
    where: { communityId_userId: { communityId, userId: user.id } },
    create: {
      communityId,
      userId: user.id,
      role: 'MEMBER',
    },
    update: { role: 'MEMBER', status: 'ACTIVE' },
  });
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

async function createPost(
  communityId: string,
  user: TestUser,
  content = 'A community post about clean rivers.',
): Promise<{ id: string; status: string }> {
  const response = await request(app)
    .post(`${API}/communities/${communityId}/posts`)
    .set(user.auth)
    .send({ content });

  expect(response.status).toBe(201);
  return response.body.data as { id: string; status: string };
}

beforeEach(async () => {
  await resetDatabase();
});

describe('communities', () => {
  it('GET /communities requires authentication', async () => {
    const response = await request(app).get(`${API}/communities`);
    expect(response.status).toBe(401);
  });

  it('POST /communities inserts the creator as OWNER in the same transaction', async () => {
    const owner = await createUser();

    const community = await createCommunity(owner);

    expect(community.viewer).toEqual({ role: 'OWNER', status: 'ACTIVE' });
    expect(community.memberCount).toBe(1);

    const membership = await prisma.communityMember.findUnique({
      where: { communityId_userId: { communityId: community.id, userId: owner.id } },
    });
    expect(membership?.role).toBe('OWNER');
    expect(membership?.status).toBe('ACTIVE');
  });

  it('POST /communities rejects a duplicate slug', async () => {
    const owner = await createUser();

    await createCommunity(owner, { slug: 'river-guardians' });

    const response = await request(app)
      .post(`${API}/communities`)
      .set(owner.auth)
      .send({ name: 'Another Community', slug: 'river-guardians' });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('COMMUNITY_SLUG_TAKEN');
  });

  it('POST /communities generates a unique slug when the name is reused', async () => {
    const owner = await createUser();

    const first = await createCommunity(owner);
    const second = await createCommunity(owner, { name: 'River Guardians' });

    expect(first.slug).toBe('river-guardians');
    expect(second.slug).toBe('river-guardians-2');
  });

  it('GET /communities searches by name and reports viewer membership', async () => {
    const owner = await createUser();
    const member = await createUser('member@example.com', 'river_member', 'River Member');
    const community = await createCommunity(owner, { name: 'Clean Rivers' });
    await addMember(community.id, member);

    const response = await request(app)
      .get(`${API}/communities`)
      .query({ search: 'clean' })
      .set(member.auth);

    expect(response.status).toBe(200);
    expect(response.body.data.items).toHaveLength(1);
    expect(response.body.data.items[0]).toMatchObject({
      id: community.id,
      viewer: { role: 'MEMBER', status: 'ACTIVE' },
    });
  });

  it('joins the owner friends immediately and rejects a duplicate join', async () => {
    const owner = await createUser();
    const member = await createUser('member@example.com', 'river_member', 'River Member');
    const community = await createCommunity(owner);
    await makeFriends(owner, member);

    const joined = await request(app)
      .post(`${API}/communities/${community.id}/join`)
      .set(member.auth);

    expect(joined.status).toBe(200);
    expect(joined.body.data.viewer).toEqual({ role: 'MEMBER', status: 'ACTIVE' });
    expect(joined.body.data.memberCount).toBe(2);

    const duplicate = await request(app)
      .post(`${API}/communities/${community.id}/join`)
      .set(member.auth);

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('ALREADY_MEMBER');
  });

  it('holds a non-friend join until the owner approves it', async () => {
    const owner = await createUser();
    const member = await createUser('member@example.com', 'river_member', 'River Member');
    const admin = await createUser('admin@example.com', 'river_admin', 'River Admin');
    const community = await createCommunity(owner);
    await addMember(community.id, admin);
    await prisma.communityMember.update({
      where: { communityId_userId: { communityId: community.id, userId: admin.id } },
      data: { role: 'ADMIN' },
    });

    const joined = await request(app)
      .post(`${API}/communities/${community.id}/join`)
      .set(member.auth);

    expect(joined.status).toBe(200);
    expect(joined.body.data.viewer).toEqual({ role: 'MEMBER', status: 'PENDING' });
    expect(joined.body.data.memberCount).toBe(2);

    const pendingAgain = await request(app)
      .post(`${API}/communities/${community.id}/join`)
      .set(member.auth);
    expect(pendingAgain.status).toBe(200);
    expect(pendingAgain.body.data.viewer).toEqual({ role: 'MEMBER', status: 'PENDING' });

    const write = await request(app)
      .post(`${API}/communities/${community.id}/posts`)
      .set(member.auth)
      .send({ content: 'Let me in.' });
    expect(write.status).toBe(403);
    expect(write.body.error.code).toBe('COMMUNITY_NOT_MEMBER');

    const adminReview = await request(app)
      .get(`${API}/communities/${community.id}/join-requests`)
      .set(admin.auth);
    expect(adminReview.status).toBe(403);
    expect(adminReview.body.error.code).toBe('OWNER_ONLY');

    const ownerReview = await request(app)
      .get(`${API}/communities/${community.id}/join-requests`)
      .set(owner.auth);
    expect(ownerReview.status).toBe(200);
    expect(ownerReview.body.data.items).toHaveLength(1);
    expect(ownerReview.body.data.items[0].userId).toBe(member.id);
    expect(ownerReview.body.data.items[0].status).toBe('PENDING');

    const adminApprove = await request(app)
      .post(`${API}/communities/${community.id}/join-requests/${member.id}/approve`)
      .set(admin.auth);
    expect(adminApprove.status).toBe(403);
    expect(adminApprove.body.error.code).toBe('OWNER_ONLY');

    const approved = await request(app)
      .post(`${API}/communities/${community.id}/join-requests/${member.id}/approve`)
      .set(owner.auth);
    expect(approved.status).toBe(200);
    expect(approved.body.data.status).toBe('ACTIVE');

    const post = await request(app)
      .post(`${API}/communities/${community.id}/posts`)
      .set(member.auth)
      .send({ content: 'Thanks for the approval.' });
    expect(post.status).toBe(201);
    expect(post.body.data.status).toBe('PUBLISHED');

    const duplicate = await request(app)
      .post(`${API}/communities/${community.id}/join`)
      .set(member.auth);
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('ALREADY_MEMBER');
  });

  it('lets the owner reject a join request so the member can ask again', async () => {
    const owner = await createUser();
    const member = await createUser('member@example.com', 'river_member', 'River Member');
    const community = await createCommunity(owner);

    const joined = await request(app)
      .post(`${API}/communities/${community.id}/join`)
      .set(member.auth);
    expect(joined.status).toBe(200);
    expect(joined.body.data.viewer).toEqual({ role: 'MEMBER', status: 'PENDING' });

    const unknown = await request(app)
      .post(`${API}/communities/${community.id}/join-requests/${owner.id}/reject`)
      .set(owner.auth);
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('JOIN_REQUEST_NOT_FOUND');

    const rejected = await request(app)
      .post(`${API}/communities/${community.id}/join-requests/${member.id}/reject`)
      .set(owner.auth);
    expect(rejected.status).toBe(204);

    const membership = await prisma.communityMember.findUnique({
      where: {
        communityId_userId: { communityId: community.id, userId: member.id },
      },
    });
    expect(membership).toBeNull();

    const again = await request(app)
      .post(`${API}/communities/${community.id}/join`)
      .set(member.auth);
    expect(again.status).toBe(200);
    expect(again.body.data.viewer).toEqual({ role: 'MEMBER', status: 'PENDING' });

    const review = await request(app)
      .get(`${API}/communities/${community.id}/join-requests`)
      .set(owner.auth);
    expect(review.body.data.items).toHaveLength(1);
  });

  it('rejects posts and votes from non-members', async () => {
    const owner = await createUser();
    const outsider = await createUser('outsider@example.com', 'outsider_user', 'Outsider');
    const community = await createCommunity(owner);
    const post = await createPost(community.id, owner);

    const write = await request(app)
      .post(`${API}/communities/${community.id}/posts`)
      .set(outsider.auth)
      .send({ content: 'Let me in.' });
    expect(write.status).toBe(403);
    expect(write.body.error.code).toBe('COMMUNITY_NOT_MEMBER');

    const vote = await request(app)
      .post(`${API}/communities/${community.id}/posts/${post.id}/vote`)
      .set(outsider.auth)
      .send({ vote: 'UPVOTE' });
    expect(vote.status).toBe(403);
    expect(vote.body.error.code).toBe('COMMUNITY_NOT_MEMBER');
  });

  it('publishes posts immediately when approval is not required', async () => {
    const owner = await createUser();
    const member = await createUser('member@example.com', 'river_member', 'River Member');
    const community = await createCommunity(owner);
    await addMember(community.id, member);

    const post = await createPost(community.id, member);

    expect(post.status).toBe('PUBLISHED');

    const feed = await request(app).get(`${API}/communities/${community.id}/posts`).set(owner.auth);

    expect(feed.status).toBe(200);
    expect(feed.body.data.items).toHaveLength(1);
    expect(feed.body.data.items[0].author.userId).toBe(member.id);
  });

  it('holds posts pending until a moderator approves them', async () => {
    const owner = await createUser();
    const member = await createUser('member@example.com', 'river_member', 'River Member');
    const community = await createCommunity(owner, {
      name: 'Reviewed Community',
      requiresPostApproval: true,
    });
    await addMember(community.id, member);

    const post = await createPost(community.id, member, 'Needs review.');
    expect(post.status).toBe('PENDING');

    const hidden = await request(app)
      .get(`${API}/communities/${community.id}/posts/${post.id}`)
      .set(owner.auth);
    expect(hidden.status).toBe(200);

    const outsiderView = await request(app)
      .get(`${API}/communities/${community.id}/posts/${post.id}`)
      .set(member.auth);
    expect(outsiderView.status).toBe(200);

    const other = await createUser('other@example.com', 'other_member', 'Other Member');
    await addMember(community.id, other);

    const hiddenFromMember = await request(app)
      .get(`${API}/communities/${community.id}/posts/${post.id}`)
      .set(other.auth);
    expect(hiddenFromMember.status).toBe(404);

    const pending = await request(app)
      .get(`${API}/communities/${community.id}/posts/pending`)
      .set(owner.auth);
    expect(pending.status).toBe(200);
    expect(pending.body.data.items).toHaveLength(1);

    const approved = await request(app)
      .post(`${API}/communities/${community.id}/posts/${post.id}/approve`)
      .set(owner.auth);
    expect(approved.status).toBe(200);
    expect(approved.body.data.status).toBe('PUBLISHED');

    const nowVisible = await request(app)
      .get(`${API}/communities/${community.id}/posts/${post.id}`)
      .set(other.auth);
    expect(nowVisible.status).toBe(200);

    const log = await prisma.communityModerationLog.findFirst({
      where: { communityId: community.id, postId: post.id },
    });
    expect(log?.action).toBe('COMMUNITY_POST_APPROVED');
    expect(log?.moderatorId).toBe(owner.id);
  });

  it('rejects approval from non-moderators and when approval is not required', async () => {
    const owner = await createUser();
    const member = await createUser('member@example.com', 'river_member', 'River Member');
    const reviewed = await createCommunity(owner, {
      name: 'Reviewed Community',
      requiresPostApproval: true,
    });
    const open = await createCommunity(owner, { name: 'Open Community' });
    await addMember(reviewed.id, member);
    await addMember(open.id, member);

    const pendingPost = await createPost(reviewed.id, member);
    const refusal = await request(app)
      .post(`${API}/communities/${reviewed.id}/posts/${pendingPost.id}/approve`)
      .set(member.auth);

    expect(refusal.status).toBe(403);
    expect(refusal.body.error.code).toBe('MODERATION_FORBIDDEN');

    const openPost = await createPost(open.id, member);
    const notRequired = await request(app)
      .post(`${API}/communities/${open.id}/posts/${openPost.id}/approve`)
      .set(owner.auth);

    expect(notRequired.status).toBe(409);
    expect(notRequired.body.error.code).toBe('APPROVAL_NOT_REQUIRED');
  });

  it('stores an optional source link and rejects an invalid one', async () => {
    const owner = await createUser();
    const member = await createUser('member@example.com', 'river_member', 'River Member');
    const community = await createCommunity(owner);
    await addMember(community.id, member);

    const withSource = await request(app)
      .post(`${API}/communities/${community.id}/posts`)
      .set(member.auth)
      .send({
        content: 'A report worth reading.',
        sourceUrl: 'https://example.com/clean-rivers?utm_source=newsletter',
        imageUrl: 'https://example.com/clean-rivers.jpg',
      });

    expect(withSource.status).toBe(201);
    expect(withSource.body.data.sourceUrl).toBe('https://example.com/clean-rivers');
    expect(withSource.body.data.imageUrl).toBe('https://example.com/clean-rivers.jpg');

    const listed = await request(app)
      .get(`${API}/communities/${community.id}/posts`)
      .set(member.auth);
    expect(listed.status).toBe(200);
    expect(listed.body.data.items[0].imageUrl).toBe('https://example.com/clean-rivers.jpg');

    const detail = await request(app)
      .get(`${API}/communities/${community.id}/posts/${withSource.body.data.id}`)
      .set(member.auth);
    expect(detail.status).toBe(200);
    expect(detail.body.data.imageUrl).toBe('https://example.com/clean-rivers.jpg');

    const invalid = await request(app)
      .post(`${API}/communities/${community.id}/posts`)
      .set(member.auth)
      .send({ content: 'No link.', sourceUrl: 'ftp://example.com/report' });

    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');

    const invalidImage = await request(app)
      .post(`${API}/communities/${community.id}/posts`)
      .set(member.auth)
      .send({ content: 'Bad image.', imageUrl: 'ftp://example.com/cover.jpg' });

    expect(invalidImage.status).toBe(400);
    expect(invalidImage.body.error.code).toBe('VALIDATION_ERROR');

    const unsafeSource = await request(app)
      .post(`${API}/communities/${community.id}/posts`)
      .set(member.auth)
      .send({ content: 'Localhost link.', sourceUrl: 'http://127.0.0.1/internal' });

    expect(unsafeSource.status).toBe(400);
    expect(unsafeSource.body.error.code).toBe('UNSAFE_SOURCE_URL');

    const unsafeImage = await request(app)
      .post(`${API}/communities/${community.id}/posts`)
      .set(member.auth)
      .send({ content: 'Localhost image.', imageUrl: 'http://localhost/cover.jpg' });

    expect(unsafeImage.status).toBe(400);
    expect(unsafeImage.body.error.code).toBe('UNSAFE_IMAGE_URL');
  });

  it('publishes moderator posts immediately and blocks self-approval', async () => {
    const owner = await createUser();
    const member = await createUser('member@example.com', 'river_member', 'River Member');
    const community = await createCommunity(owner, {
      name: 'Reviewed Community',
      requiresPostApproval: true,
    });
    await addMember(community.id, member);

    const ownerPost = await createPost(community.id, owner, 'An owner update.');
    expect(ownerPost.status).toBe('PUBLISHED');

    const memberPost = await createPost(community.id, member, 'A member update.');
    expect(memberPost.status).toBe('PENDING');

    await prisma.communityPost.update({
      where: { id: memberPost.id },
      data: { authorId: owner.id },
    });

    const selfApproval = await request(app)
      .post(`${API}/communities/${community.id}/posts/${memberPost.id}/approve`)
      .set(owner.auth);

    expect(selfApproval.status).toBe(403);
    expect(selfApproval.body.error.code).toBe('SELF_MODERATION');

    const selfRejection = await request(app)
      .post(`${API}/communities/${community.id}/posts/${memberPost.id}/reject`)
      .set(owner.auth)
      .send({ reason: 'Changed my mind.' });

    expect(selfRejection.status).toBe(403);
    expect(selfRejection.body.error.code).toBe('SELF_MODERATION');
  });

  it('rejects a pending post with a reason and logs it', async () => {
    const owner = await createUser();
    const member = await createUser('member@example.com', 'river_member', 'River Member');
    const community = await createCommunity(owner, {
      name: 'Reviewed Community',
      requiresPostApproval: true,
    });
    await addMember(community.id, member);
    const post = await createPost(community.id, member, 'Removed waste photo.');

    const response = await request(app)
      .post(`${API}/communities/${community.id}/posts/${post.id}/reject`)
      .set(owner.auth)
      .send({ reason: 'Missing context.' });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      status: 'REJECTED',
      rejectionReason: 'Missing context.',
    });

    const log = await prisma.communityModerationLog.findFirst({
      where: { postId: post.id, action: 'COMMUNITY_POST_REJECTED' },
    });
    expect(log?.reason).toBe('Missing context.');
  });

  it('only the author can edit a post', async () => {
    const owner = await createUser();
    const member = await createUser('member@example.com', 'river_member', 'River Member');
    const community = await createCommunity(owner);
    await addMember(community.id, member);
    const post = await createPost(community.id, member);

    const edited = await request(app)
      .patch(`${API}/communities/${community.id}/posts/${post.id}`)
      .set(member.auth)
      .send({ content: 'Updated content.' });
    expect(edited.status).toBe(200);
    expect(edited.body.data.content).toBe('Updated content.');

    const refused = await request(app)
      .patch(`${API}/communities/${community.id}/posts/${post.id}`)
      .set(owner.auth)
      .send({ content: 'Hijacked.' });
    expect(refused.status).toBe(403);
    expect(refused.body.error.code).toBe('POST_FORBIDDEN');
  });

  it('lets the owner promote a member and only the owner changes admins', async () => {
    const owner = await createUser();
    const member = await createUser('member@example.com', 'river_member', 'River Member');
    const other = await createUser('other@example.com', 'other_member', 'Other Member');
    const community = await createCommunity(owner);
    await addMember(community.id, member);
    await addMember(community.id, other);

    const promoted = await request(app)
      .patch(`${API}/communities/${community.id}/members/${member.id}/role`)
      .set(owner.auth)
      .send({ role: 'MODERATOR' });
    expect(promoted.status).toBe(200);
    expect(promoted.body.data.role).toBe('MODERATOR');

    const moderatorAttempt = await request(app)
      .patch(`${API}/communities/${community.id}/members/${other.id}/role`)
      .set(member.auth)
      .send({ role: 'MODERATOR' });
    expect(moderatorAttempt.status).toBe(403);
    expect(moderatorAttempt.body.error.code).toBe('MODERATION_FORBIDDEN');

    await request(app)
      .patch(`${API}/communities/${community.id}/members/${member.id}/role`)
      .set(owner.auth)
      .send({ role: 'ADMIN' })
      .expect(200);

    const adminPromotion = await request(app)
      .patch(`${API}/communities/${community.id}/members/${other.id}/role`)
      .set(member.auth)
      .send({ role: 'ADMIN' });
    expect(adminPromotion.status).toBe(200);

    const adminChangingAdmin = await request(app)
      .patch(`${API}/communities/${community.id}/members/${other.id}/role`)
      .set(member.auth)
      .send({ role: 'MEMBER' });
    expect(adminChangingAdmin.status).toBe(403);

    const ownerChange = await request(app)
      .patch(`${API}/communities/${community.id}/members/${owner.id}/role`)
      .set(member.auth)
      .send({ role: 'MEMBER' });
    expect(ownerChange.status).toBe(403);
  });

  it('bans a member and then rejects their community writes', async () => {
    const owner = await createUser();
    const member = await createUser('member@example.com', 'river_member', 'River Member');
    const community = await createCommunity(owner);
    await addMember(community.id, member);
    const post = await createPost(community.id, owner);

    const banned = await request(app)
      .patch(`${API}/communities/${community.id}/members/${member.id}/status`)
      .set(owner.auth)
      .send({ status: 'BANNED' });
    expect(banned.status).toBe(200);
    expect(banned.body.data.status).toBe('BANNED');

    const postAttempt = await request(app)
      .post(`${API}/communities/${community.id}/posts`)
      .set(member.auth)
      .send({ content: 'Still here.' });
    expect(postAttempt.status).toBe(403);
    expect(postAttempt.body.error.code).toBe('MEMBERSHIP_BANNED');

    const voteAttempt = await request(app)
      .post(`${API}/communities/${community.id}/posts/${post.id}/vote`)
      .set(member.auth)
      .send({ vote: 'UPVOTE' });
    expect(voteAttempt.status).toBe(403);
    expect(voteAttempt.body.error.code).toBe('MEMBERSHIP_BANNED');

    const joinAttempt = await request(app)
      .post(`${API}/communities/${community.id}/join`)
      .set(member.auth);
    expect(joinAttempt.status).toBe(403);
    expect(joinAttempt.body.error.code).toBe('MEMBERSHIP_BANNED');

    const log = await prisma.communityModerationLog.findFirst({
      where: { communityId: community.id, action: 'MEMBER_BANNED' },
    });
    expect(log?.moderatorId).toBe(owner.id);
  });

  it('allows one vote per member and replaces an existing vote', async () => {
    const owner = await createUser();
    const member = await createUser('member@example.com', 'river_member', 'River Member');
    const community = await createCommunity(owner);
    await addMember(community.id, member);
    const post = await createPost(community.id, owner);

    const upvote = await request(app)
      .post(`${API}/communities/${community.id}/posts/${post.id}/vote`)
      .set(member.auth)
      .send({ vote: 'UPVOTE' });
    expect(upvote.status).toBe(200);
    expect(upvote.body.data).toMatchObject({ upvotes: 1, downvotes: 0, score: 1 });

    const downvote = await request(app)
      .post(`${API}/communities/${community.id}/posts/${post.id}/vote`)
      .set(member.auth)
      .send({ vote: 'DOWNVOTE' });
    expect(downvote.body.data).toMatchObject({ upvotes: 0, downvotes: 1, score: -1 });

    const stored = await prisma.communityPostVote.findMany({
      where: { postId: post.id, userId: member.id },
    });
    expect(stored).toHaveLength(1);

    const cleared = await request(app)
      .delete(`${API}/communities/${community.id}/posts/${post.id}/vote`)
      .set(member.auth);
    expect(cleared.status).toBe(200);
    expect(cleared.body.data).toMatchObject({ upvotes: 0, downvotes: 0, score: 0 });
  });

  it('lists comments, requires membership, and rejects parents from another post', async () => {
    const owner = await createUser();
    const member = await createUser('member@example.com', 'river_member', 'River Member');
    const outsider = await createUser('outsider@example.com', 'outsider_user', 'Outsider');
    const community = await createCommunity(owner);
    await addMember(community.id, member);
    const post = await createPost(community.id, owner);
    const otherPost = await createPost(community.id, owner, 'Second post.');

    const created = await request(app)
      .post(`${API}/communities/${community.id}/posts/${post.id}/comments`)
      .set(member.auth)
      .send({ content: 'Great work!' });
    expect(created.status).toBe(201);
    expect(created.body.data.author.userId).toBe(member.id);

    const reply = await request(app)
      .post(`${API}/communities/${community.id}/posts/${post.id}/comments`)
      .set(owner.auth)
      .send({ content: 'Thanks for reading.', parentCommentId: created.body.data.id });
    expect(reply.status).toBe(201);
    expect(reply.body.data.parentAuthor).toMatchObject({
      userId: member.id,
      username: 'river_member',
    });

    const listed = await request(app)
      .get(`${API}/communities/${community.id}/posts/${post.id}/comments`)
      .set(owner.auth);
    expect(listed.status).toBe(200);
    expect(listed.body.data.items).toHaveLength(2);
    expect(listed.body.data.items[1].parentAuthor.username).toBe('river_member');

    const refused = await request(app)
      .post(`${API}/communities/${community.id}/posts/${post.id}/comments`)
      .set(outsider.auth)
      .send({ content: 'Drive-by comment.' });
    expect(refused.status).toBe(403);
    expect(refused.body.error.code).toBe('COMMUNITY_NOT_MEMBER');

    const wrongParent = await request(app)
      .post(`${API}/communities/${community.id}/posts/${otherPost.id}/comments`)
      .set(member.auth)
      .send({ content: 'Reply.', parentCommentId: created.body.data.id });
    expect(wrongParent.status).toBe(400);
    expect(wrongParent.body.error.code).toBe('INVALID_PARENT_COMMENT');
  });

  it('only allows comment owners to delete their comments', async () => {
    const owner = await createUser();
    const member = await createUser('member@example.com', 'river_member', 'River Member');
    const community = await createCommunity(owner);
    await addMember(community.id, member);
    const post = await createPost(community.id, owner);

    const comment = await request(app)
      .post(`${API}/communities/${community.id}/posts/${post.id}/comments`)
      .set(member.auth)
      .send({ content: 'I will delete this.' });

    const refused = await request(app)
      .delete(
        `${API}/communities/${community.id}/posts/${post.id}/comments/${comment.body.data.id}`,
      )
      .set(owner.auth);
    expect(refused.status).toBe(403);

    const deleted = await request(app)
      .delete(
        `${API}/communities/${community.id}/posts/${post.id}/comments/${comment.body.data.id}`,
      )
      .set(member.auth);
    expect(deleted.status).toBe(204);

    const listed = await request(app)
      .get(`${API}/communities/${community.id}/posts/${post.id}/comments`)
      .set(member.auth);
    expect(listed.body.data.items).toHaveLength(0);
  });

  it('only allows comment owners to edit their comments', async () => {
    const owner = await createUser();
    const member = await createUser('member@example.com', 'river_member', 'River Member');
    const community = await createCommunity(owner);
    await addMember(community.id, member);
    const post = await createPost(community.id, owner);

    const comment = await request(app)
      .post(`${API}/communities/${community.id}/posts/${post.id}/comments`)
      .set(member.auth)
      .send({ content: 'Original wording.' });
    expect(comment.status).toBe(201);
    const commentId = comment.body.data.id as string;

    const refused = await request(app)
      .patch(`${API}/communities/${community.id}/posts/${post.id}/comments/${commentId}`)
      .set(owner.auth)
      .send({ content: 'Moderator rewrite.' });
    expect(refused.status).toBe(403);
    expect(refused.body.error.code).toBe('COMMENT_FORBIDDEN');

    const updated = await request(app)
      .patch(`${API}/communities/${community.id}/posts/${post.id}/comments/${commentId}`)
      .set(member.auth)
      .send({ content: 'Edited wording.' });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({
      id: commentId,
      content: 'Edited wording.',
      author: { userId: member.id },
    });

    const listed = await request(app)
      .get(`${API}/communities/${community.id}/posts/${post.id}/comments`)
      .set(member.auth);
    expect(listed.body.data.items[0].content).toBe('Edited wording.');

    const empty = await request(app)
      .patch(`${API}/communities/${community.id}/posts/${post.id}/comments/${commentId}`)
      .set(member.auth)
      .send({ content: '   ' });
    expect(empty.status).toBe(400);
  });

  it('removes a post for its author and for moderators', async () => {
    const owner = await createUser();
    const member = await createUser('member@example.com', 'river_member', 'River Member');
    const community = await createCommunity(owner);
    await addMember(community.id, member);

    const ownPost = await createPost(community.id, member);
    const removedByAuthor = await request(app)
      .delete(`${API}/communities/${community.id}/posts/${ownPost.id}`)
      .set(member.auth);
    expect(removedByAuthor.status).toBe(200);

    const hidden = await request(app)
      .get(`${API}/communities/${community.id}/posts/${ownPost.id}`)
      .set(owner.auth);
    expect(hidden.status).toBe(404);

    const moderatedPost = await createPost(community.id, member, 'Moderated content.');
    const removedByModerator = await request(app)
      .delete(`${API}/communities/${community.id}/posts/${moderatedPost.id}`)
      .set(owner.auth);
    expect(removedByModerator.status).toBe(200);

    const stored = await prisma.communityPost.findUnique({ where: { id: moderatedPost.id } });
    expect(stored?.status).toBe('REMOVED');
    expect(stored?.deletedAt).not.toBeNull();
  });

  it('invites only the inviter friends as an owner or admin', async () => {
    const owner = await createUser();
    const member = await createUser('member@example.com', 'river_member', 'River Member');
    const stranger = await createUser('stranger@example.com', 'stranger_user', 'Stranger');
    const friend = await createUser('friend@example.com', 'friend_user', 'Friend');
    const community = await createCommunity(owner);
    await addMember(community.id, member);
    await makeFriends(owner, friend);
    await makeFriends(owner, member);

    const strangerInvite = await request(app)
      .post(`${API}/communities/${community.id}/invitations`)
      .set(owner.auth)
      .send({ inviteeId: stranger.id });
    expect(strangerInvite.status).toBe(403);
    expect(strangerInvite.body.error.code).toBe('INVITATION_NOT_FRIEND');

    const selfInvite = await request(app)
      .post(`${API}/communities/${community.id}/invitations`)
      .set(owner.auth)
      .send({ inviteeId: owner.id });
    expect(selfInvite.status).toBe(403);
    expect(selfInvite.body.error.code).toBe('INVITATION_SELF');

    const memberFriend = await createUser(
      'member-friend@example.com',
      'member_friend',
      'Member Friend',
    );
    await makeFriends(member, memberFriend);

    const memberInvite = await request(app)
      .post(`${API}/communities/${community.id}/invitations`)
      .set(member.auth)
      .send({ inviteeId: memberFriend.id });
    expect(memberInvite.status).toBe(403);
    expect(memberInvite.body.error.code).toBe('INVITE_FORBIDDEN');

    const invited = await request(app)
      .post(`${API}/communities/${community.id}/invitations`)
      .set(owner.auth)
      .send({ inviteeId: friend.id });
    expect(invited.status).toBe(201);
    expect(invited.body.data.community.id).toBe(community.id);
    expect(invited.body.data.inviter.userId).toBe(owner.id);

    const duplicate = await request(app)
      .post(`${API}/communities/${community.id}/invitations`)
      .set(owner.auth)
      .send({ inviteeId: friend.id });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('INVITATION_ALREADY_EXISTS');

    const existingMember = await request(app)
      .post(`${API}/communities/${community.id}/invitations`)
      .set(owner.auth)
      .send({ inviteeId: member.id });
    expect(existingMember.status).toBe(409);
    expect(existingMember.body.error.code).toBe('ALREADY_MEMBER');
  });

  it('lists invitations for the invitee and joins only on acceptance', async () => {
    const owner = await createUser();
    const friend = await createUser('friend@example.com', 'friend_user', 'Friend');
    const stranger = await createUser('stranger@example.com', 'stranger_user', 'Stranger');
    const community = await createCommunity(owner);
    await makeFriends(owner, friend);

    const invitation = await request(app)
      .post(`${API}/communities/${community.id}/invitations`)
      .set(owner.auth)
      .send({ inviteeId: friend.id });

    const received = await request(app)
      .get(`${API}/communities/invitations/received`)
      .set(friend.auth);
    expect(received.status).toBe(200);
    expect(received.body.data.items).toHaveLength(1);
    expect(received.body.data.items[0].community.name).toBe('River Guardians');

    const strangerList = await request(app)
      .get(`${API}/communities/invitations/received`)
      .set(stranger.auth);
    expect(strangerList.body.data.items).toHaveLength(0);

    const strangerAccept = await request(app)
      .post(`${API}/communities/invitations/${invitation.body.data.id}/accept`)
      .set(stranger.auth);
    expect(strangerAccept.status).toBe(403);
    expect(strangerAccept.body.error.code).toBe('INVITATION_FORBIDDEN');

    const accepted = await request(app)
      .post(`${API}/communities/invitations/${invitation.body.data.id}/accept`)
      .set(friend.auth);
    expect(accepted.status).toBe(200);
    expect(accepted.body.data.viewer).toEqual({ role: 'MEMBER', status: 'ACTIVE' });

    const membership = await prisma.communityMember.findUnique({
      where: { communityId_userId: { communityId: community.id, userId: friend.id } },
    });
    expect(membership?.status).toBe('ACTIVE');

    const again = await request(app)
      .post(`${API}/communities/invitations/${invitation.body.data.id}/accept`)
      .set(friend.auth);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('INVITATION_NOT_PENDING');

    const emptied = await request(app)
      .get(`${API}/communities/invitations/received`)
      .set(friend.auth);
    expect(emptied.body.data.items).toHaveLength(0);
  });

  it('declines an invitation and lets the inviter cancel it', async () => {
    const owner = await createUser();
    const friend = await createUser('friend@example.com', 'friend_user', 'Friend');
    const other = await createUser('other@example.com', 'other_friend', 'Other Friend');
    const community = await createCommunity(owner);
    await makeFriends(owner, friend);
    await makeFriends(owner, other);

    const first = await request(app)
      .post(`${API}/communities/${community.id}/invitations`)
      .set(owner.auth)
      .send({ inviteeId: friend.id });

    const declined = await request(app)
      .post(`${API}/communities/invitations/${first.body.data.id}/decline`)
      .set(friend.auth);
    expect(declined.status).toBe(200);
    expect(declined.body.data.status).toBe('DECLINED');

    const acceptDeclined = await request(app)
      .post(`${API}/communities/invitations/${first.body.data.id}/accept`)
      .set(friend.auth);
    expect(acceptDeclined.status).toBe(409);

    const second = await request(app)
      .post(`${API}/communities/${community.id}/invitations`)
      .set(owner.auth)
      .send({ inviteeId: other.id });
    expect(second.status).toBe(201);

    const canceled = await request(app)
      .delete(`${API}/communities/invitations/${second.body.data.id}`)
      .set(owner.auth);
    expect(canceled.status).toBe(204);

    const acceptCanceled = await request(app)
      .post(`${API}/communities/invitations/${second.body.data.id}/accept`)
      .set(other.auth);
    expect(acceptCanceled.status).toBe(409);
    expect(acceptCanceled.body.error.code).toBe('INVITATION_NOT_PENDING');
  });

  it('lists pending invitations for owners and admins only', async () => {
    const owner = await createUser();
    const admin = await createUser('admin@example.com', 'river_admin', 'River Admin');
    const member = await createUser('member@example.com', 'river_member', 'River Member');
    const friend = await createUser('friend@example.com', 'friend_user', 'Friend');
    const otherFriend = await createUser('other@example.com', 'other_friend', 'Other Friend');
    const community = await createCommunity(owner);
    await addMember(community.id, admin);
    await prisma.communityMember.update({
      where: { communityId_userId: { communityId: community.id, userId: admin.id } },
      data: { role: 'ADMIN' },
    });
    await addMember(community.id, member);
    await makeFriends(owner, friend);
    await makeFriends(owner, otherFriend);

    const first = await request(app)
      .post(`${API}/communities/${community.id}/invitations`)
      .set(owner.auth)
      .send({ inviteeId: friend.id });
    expect(first.status).toBe(201);

    const second = await request(app)
      .post(`${API}/communities/${community.id}/invitations`)
      .set(owner.auth)
      .send({ inviteeId: otherFriend.id });
    expect(second.status).toBe(201);

    const ownerList = await request(app)
      .get(`${API}/communities/${community.id}/invitations`)
      .set(owner.auth);
    expect(ownerList.status).toBe(200);
    expect(ownerList.body.data.items).toHaveLength(2);
    expect(
      ownerList.body.data.items.map((item: { invitee: { userId: string } }) => item.invitee.userId),
    ).toEqual(expect.arrayContaining([friend.id, otherFriend.id]));
    expect(ownerList.body.data.items[0].status).toBe('PENDING');

    const adminList = await request(app)
      .get(`${API}/communities/${community.id}/invitations`)
      .set(admin.auth);
    expect(adminList.status).toBe(200);
    expect(adminList.body.data.items).toHaveLength(2);

    const memberList = await request(app)
      .get(`${API}/communities/${community.id}/invitations`)
      .set(member.auth);
    expect(memberList.status).toBe(403);
    expect(memberList.body.error.code).toBe('MODERATION_FORBIDDEN');
  });

  it('removes a canceled invitation from the community pending list', async () => {
    const owner = await createUser();
    const friend = await createUser('friend@example.com', 'friend_user', 'Friend');
    const community = await createCommunity(owner);
    await makeFriends(owner, friend);

    const invitation = await request(app)
      .post(`${API}/communities/${community.id}/invitations`)
      .set(owner.auth)
      .send({ inviteeId: friend.id });
    expect(invitation.status).toBe(201);

    const pending = await request(app)
      .get(`${API}/communities/${community.id}/invitations`)
      .set(owner.auth);
    expect(pending.body.data.items).toHaveLength(1);

    const canceled = await request(app)
      .delete(`${API}/communities/invitations/${invitation.body.data.id}`)
      .set(owner.auth);
    expect(canceled.status).toBe(204);

    const emptied = await request(app)
      .get(`${API}/communities/${community.id}/invitations`)
      .set(owner.auth);
    expect(emptied.status).toBe(200);
    expect(emptied.body.data.items).toHaveLength(0);
  });

  it('rejects malformed community payloads', async () => {
    const owner = await createUser();

    const invalid = await request(app)
      .post(`${API}/communities`)
      .set(owner.auth)
      .send({ name: 'x' });

    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
  });
});
