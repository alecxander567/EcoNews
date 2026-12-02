import { prisma } from '../../infrastructure/database/prisma';
import { userIdentityInclude } from '../users/users.repository';
import type { IssuedRefreshToken, SessionMetadata } from './auth.types';

const sessionWithUserInclude = {
  user: { include: userIdentityInclude },
} as const;

export const authRepository = {
  createSession(userId: string, refreshToken: IssuedRefreshToken, metadata: SessionMetadata) {
    return prisma.userSession.create({
      data: {
        userId,
        refreshTokenHash: refreshToken.hash,
        expiresAt: refreshToken.expiresAt,
        deviceName: metadata.deviceName ?? null,
        deviceId: metadata.deviceId ?? null,
      },
    });
  },

  findSessionByTokenHash(tokenHash: string) {
    return prisma.userSession.findUnique({
      where: { refreshTokenHash: tokenHash },
      include: sessionWithUserInclude,
    });
  },

  /**
   * Atomically revokes the presented session and stores its replacement. The
   * conditional update makes concurrent refresh attempts with the same token
   * safe: only one of them can win.
   */
  async rotateSession(
    sessionId: string,
    userId: string,
    refreshToken: IssuedRefreshToken,
    metadata: SessionMetadata,
  ): Promise<boolean> {
    return prisma.$transaction(async (transaction) => {
      const revoked = await transaction.userSession.updateMany({
        where: { id: sessionId, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      if (revoked.count !== 1) {
        return false;
      }

      await transaction.userSession.create({
        data: {
          userId,
          refreshTokenHash: refreshToken.hash,
          expiresAt: refreshToken.expiresAt,
          deviceName: metadata.deviceName ?? null,
          deviceId: metadata.deviceId ?? null,
        },
      });

      return true;
    });
  },

  async revokeSessionByTokenHash(tokenHash: string): Promise<void> {
    await prisma.userSession.updateMany({
      where: { refreshTokenHash: tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },
};
