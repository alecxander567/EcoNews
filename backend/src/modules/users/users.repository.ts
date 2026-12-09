import type { Prisma } from '@prisma/client';

import { prisma } from '../../infrastructure/database/prisma';
import type {
  PaginatedPublicProfileRecords,
  PublicProfileRecord,
  UserIdentityRecord,
} from './users.types';

type UserWithProfileRecord = Prisma.UserGetPayload<{ include: { profile: true } }>;

function toPublicProfileRecord(user: UserWithProfileRecord): PublicProfileRecord | null {
  if (!user.profile) {
    return null;
  }

  return {
    id: user.id,
    username: user.profile.username,
    displayName: user.profile.displayName,
    bio: user.profile.bio,
    avatarUrl: user.profile.avatarUrl,
    location: user.profile.location,
    websiteUrl: user.profile.websiteUrl,
    createdAt: user.createdAt,
  };
}

export const userIdentityInclude = {
  profile: true,
  settings: true,
  roles: true,
} as const;

export interface CreateIdentityInput {
  email: string;
  passwordHash: string;
  username: string;
  displayName: string;
}

export const usersRepository = {
  findIdentityByEmail(email: string): Promise<UserIdentityRecord | null> {
    return prisma.user.findUnique({
      where: { email },
      include: userIdentityInclude,
    });
  },

  findIdentityById(userId: string): Promise<UserIdentityRecord | null> {
    return prisma.user.findUnique({
      where: { id: userId },
      include: userIdentityInclude,
    });
  },

  findIdentityByUsername(username: string): Promise<UserIdentityRecord | null> {
    return prisma.user.findFirst({
      where: { profile: { username } },
      include: userIdentityInclude,
    });
  },

  async findPublicProfile(userId: string): Promise<PublicProfileRecord | null> {
    const profile = await prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true },
    });

    if (!profile || profile.accountStatus !== 'ACTIVE') {
      return null;
    }

    return toPublicProfileRecord(profile);
  },

  /**
   * Searches active public profiles by username or display name. The viewer and
   * any user involved in a block with the viewer are excluded.
   */
  async searchPublicProfiles(
    viewerId: string,
    search: string,
    page: number,
    limit: number,
  ): Promise<PaginatedPublicProfileRecords> {
    const where: Prisma.UserWhereInput = {
      accountStatus: 'ACTIVE',
      id: { not: viewerId },
      profile: {
        is: {
          OR: [
            { username: { contains: search, mode: 'insensitive' } },
            { displayName: { contains: search, mode: 'insensitive' } },
          ],
        },
      },
      NOT: {
        OR: [
          { blockedUsers: { some: { blockedId: viewerId } } },
          { blockedByUsers: { some: { blockerId: viewerId } } },
        ],
      },
    };

    const [users, total] = await prisma.$transaction([
      prisma.user.findMany({
        where,
        include: { profile: true },
        orderBy: { profile: { username: 'asc' } },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.user.count({ where }),
    ]);

    return {
      items: users.flatMap((user) => {
        const record = toPublicProfileRecord(user);
        return record ? [record] : [];
      }),
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  },

  async updateProfile(
    userId: string,
    data: {
      displayName?: string;
      bio?: string | null;
      location?: string | null;
      websiteUrl?: string | null;
    },
  ): Promise<PublicProfileRecord> {
    const updated = await prisma.userProfile.update({
      where: { userId },
      data: {
        displayName: data.displayName,
        bio: data.bio,
        location: data.location,
        websiteUrl: data.websiteUrl,
      },
      include: { user: { select: { id: true, createdAt: true } } },
    });

    return {
      id: updated.user.id,
      username: updated.username,
      displayName: updated.displayName,
      bio: updated.bio,
      avatarUrl: updated.avatarUrl,
      location: updated.location,
      websiteUrl: updated.websiteUrl,
      createdAt: updated.user.createdAt,
    };
  },

  async updateAvatar(userId: string, avatarUrl: string): Promise<PublicProfileRecord> {
    const updated = await prisma.userProfile.update({
      where: { userId },
      data: { avatarUrl },
      include: { user: { select: { id: true, createdAt: true } } },
    });

    return {
      id: updated.user.id,
      username: updated.username,
      displayName: updated.displayName,
      bio: updated.bio,
      avatarUrl: updated.avatarUrl,
      location: updated.location,
      websiteUrl: updated.websiteUrl,
      createdAt: updated.user.createdAt,
    };
  },

  createIdentity(input: CreateIdentityInput): Promise<UserIdentityRecord> {
    return prisma.user.create({
      data: {
        email: input.email,
        passwordHash: input.passwordHash,
        profile: {
          create: {
            username: input.username,
            displayName: input.displayName,
          },
        },
        settings: { create: {} },
        roles: { create: [{ role: 'USER' }] },
      },
      include: userIdentityInclude,
    });
  },
};
