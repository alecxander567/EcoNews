import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

import { env } from '../../config/env';
import type { IssuedAccessToken, IssuedRefreshToken } from './auth.types';

const PASSWORD_ROUNDS = 12;

/**
 * A valid bcrypt hash used to keep invalid-email sign-in attempts close to the
 * timing of a wrong-password attempt. The plaintext is intentionally unusable.
 */
const DUMMY_PASSWORD_HASH = '$2b$12$K3ctJhe4jPKUrw6kTW0rz.EPREyUKnXG2EMQYtJY.atsvZHKhal0S';

export function hashPassword(plainText: string): Promise<string> {
  return bcrypt.hash(plainText, PASSWORD_ROUNDS);
}

export function verifyPassword(plainText: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plainText, hash);
}

export function verifyDummyPassword(plainText: string): Promise<boolean> {
  return bcrypt.compare(plainText, DUMMY_PASSWORD_HASH);
}

export function issueAccessToken(userId: string): IssuedAccessToken {
  const token = jwt.sign({ sub: userId, typ: 'access' }, env.ACCESS_TOKEN_SECRET, {
    algorithm: 'HS256',
    expiresIn: env.ACCESS_TOKEN_TTL_SECONDS,
  });

  return { token, expiresIn: env.ACCESS_TOKEN_TTL_SECONDS };
}

export function verifyAccessToken(token: string): { userId: string } | null {
  try {
    const payload = jwt.verify(token, env.ACCESS_TOKEN_SECRET, { algorithms: ['HS256'] });

    if (
      typeof payload === 'string' ||
      payload.typ !== 'access' ||
      typeof payload.sub !== 'string' ||
      payload.sub.length === 0
    ) {
      return null;
    }

    return { userId: payload.sub };
  } catch {
    return null;
  }
}

export function hashRefreshToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createRefreshToken(): IssuedRefreshToken {
  const token = crypto.randomBytes(48).toString('base64url');
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

  return {
    token,
    hash: hashRefreshToken(token),
    expiresAt,
  };
}
