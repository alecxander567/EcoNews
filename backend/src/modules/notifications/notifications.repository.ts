import {
  Prisma,
  type NotificationType,
  type PlatformRole,
  type PushPlatform,
} from '@prisma/client';

import { prisma } from '../../infrastructure/database/prisma';
import type {
  NotificationActorDto,
  NotificationDto,
  PaginatedNotifications,
  PushTokenDto,
} from './notifications.types';

const notificationInclude = {
  actor: { include: { profile: true } },
} as const;

type NotificationRecord = Prisma.NotificationGetPayload<{
  include: typeof notificationInclude;
}>;

function toActor(actor: NotificationRecord['actor']): NotificationActorDto | null {
  if (!actor) {
    return null;
  }

  return {
    userId: actor.id,
    username: actor.profile?.username ?? '',
    displayName: actor.profile?.displayName ?? '',
    avatarUrl: actor.profile?.avatarUrl ?? null,
  };
}

function toNotificationDto(record: NotificationRecord): NotificationDto {
  return {
    id: record.id,
    type: record.notificationType,
    actor: toActor(record.actor),
    referenceType: record.referenceType,
    referenceId: record.referenceId,
    isRead: record.isRead,
    createdAt: record.createdAt.toISOString(),
  };
}

function toPushTokenDto(record: {
  id: string;
  platform: PushPlatform;
  deviceId: string | null;
  lastUsedAt: Date | null;
  createdAt: Date;
}): PushTokenDto {
  return {
    id: record.id,
    platform: record.platform,
    deviceId: record.deviceId,
    lastUsedAt: record.lastUsedAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
  };
}

interface CreateNotificationRecord {
  userId: string;
  type: NotificationType;
  actorId: string | null;
  referenceType: string | null;
  referenceId: string | null;
  dedupeKey: string | null;
}

export const notificationsRepository = {
  async createNotification(
    data: CreateNotificationRecord,
  ): Promise<{ id: string; created: boolean }> {
    if (data.dedupeKey) {
      const existing = await prisma.notification.findUnique({
        where: { dedupeKey: data.dedupeKey },
        select: { id: true },
      });

      if (existing) {
        return { id: existing.id, created: false };
      }
    }

    try {
      const notification = await prisma.notification.create({
        data: {
          userId: data.userId,
          notificationType: data.type,
          actorId: data.actorId,
          referenceType: data.referenceType,
          referenceId: data.referenceId,
          dedupeKey: data.dedupeKey,
        },
        select: { id: true },
      });

      return { id: notification.id, created: true };
    } catch (error) {
      // Two concurrent emissions can race past the read above; the unique index
      // is the source of truth, so resolve the winner instead of surfacing an error.
      if (
        data.dedupeKey &&
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existing = await prisma.notification.findUnique({
          where: { dedupeKey: data.dedupeKey },
          select: { id: true },
        });

        if (existing) {
          return { id: existing.id, created: false };
        }
      }

      throw error;
    }
  },

  /**
   * Bulk inbox write for fan-out events (community posts, daily challenges).
   * Dedupe keys make repeated calls idempotent; the returned ids are the rows
   * that exist now and are used for best-effort push delivery.
   */
  async createManyNotifications(data: CreateNotificationRecord[]): Promise<string[]> {
    if (data.length === 0) {
      return [];
    }

    await prisma.notification.createMany({
      data: data.map((item) => ({
        userId: item.userId,
        notificationType: item.type,
        actorId: item.actorId,
        referenceType: item.referenceType,
        referenceId: item.referenceId,
        dedupeKey: item.dedupeKey,
      })),
      skipDuplicates: true,
    });

    const dedupeKeys = data.flatMap((item) => (item.dedupeKey ? [item.dedupeKey] : []));

    if (dedupeKeys.length === 0) {
      return [];
    }

    const rows = await prisma.notification.findMany({
      where: { dedupeKey: { in: dedupeKeys } },
      select: { id: true },
    });

    return rows.map((row) => row.id);
  },

  /** Active accounts holding at least one of the given platform roles. */
  findUserIdsByPlatformRoles(roles: PlatformRole[]): Promise<string[]> {
    return prisma.user
      .findMany({
        where: {
          accountStatus: 'ACTIVE',
          roles: { some: { role: { in: roles } } },
        },
        select: { id: true },
        orderBy: { id: 'asc' },
      })
      .then((users) => users.map((user) => user.id));
  },

  /** Active accounts that should hear about platform-wide events. */
  findActiveUserIds(): Promise<string[]> {
    return prisma.user
      .findMany({
        where: { accountStatus: 'ACTIVE' },
        select: { id: true },
        orderBy: { id: 'asc' },
      })
      .then((users) => users.map((user) => user.id));
  },

  /** User ids that already own a notification with the given dedupe-key prefix. */
  findUserIdsWithDedupeKeyPrefix(prefix: string): Promise<string[]> {
    return prisma.notification
      .findMany({
        where: { dedupeKey: { startsWith: prefix } },
        select: { userId: true },
        distinct: ['userId'],
      })
      .then((rows) => rows.map((row) => row.userId));
  },

  async findInbox(
    userId: string,
    page: number,
    limit: number,
    unreadOnly: boolean,
  ): Promise<PaginatedNotifications> {
    const where: Prisma.NotificationWhereInput = {
      userId,
      ...(unreadOnly ? { isRead: false } : {}),
    };

    const [items, total, unreadCount] = await prisma.$transaction([
      prisma.notification.findMany({
        where,
        include: notificationInclude,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    return {
      items: items.map(toNotificationDto),
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      unreadCount,
    };
  },

  countUnread(userId: string): Promise<number> {
    return prisma.notification.count({ where: { userId, isRead: false } });
  },

  findForUser(notificationId: string, userId: string): Promise<NotificationDto | null> {
    return prisma.notification
      .findFirst({
        where: { id: notificationId, userId },
        include: notificationInclude,
      })
      .then((record) => (record ? toNotificationDto(record) : null));
  },

  findPushTarget(notificationId: string): Promise<{
    id: string;
    userId: string;
    type: NotificationType;
    referenceType: string | null;
    referenceId: string | null;
    actorDisplayName: string | null;
  } | null> {
    return prisma.notification
      .findUnique({
        where: { id: notificationId },
        select: {
          id: true,
          userId: true,
          notificationType: true,
          referenceType: true,
          referenceId: true,
          actor: { select: { profile: { select: { displayName: true } } } },
        },
      })
      .then((record) =>
        record
          ? {
              id: record.id,
              userId: record.userId,
              type: record.notificationType,
              referenceType: record.referenceType,
              referenceId: record.referenceId,
              actorDisplayName: record.actor?.profile?.displayName ?? null,
            }
          : null,
      );
  },

  async markRead(notificationId: string, userId: string): Promise<boolean> {
    const owned = await prisma.notification.findFirst({
      where: { id: notificationId, userId },
      select: { id: true, isRead: true },
    });

    if (!owned) {
      return false;
    }

    if (!owned.isRead) {
      await prisma.notification.update({
        where: { id: owned.id },
        data: { isRead: true },
      });
    }

    return true;
  },

  async markAllRead(userId: string): Promise<number> {
    const result = await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });

    return result.count;
  },

  registerPushToken(input: {
    userId: string;
    token: string;
    platform: PushPlatform;
    deviceId?: string;
  }): Promise<PushTokenDto> {
    return prisma.userPushToken
      .upsert({
        where: { token: input.token },
        create: {
          userId: input.userId,
          token: input.token,
          platform: input.platform,
          deviceId: input.deviceId ?? null,
        },
        update: {
          userId: input.userId,
          platform: input.platform,
          deviceId: input.deviceId ?? null,
        },
        select: {
          id: true,
          platform: true,
          deviceId: true,
          lastUsedAt: true,
          createdAt: true,
        },
      })
      .then(toPushTokenDto);
  },

  async removePushToken(userId: string, token: string): Promise<boolean> {
    const result = await prisma.userPushToken.deleteMany({
      where: { userId, token },
    });

    return result.count > 0;
  },

  findPushTokens(userId: string): Promise<{ id: string; token: string; platform: PushPlatform }[]> {
    return prisma.userPushToken.findMany({
      where: { userId },
      select: { id: true, token: true, platform: true },
      orderBy: { createdAt: 'asc' },
    });
  },

  findPushContext(userId: string): Promise<{
    pushEnabled: boolean;
    displayName: string | null;
  }> {
    return prisma.user
      .findUnique({
        where: { id: userId },
        select: {
          settings: { select: { pushEnabled: true } },
          profile: { select: { displayName: true } },
        },
      })
      .then((user) => ({
        // The default matches user_settings.pushEnabled = true.
        pushEnabled: user?.settings?.pushEnabled ?? true,
        displayName: user?.profile?.displayName ?? null,
      }));
  },

  touchPushTokens(tokens: string[]): Promise<number> {
    if (tokens.length === 0) {
      return Promise.resolve(0);
    }

    return prisma.userPushToken
      .updateMany({
        where: { token: { in: tokens } },
        data: { lastUsedAt: new Date() },
      })
      .then((result) => result.count);
  },

  deletePushTokens(tokens: string[]): Promise<number> {
    if (tokens.length === 0) {
      return Promise.resolve(0);
    }

    return prisma.userPushToken
      .deleteMany({ where: { token: { in: tokens } } })
      .then((result) => result.count);
  },
};
