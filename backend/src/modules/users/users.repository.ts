import { prisma } from '../../infrastructure/database/prisma';
import type { UserIdentityRecord } from './users.types';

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
