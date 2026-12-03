import type { FriendRequestStatus, Prisma } from '@prisma/client';

import { prisma } from '../../infrastructure/database/prisma';
import type {
  FriendDto,
  FriendRequestDto,
  FriendSummary,
  PaginatedFriendRequests,
  PaginatedFriends,
} from './friends.types';

const friendRequestInclude = {
  sender: {
    include: { profile: true },
  },
  receiver: {
    include: { profile: true },
  },
} as const;

type FriendRequestRecord = Prisma.FriendRequestGetPayload<{
  include: typeof friendRequestInclude;
}>;

const userFriendInclude = {
  userLow: {
    include: { profile: true },
  },
  userHigh: {
    include: { profile: true },
  },
} as const;

type UserFriendRecord = Prisma.UserFriendGetPayload<{
  include: typeof userFriendInclude;
}>;

function sortUserIds(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

function toFriendSummary(user: FriendRequestRecord['sender']): FriendSummary {
  return {
    userId: user.id,
    username: user.profile?.username ?? '',
    displayName: user.profile?.displayName ?? '',
    avatarUrl: user.profile?.avatarUrl ?? null,
  };
}

function toFriendRequestDto(record: FriendRequestRecord): FriendRequestDto {
  return {
    id: record.id,
    senderId: record.senderId,
    receiverId: record.receiverId,
    status: record.status,
    createdAt: record.createdAt.toISOString(),
    respondedAt: record.respondedAt?.toISOString() ?? null,
    sender: toFriendSummary(record.sender),
    receiver: toFriendSummary(record.receiver),
  };
}

function toFriendDto(record: UserFriendRecord, viewerId: string): FriendDto {
  const friend = record.userLow.id === viewerId ? record.userHigh : record.userLow;

  return {
    userId: friend.id,
    username: friend.profile?.username ?? '',
    displayName: friend.profile?.displayName ?? '',
    avatarUrl: friend.profile?.avatarUrl ?? null,
    since: record.createdAt.toISOString(),
  };
}

export const friendsRepository = {
  async findPendingRequestBetween(
    userIdA: string,
    userIdB: string,
  ): Promise<FriendRequestDto | null> {
    const [a, b] = sortUserIds(userIdA, userIdB);

    const request = await prisma.friendRequest.findFirst({
      where: {
        OR: [
          { senderId: a, receiverId: b },
          { senderId: b, receiverId: a },
        ],
        status: 'PENDING',
      },
      include: friendRequestInclude,
    });

    if (!request) {
      return null;
    }

    return toFriendRequestDto(request);
  },

  async findRequestById(requestId: string): Promise<FriendRequestDto | null> {
    const request = await prisma.friendRequest.findUnique({
      where: { id: requestId },
      include: friendRequestInclude,
    });

    if (!request) {
      return null;
    }

    return toFriendRequestDto(request);
  },

  async findRequestsReceivedByUser(
    userId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedFriendRequests> {
    const where = { receiverId: userId, status: 'PENDING' as FriendRequestStatus };
    const [items, total] = await prisma.$transaction([
      prisma.friendRequest.findMany({
        where,
        include: friendRequestInclude,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.friendRequest.count({ where }),
    ]);

    return {
      items: items.map(toFriendRequestDto),
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  },

  async findRequestsSentByUser(
    userId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedFriendRequests> {
    const where = { senderId: userId, status: 'PENDING' as FriendRequestStatus };
    const [items, total] = await prisma.$transaction([
      prisma.friendRequest.findMany({
        where,
        include: friendRequestInclude,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.friendRequest.count({ where }),
    ]);

    return {
      items: items.map(toFriendRequestDto),
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  },

  async createFriendRequest(senderId: string, receiverId: string): Promise<FriendRequestDto> {
    const request = await prisma.friendRequest.create({
      data: {
        senderId,
        receiverId,
      },
      include: friendRequestInclude,
    });

    return toFriendRequestDto(request);
  },

  /**
   * Accepts a pending request and creates the sorted friendship in one
   * transaction, so a failure cannot leave an accepted request without its
   * friendship. The conditional update makes concurrent accepts safe: only one
   * of them can claim the request.
   */
  async acceptFriendRequest(requestId: string): Promise<FriendRequestDto | null> {
    return prisma.$transaction(async (transaction) => {
      const request = await transaction.friendRequest.findUnique({
        where: { id: requestId },
        select: { senderId: true, receiverId: true, status: true },
      });

      if (!request || request.status !== 'PENDING') {
        return null;
      }

      const claimed = await transaction.friendRequest.updateMany({
        where: { id: requestId, status: 'PENDING' },
        data: { status: 'ACCEPTED', respondedAt: new Date() },
      });

      if (claimed.count !== 1) {
        return null;
      }

      const [low, high] = sortUserIds(request.senderId, request.receiverId);

      await transaction.userFriend.upsert({
        where: { userIdLow_userIdHigh: { userIdLow: low, userIdHigh: high } },
        create: { userIdLow: low, userIdHigh: high },
        update: {},
      });

      const updated = await transaction.friendRequest.findUniqueOrThrow({
        where: { id: requestId },
        include: friendRequestInclude,
      });

      return toFriendRequestDto(updated);
    });
  },

  async respondToFriendRequest(
    requestId: string,
    status: Extract<FriendRequestStatus, 'ACCEPTED' | 'DECLINED' | 'CANCELLED'>,
  ): Promise<FriendRequestDto | null> {
    const request = await prisma.friendRequest.findUnique({
      where: { id: requestId },
      include: friendRequestInclude,
    });

    if (!request || request.status !== 'PENDING') {
      return null;
    }

    const updated = await prisma.friendRequest.update({
      where: { id: requestId },
      data: {
        status,
        respondedAt: new Date(),
      },
      include: friendRequestInclude,
    });

    return toFriendRequestDto(updated);
  },

  async deleteFriendRequest(requestId: string): Promise<boolean> {
    const request = await prisma.friendRequest.findUnique({
      where: { id: requestId },
      select: { id: true, status: true, senderId: true },
    });

    if (!request || request.status !== 'PENDING') {
      return false;
    }

    await prisma.friendRequest.delete({
      where: { id: requestId },
    });

    return true;
  },

  async areFriends(userIdA: string, userIdB: string): Promise<boolean> {
    const [low, high] = sortUserIds(userIdA, userIdB);

    const friendship = await prisma.userFriend.findUnique({
      where: { userIdLow_userIdHigh: { userIdLow: low, userIdHigh: high } },
      select: { userIdLow: true },
    });

    return Boolean(friendship);
  },

  async findFriendshipsByUser(
    userId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedFriends> {
    const where: Prisma.UserFriendWhereInput = {
      OR: [{ userIdLow: userId }, { userIdHigh: userId }],
    };

    const [items, total] = await prisma.$transaction([
      prisma.userFriend.findMany({
        where,
        include: userFriendInclude,
        orderBy: [{ createdAt: 'desc' }, { userIdLow: 'asc' }, { userIdHigh: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.userFriend.count({ where }),
    ]);

    return {
      items: items.map((record) => toFriendDto(record, userId)),
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  },

  async deleteFriendship(userIdA: string, userIdB: string): Promise<void> {
    const [low, high] = sortUserIds(userIdA, userIdB);

    await prisma.userFriend.deleteMany({
      where: { userIdLow: low, userIdHigh: high },
    });
  },

  /** Batches the viewer's relationship state for a set of user ids. */
  async findRelationshipsWith(
    viewerId: string,
    userIds: string[],
  ): Promise<{
    friendIds: Set<string>;
    sentPendingIds: Set<string>;
    receivedPendingIds: Set<string>;
  }> {
    if (userIds.length === 0) {
      return {
        friendIds: new Set(),
        sentPendingIds: new Set(),
        receivedPendingIds: new Set(),
      };
    }

    const [friendships, requests] = await prisma.$transaction([
      prisma.userFriend.findMany({
        where: {
          OR: [
            { userIdLow: viewerId, userIdHigh: { in: userIds } },
            { userIdHigh: viewerId, userIdLow: { in: userIds } },
          ],
        },
        select: { userIdLow: true, userIdHigh: true },
      }),
      prisma.friendRequest.findMany({
        where: {
          status: 'PENDING',
          OR: [
            { senderId: viewerId, receiverId: { in: userIds } },
            { receiverId: viewerId, senderId: { in: userIds } },
          ],
        },
        select: { senderId: true, receiverId: true },
      }),
    ]);

    return {
      friendIds: new Set(
        friendships.map((friendship) =>
          friendship.userIdLow === viewerId ? friendship.userIdHigh : friendship.userIdLow,
        ),
      ),
      sentPendingIds: new Set(
        requests
          .filter((request) => request.senderId === viewerId)
          .map((request) => request.receiverId),
      ),
      receivedPendingIds: new Set(
        requests
          .filter((request) => request.receiverId === viewerId)
          .map((request) => request.senderId),
      ),
    };
  },

  async findBlockBetween(userIdA: string, userIdB: string): Promise<boolean> {
    const [direct, reverse] = await prisma.$transaction([
      prisma.userBlock.findUnique({
        where: { blockerId_blockedId: { blockerId: userIdA, blockedId: userIdB } },
        select: { blockerId: true },
      }),
      prisma.userBlock.findUnique({
        where: { blockerId_blockedId: { blockerId: userIdB, blockedId: userIdA } },
        select: { blockerId: true },
      }),
    ]);

    return Boolean(direct || reverse);
  },
};
