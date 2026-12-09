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
      url: 'https://cdn.example.com/econews/avatars/reader.jpg',
      publicId: 'econews/avatars/reader',
    })),
  },
}));

interface TestUser {
  id: string;
  auth: { Authorization: string };
}

async function createUser(): Promise<TestUser> {
  const response = await signUp();

  expect(response.status).toBe(201);

  return {
    id: response.body.data.user.id,
    auth: { Authorization: `Bearer ${response.body.data.tokens.accessToken as string}` },
  };
}

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);

beforeEach(async () => {
  await resetDatabase();
  vi.mocked(mediaStorage.isConfigured).mockReturnValue(true);
});

describe('profile avatar upload', () => {
  it('requires authentication', async () => {
    const response = await request(app)
      .post(`${API}/users/me/avatar`)
      .attach('avatar', jpeg, { filename: 'avatar.jpg', contentType: 'image/jpeg' });

    expect(response.status).toBe(401);
  });

  it('rejects a request without a file', async () => {
    const user = await createUser();

    const response = await request(app).post(`${API}/users/me/avatar`).set(user.auth);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('IMAGE_REQUIRED');
    expect(mediaStorage.uploadImage).not.toHaveBeenCalled();
  });

  it('rejects a file that is not an image', async () => {
    const user = await createUser();

    const response = await request(app)
      .post(`${API}/users/me/avatar`)
      .set(user.auth)
      .attach('avatar', Buffer.from('not an image'), {
        filename: 'avatar.txt',
        contentType: 'text/plain',
      });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('UNSUPPORTED_IMAGE_TYPE');
    expect(mediaStorage.uploadImage).not.toHaveBeenCalled();
  });

  it('uploads the image and stores the returned URL', async () => {
    const user = await createUser();

    const response = await request(app)
      .post(`${API}/users/me/avatar`)
      .set(user.auth)
      .attach('avatar', jpeg, { filename: 'avatar.jpg', contentType: 'image/jpeg' });

    expect(response.status).toBe(200);
    expect(response.body.data.avatarUrl).toBe('https://cdn.example.com/econews/avatars/reader.jpg');

    expect(mediaStorage.uploadImage).toHaveBeenCalledWith(
      expect.objectContaining({
        mimeType: 'image/jpeg',
        folder: `econews/avatars/${user.id}`,
      }),
    );

    const stored = await prisma.userProfile.findUnique({ where: { userId: user.id } });
    expect(stored?.avatarUrl).toBe('https://cdn.example.com/econews/avatars/reader.jpg');

    const me = await request(app).get(`${API}/users/me`).set(user.auth);
    expect(me.body.data.profile.avatarUrl).toBe(
      'https://cdn.example.com/econews/avatars/reader.jpg',
    );
  });

  it('answers 503 when media storage is not configured', async () => {
    const user = await createUser();
    vi.mocked(mediaStorage.isConfigured).mockReturnValueOnce(false);

    const response = await request(app)
      .post(`${API}/users/me/avatar`)
      .set(user.auth)
      .attach('avatar', jpeg, { filename: 'avatar.jpg', contentType: 'image/jpeg' });

    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe('MEDIA_NOT_CONFIGURED');
    expect(mediaStorage.uploadImage).not.toHaveBeenCalled();
  });
});
