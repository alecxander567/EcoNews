import { Prisma } from '@prisma/client';

import { env } from '../../config/env';
import { getEmailProvider } from '../../infrastructure/email';
import { logger } from '../../infrastructure/logging/logger';
import { HttpError } from '../../shared/errors/http-error';
import { usersRepository } from '../users/users.repository';
import { toUserResponse } from '../users/users.mapper';
import type { UserIdentityRecord } from '../users/users.types';
import { authRepository } from './auth.repository';
import {
  createPasswordResetCode,
  createPasswordResetTicket,
  createRefreshToken,
  hashPassword,
  hashPasswordResetTicket,
  hashRefreshToken,
  issueAccessToken,
  passwordResetCodeMatches,
  verifyDummyPassword,
  verifyPassword,
} from './auth.security';
import { buildPasswordResetEmail } from './auth.emails';
import type { AuthResult, AuthTokens, SessionMetadata } from './auth.types';
import type {
  ForgotPasswordInput,
  LogoutInput,
  RefreshTokenInput,
  ResetPasswordInput,
  SignInInput,
  SignUpInput,
  VerifyResetCodeInput,
} from './auth.validation';
import type { VerifiedPasswordResetCode } from './auth.types';

const PASSWORD_RESET_MAX_ATTEMPTS = 5;

function invalidResetCode(): HttpError {
  return new HttpError(
    400,
    'That reset code is invalid or has expired. Request a new one.',
    'INVALID_RESET_CODE',
  );
}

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

  /**
   * Always resolves the same way so callers cannot discover whether an email is
   * registered. Delivery problems are logged and never surface to the caller.
   */
  async requestPasswordReset(input: ForgotPasswordInput): Promise<void> {
    const user = await usersRepository.findIdentityByEmail(input.email.toLowerCase());

    if (!user || user.accountStatus !== 'ACTIVE') {
      return;
    }

    const issuedCode = createPasswordResetCode();
    await authRepository.replacePasswordResetCode(user.id, issuedCode);

    try {
      const delivery = await getEmailProvider().send(
        buildPasswordResetEmail({
          to: user.email,
          code: issuedCode.code,
          expiresInMinutes: env.PASSWORD_RESET_CODE_TTL_MINUTES,
        }),
      );

      if (delivery.status === 'FAILED') {
        logger.warn('Password reset email delivery failed', {
          userId: user.id,
          provider: getEmailProvider().name,
          errorCode: delivery.errorCode,
        });
      } else if (delivery.status === 'SKIPPED') {
        logger.warn('Password reset email skipped: email provider is not configured', {
          userId: user.id,
        });
      }
    } catch (error) {
      logger.error('Password reset email threw unexpectedly', {
        userId: user.id,
        error: error instanceof Error ? error.message : 'unknown',
      });
    }
  },

  /**
   * Verifies the emailed 6-digit code and issues a short-lived ticket for the
   * password change. Unknown accounts and wrong codes share one response.
   */
  async verifyResetCode(input: VerifyResetCodeInput): Promise<VerifiedPasswordResetCode> {
    const user = await usersRepository.findIdentityByEmail(input.email.toLowerCase());

    if (!user || user.accountStatus !== 'ACTIVE') {
      throw invalidResetCode();
    }

    const record = await authRepository.findLatestActivePasswordResetCode(user.id);

    if (!record || record.attempts >= PASSWORD_RESET_MAX_ATTEMPTS) {
      throw invalidResetCode();
    }

    if (!passwordResetCodeMatches(input.code, record.codeHash)) {
      await authRepository.incrementPasswordResetCodeAttempts(record.id);
      throw invalidResetCode();
    }

    const ticket = createPasswordResetTicket();

    if (!(await authRepository.issuePasswordResetTicket(record.id, ticket))) {
      throw invalidResetCode();
    }

    return {
      resetToken: ticket.token,
      expiresInSeconds: env.PASSWORD_RESET_TOKEN_TTL_MINUTES * 60,
    };
  },

  async resetPassword(input: ResetPasswordInput): Promise<void> {
    const passwordHash = await hashPassword(input.password);
    const updated = await authRepository.resetPasswordWithTicket(
      hashPasswordResetTicket(input.token),
      passwordHash,
    );

    if (!updated) {
      throw new HttpError(
        400,
        'This password reset session is invalid or has expired. Request a new code.',
        'INVALID_RESET_TOKEN',
      );
    }
  },
};
