import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { prisma, resetDatabase } from './helpers/database';
import {
  API,
  app,
  currentUser,
  defaultSignUp,
  login,
  logout,
  refresh,
  signUp,
} from './helpers/http';

beforeEach(async () => {
  await resetDatabase();
});

describe('POST /api/v1/auth/signup', () => {
  it('creates an identity and returns only public fields', async () => {
    const response = await signUp({ email: '  Reader@Example.com  ' });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);

    const { user, tokens } = response.body.data;
    expect(user.email).toBe('reader@example.com');
    expect(user.profile).toMatchObject({
      username: defaultSignUp.username,
      displayName: defaultSignUp.displayName,
    });
    expect(user.settings).toMatchObject({ theme: 'SYSTEM', language: 'en' });
    expect(user.roles).toContain('USER');
    expect(tokens).toMatchObject({
      accessToken: expect.any(String),
      refreshToken: expect.any(String),
      accessTokenExpiresIn: 900,
      refreshTokenExpiresAt: expect.any(String),
    });

    expect(JSON.stringify(response.body)).not.toMatch(
      /passwordHash|password_hash|refreshTokenHash|refresh_token_hash/,
    );

    const stored = await prisma.user.findUnique({ where: { email: user.email } });
    expect(stored?.passwordHash).not.toBe(defaultSignUp.password);
    expect(stored?.passwordHash).toMatch(/^\$2[aby]\$/);

    const session = await prisma.userSession.findFirst({ where: { userId: user.id } });
    expect(session?.refreshTokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(session?.refreshTokenHash).not.toBe(tokens.refreshToken);
  });

  it('rejects a duplicate email regardless of casing or whitespace', async () => {
    await signUp();

    const response = await signUp({
      email: ' READER@example.com ',
      username: 'another_reader',
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_IN_USE');
  });

  it('rejects a duplicate username', async () => {
    await signUp();

    const response = await signUp({
      email: 'other@example.com',
      username: defaultSignUp.username,
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('USERNAME_TAKEN');
  });

  it('rejects invalid input before touching the database', async () => {
    const response = await signUp({ password: 'short' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(await prisma.user.count()).toBe(0);
  });
});

describe('POST /api/v1/auth/login', () => {
  it('returns tokens for valid credentials', async () => {
    await signUp();

    const response = await login({
      email: defaultSignUp.email,
      password: defaultSignUp.password,
    });

    expect(response.status).toBe(200);
    expect(response.body.data.tokens.accessToken).toEqual(expect.any(String));
    expect(response.body.data.user.email).toBe(defaultSignUp.email);
  });

  it('rejects a wrong password with a generic error', async () => {
    await signUp();

    const response = await login({
      email: defaultSignUp.email,
      password: 'WrongPassword123!',
    });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('rejects an unknown email with the same generic error', async () => {
    const response = await login({
      email: 'nobody@example.com',
      password: 'Password123!',
    });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('blocks a suspended account from logging in', async () => {
    await signUp();
    await prisma.user.update({
      where: { email: defaultSignUp.email },
      data: { accountStatus: 'SUSPENDED' },
    });

    const response = await login({
      email: defaultSignUp.email,
      password: defaultSignUp.password,
    });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('ACCOUNT_INACTIVE');
  });
});

describe('POST /api/v1/auth/refresh', () => {
  it('rotates refresh tokens and rejects reuse of the old token', async () => {
    const signup = await signUp();
    const oldRefreshToken = signup.body.data.tokens.refreshToken as string;

    const rotated = await refresh(oldRefreshToken);
    expect(rotated.status).toBe(200);
    expect(rotated.body.data.tokens.refreshToken).not.toBe(oldRefreshToken);

    const newAccessToken = rotated.body.data.tokens.accessToken as string;
    const me = await currentUser(newAccessToken);
    expect(me.status).toBe(200);

    const reused = await refresh(oldRefreshToken);
    expect(reused.status).toBe(401);
    expect(reused.body.error.code).toBe('INVALID_REFRESH_TOKEN');

    const next = await refresh(rotated.body.data.tokens.refreshToken as string);
    expect(next.status).toBe(200);
  });

  it('allows only one concurrent rotation of the same refresh token', async () => {
    const signup = await signUp();
    const refreshToken = signup.body.data.tokens.refreshToken as string;

    const responses = await Promise.all([refresh(refreshToken), refresh(refreshToken)]);
    const statuses = responses.map((response) => response.status).sort();

    expect(statuses).toEqual([200, 401]);
  });

  it('rejects an expired refresh token', async () => {
    const signup = await signUp();
    await prisma.userSession.updateMany({
      data: { expiresAt: new Date(Date.now() - 1_000) },
    });

    const response = await refresh(signup.body.data.tokens.refreshToken as string);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_REFRESH_TOKEN');
  });

  it('blocks refresh for a suspended account', async () => {
    const signup = await signUp();
    await prisma.user.update({
      where: { email: defaultSignUp.email },
      data: { accountStatus: 'SUSPENDED' },
    });

    const response = await refresh(signup.body.data.tokens.refreshToken as string);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('ACCOUNT_INACTIVE');
  });
});

describe('POST /api/v1/auth/logout', () => {
  it('revokes the session so its refresh token cannot be reused', async () => {
    const signup = await signUp();
    const refreshToken = signup.body.data.tokens.refreshToken as string;

    const response = await logout(refreshToken);
    expect(response.status).toBe(204);

    const reused = await refresh(refreshToken);
    expect(reused.status).toBe(401);
    expect(reused.body.error.code).toBe('INVALID_REFRESH_TOKEN');
  });
});

describe('GET /api/v1/users/me', () => {
  it('requires a valid access token', async () => {
    const missing = await request(app).get(`${API}/users/me`);
    expect(missing.status).toBe(401);
    expect(missing.body.error.code).toBe('UNAUTHENTICATED');

    const invalid = await request(app)
      .get(`${API}/users/me`)
      .set('Authorization', 'Bearer not-a-token');
    expect(invalid.status).toBe(401);
    expect(invalid.body.error.code).toBe('INVALID_ACCESS_TOKEN');
  });

  it('returns the authenticated profile without secret fields', async () => {
    const signup = await signUp();

    const response = await currentUser(signup.body.data.tokens.accessToken as string);

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      email: defaultSignUp.email,
      roles: expect.arrayContaining(['USER']),
      emailVerified: false,
    });
    expect(JSON.stringify(response.body)).not.toMatch(
      /passwordHash|password_hash|refreshTokenHash|refresh_token_hash/,
    );
  });

  it('blocks an existing access token once the account is suspended', async () => {
    const signup = await signUp();
    await prisma.user.update({
      where: { email: defaultSignUp.email },
      data: { accountStatus: 'SUSPENDED' },
    });

    const response = await currentUser(signup.body.data.tokens.accessToken as string);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('ACCOUNT_INACTIVE');
  });
});
