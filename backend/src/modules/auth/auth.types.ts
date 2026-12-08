import type { PlatformRole } from '@prisma/client';

import type { UserResponse } from '../users/users.types';

export interface SessionMetadata {
  deviceName?: string;
  deviceId?: string;
}

export interface IssuedRefreshToken {
  token: string;
  hash: string;
  expiresAt: Date;
}

export interface IssuedPasswordResetCode {
  code: string;
  hash: string;
  expiresAt: Date;
}

export interface IssuedPasswordResetTicket {
  token: string;
  hash: string;
  expiresAt: Date;
}

export interface VerifiedPasswordResetCode {
  resetToken: string;
  expiresInSeconds: number;
}

export interface IssuedAccessToken {
  token: string;
  expiresIn: number;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresIn: number;
  refreshTokenExpiresAt: string;
}

export interface AuthResult {
  user: UserResponse;
  tokens: AuthTokens;
}

export interface AuthenticatedContext {
  userId: string;
  roles: PlatformRole[];
}
