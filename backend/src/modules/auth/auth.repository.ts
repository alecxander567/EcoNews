import { prisma } from '../../infrastructure/database/prisma';
import { userIdentityInclude } from '../users/users.repository';
import type {
  IssuedPasswordResetCode,
  IssuedPasswordResetTicket,
  IssuedRefreshToken,
  SessionMetadata,
} from './auth.types';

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

  /**
   * Issues a fresh code and invalidates any earlier unused one, so only the
   * most recently emailed code can be verified.
   */
  replacePasswordResetCode(userId: string, issuedCode: IssuedPasswordResetCode): Promise<void> {
    return prisma.$transaction(async (transaction) => {
      await transaction.passwordResetCode.updateMany({
        where: { userId, usedAt: null },
        data: { usedAt: new Date() },
      });

      await transaction.passwordResetCode.create({
        data: {
          userId,
          codeHash: issuedCode.hash,
          expiresAt: issuedCode.expiresAt,
        },
      });
    });
  },

  findLatestActivePasswordResetCode(userId: string) {
    return prisma.passwordResetCode.findFirst({
      where: {
        userId,
        usedAt: null,
        verifiedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  async incrementPasswordResetCodeAttempts(id: string): Promise<void> {
    await prisma.passwordResetCode.updateMany({
      where: { id },
      data: { attempts: { increment: 1 } },
    });
  },

  /** Conditional update: a concurrent verification of the same code loses. */
  async issuePasswordResetTicket(id: string, ticket: IssuedPasswordResetTicket): Promise<boolean> {
    const updated = await prisma.passwordResetCode.updateMany({
      where: { id, usedAt: null, verifiedAt: null, expiresAt: { gt: new Date() } },
      data: {
        verifiedAt: new Date(),
        ticketHash: ticket.hash,
        ticketExpiresAt: ticket.expiresAt,
      },
    });

    return updated.count === 1;
  },

  /**
   * Consumes a verified ticket and applies the new password in one transaction.
   * Every existing session is revoked so a stolen refresh token cannot outlive
   * the reset. The conditional update makes concurrent uses safe: only one wins.
   */
  async resetPasswordWithTicket(ticketHash: string, passwordHash: string): Promise<boolean> {
    return prisma.$transaction(async (transaction) => {
      const record = await transaction.passwordResetCode.findUnique({
        where: { ticketHash },
      });

      if (
        !record ||
        record.usedAt !== null ||
        record.verifiedAt === null ||
        !record.ticketExpiresAt ||
        record.ticketExpiresAt.getTime() <= Date.now()
      ) {
        return false;
      }

      const consumed = await transaction.passwordResetCode.updateMany({
        where: { id: record.id, usedAt: null },
        data: { usedAt: new Date() },
      });

      if (consumed.count !== 1) {
        return false;
      }

      await transaction.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      });

      await transaction.userSession.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      await transaction.passwordResetCode.updateMany({
        where: { userId: record.userId, usedAt: null },
        data: { usedAt: new Date() },
      });

      return true;
    });
  },
};
