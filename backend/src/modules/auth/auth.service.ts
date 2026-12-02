import { Prisma } from '@prisma/client';

import { HttpError } from '../../shared/errors/http-error';
import { usersRepository } from '../users/users.repository';
import { toUserResponse } from '../users/users.mapper';
import type { UserIdentityRecord } from '../users/users.types';
import { authRepository } from './auth.repository';
import {
  createRefreshToken,
  hashPassword,
  hashRefreshToken,
  issueAccessToken,
  verifyDummyPassword,
  verifyPassword,
} from './auth.security';
import type { AuthResult, AuthTokens, SessionMetadata } from './auth.types';
import type { LogoutInput, RefreshTokenInput, SignInInput, SignUpInput } from './auth.validation';

function buildTokens(
  userId: string,
  refreshToken: ReturnType<typeof createRefreshToken>,
): AuthTokens {
  const accessToken = issueAccessToken(userId);

  return {
    accessToken: accessToken.token,
    refreshToken: refreshToken.token,
    accessTokenExpiresIn: accessToken.expiresIn,
    refreshTokenExpiresAt: refreshToken.expiresAt.toISOString(),
  };
}

async function issueNewSession(
  user: UserIdentityRecord,
  metadata: SessionMetadata,
): Promise<AuthResult> {
  const refreshToken = createRefreshToken();
  await authRepository.createSession(user.id, refreshToken, metadata);

  return {
    user: toUserResponse(user),
    tokens: buildTokens(user.id, refreshToken),
  };
}

function metadataFrom(input: { deviceName?: string; deviceId?: string }): SessionMetadata {
  return { deviceName: input.deviceName, deviceId: input.deviceId };
}

function uniqueConstraintField(error: unknown): string | null {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') {
    return null;
  }

  const target = error.meta?.target;
  if (Array.isArray(target)) {
    return target.join(',');
  }
  return typeof target === 'string' ? target : '';
}

function invalidCredentials(): HttpError {
  return new HttpError(401, 'Email or password is incorrect.', 'INVALID_CREDENTIALS');
}

export const authService = {
  async signUp(input: SignUpInput): Promise<AuthResult> {
    const email = input.email.toLowerCase();
    const username = input.username;

    const [emailOwner, usernameOwner] = await Promise.all([
      usersRepository.findIdentityByEmail(email),
      usersRepository.findIdentityByUsername(username),
    ]);

    if (emailOwner) {
      throw new HttpError(409, 'An account with this email already exists.', 'EMAIL_IN_USE');
    }

    if (usernameOwner) {
      throw new HttpError(409, 'That username is already taken.', 'USERNAME_TAKEN');
    }

    const passwordHash = await hashPassword(input.password);

    let user: UserIdentityRecord;
    try {
      user = await usersRepository.createIdentity({
        email,
        passwordHash,
        username,
        displayName: input.displayName,
      });
    } catch (error) {
      const field = uniqueConstraintField(error);
      if (field === null) {
        throw error;
      }
      if (field.includes('username')) {
        throw new HttpError(409, 'That username is already taken.', 'USERNAME_TAKEN');
      }
      throw new HttpError(409, 'An account with this email already exists.', 'EMAIL_IN_USE');
    }

    return issueNewSession(user, metadataFrom(input));
  },

  async signIn(input: SignInInput): Promise<AuthResult> {
    const email = input.email.toLowerCase();
    const user = await usersRepository.findIdentityByEmail(email);

    if (!user) {
      await verifyDummyPassword(input.password);
      throw invalidCredentials();
    }

    if (!(await verifyPassword(input.password, user.passwordHash))) {
      throw invalidCredentials();
    }

    if (user.accountStatus !== 'ACTIVE') {
      throw new HttpError(403, 'This account is not active.', 'ACCOUNT_INACTIVE');
    }

    return issueNewSession(user, metadataFrom(input));
  },

  async refresh(input: RefreshTokenInput): Promise<AuthResult> {
    const tokenHash = hashRefreshToken(input.refreshToken);
    const session = await authRepository.findSessionByTokenHash(tokenHash);

    if (!session || session.revokedAt !== null || session.expiresAt.getTime() <= Date.now()) {
      throw new HttpError(401, 'Refresh token is invalid or expired.', 'INVALID_REFRESH_TOKEN');
    }

    if (session.user.accountStatus !== 'ACTIVE') {
      throw new HttpError(403, 'This account is not active.', 'ACCOUNT_INACTIVE');
    }

    const refreshToken = createRefreshToken();
    const rotated = await authRepository.rotateSession(
      session.id,
      session.userId,
      refreshToken,
      metadataFrom(input),
    );

    if (!rotated) {
      throw new HttpError(401, 'Refresh token is invalid or expired.', 'INVALID_REFRESH_TOKEN');
    }

    return {
      user: toUserResponse(session.user),
      tokens: buildTokens(session.userId, refreshToken),
    };
  },

  async logout(input: LogoutInput): Promise<void> {
    await authRepository.revokeSessionByTokenHash(hashRefreshToken(input.refreshToken));
  },
};
