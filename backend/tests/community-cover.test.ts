import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { mediaStorage } from '../src/infrastructure/media';
import { prisma, resetDatabase } from './helpers/database';
import { API, app, signUp } from './helpers/http';

vi.mock('../src/infrastructure/media', () => ({
  mediaStorage: {
    name: 'fake',
    isConfigured: vi.fn(() => true),
    uploadImage: vi.fn(async () => ({
      url: 'https://cdn.example.com/econews/communities/river/cover.jpg',
      publicId: 'econews/communities/river/cover',
    })),
  },
}));

interface TestUser {
  id: string;
  auth: { Authorization: string };
}

async function createUser(
  email = 'owner@example.com',
  username = 'community_owner',
): Promise<TestUser> {
  const response = await signUp({ email, username, displayName: 'Community Owner' });

  expect(response.status).toBe(201);

  return {
    id: response.body.data.user.id,
    auth: { Authorization: `Bearer ${response.body.data.tokens.accessToken as string}` },
  };
}

async function createCommunity(user: TestUser): Promise<string> {
  const response = await request(app)
    .post(`${API}/communities`)
    .set(user.auth)
    .send({ name: 'River Guardians' });

  expect(response.status).toBe(201);
  return response.body.data.id as string;
}

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);

beforeEach(async () => {
  await resetDatabase();
  vi.mocked(mediaStorage.isConfigured).mockReturnValue(true);
  vi.mocked(mediaStorage.uploadImage).mockClear();
});

describe('community cover upload', () => {
  it('requires authentication', async () => {
    const communityId = '00000000-0000-4000-8000-000000000000';

    const response = await request(app)
      .post(`${API}/communities/${communityId}/cover`)
      .attach('cover', jpeg, { filename: 'cover.jpg', contentType: 'image/jpeg' });

    expect(response.status).toBe(401);
  });

  it('rejects a request without a file', async () => {
    const owner = await createUser();
    const communityId = await createCommunity(owner);

    const response = await request(app)
      .post(`${API}/communities/${communityId}/cover`)
      .set(owner.auth);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('IMAGE_REQUIRED');
    expect(mediaStorage.uploadImage).not.toHaveBeenCalled();
  });

  it('only lets owners and admins change the cover', async () => {
    const owner = await createUser();
    const member = await createUser('member@example.com', 'community_member');
    const communityId = await createCommunity(owner);

    await prisma.communityMember.create({
      data: { communityId, userId: member.id, role: 'MEMBER' },
    });

    const response = await request(app)
      .post(`${API}/communities/${communityId}/cover`)
      .set(member.auth)
      .attach('cover', jpeg, { filename: 'cover.jpg', contentType: 'image/jpeg' });

    expect(response.status).toBe(403);
    expect(mediaStorage.uploadImage).not.toHaveBeenCalled();
  });

  it('uploads the image and stores the returned URL', async () => {
    const owner = await createUser();
    const communityId = await createCommunity(owner);

    const response = await request(app)
      .post(`${API}/communities/${communityId}/cover`)
      .set(owner.auth)
      .attach('cover', jpeg, { filename: 'cover.jpg', contentType: 'image/jpeg' });

    expect(response.status).toBe(200);
    expect(response.body.data.coverUrl).toBe(
      'https://cdn.example.com/econews/communities/river/cover.jpg',
    );

    expect(mediaStorage.uploadImage).toHaveBeenCalledWith(
      expect.objectContaining({
        mimeType: 'image/jpeg',
        folder: `econews/communities/${communityId}/cover`,
      }),
    );

    const stored = await prisma.community.findUnique({ where: { id: communityId } });
    expect(stored?.coverUrl).toBe('https://cdn.example.com/econews/communities/river/cover.jpg');

    const detail = await request(app).get(`${API}/communities/${communityId}`).set(owner.auth);
    expect(detail.body.data.coverUrl).toBe(
      'https://cdn.example.com/econews/communities/river/cover.jpg',
    );
  });

  it('answers 503 when media storage is not configured', async () => {
    const owner = await createUser();
    const communityId = await createCommunity(owner);
    vi.mocked(mediaStorage.isConfigured).mockReturnValueOnce(false);

    const response = await request(app)
      .post(`${API}/communities/${communityId}/cover`)
      .set(owner.auth)
      .attach('cover', jpeg, { filename: 'cover.jpg', contentType: 'image/jpeg' });

    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe('MEDIA_NOT_CONFIGURED');
    expect(mediaStorage.uploadImage).not.toHaveBeenCalled();
  });
});
