import type {
  Badge,
  ChallengeCategory,
  ChallengeProof,
  ChallengeTemplate,
  DailyChallenge,
  Prisma,
  UserBadge,
  UserChallengeCompletion,
} from '@prisma/client';

import { prisma } from '../../infrastructure/database/prisma';
import type {
  BadgeDto,
  DailyChallengeDto,
  ChallengeTemplateDto,
  UserChallengeCompletionDto,
} from './challenges.types';
import type { BadgeDefinition } from './challenges.badges';

type Tx = Prisma.TransactionClient;

const challengeTemplateInclude = {
  category: true,
} as const;

type ChallengeTemplateRecord = ChallengeTemplate & {
  category: ChallengeCategory | null;
};

const dailyChallengeInclude = {
  template: {
    include: { category: true },
  },
} as const;

type DailyChallengeRecord = DailyChallenge & {
  template: ChallengeTemplateRecord;
};

export const userChallengeCompletionInclude = {
  dailyChallenge: {
    include: { template: { include: { category: true } } },
  },
  proof: true,
} as const;

type UserChallengeCompletionRecord = UserChallengeCompletion & {
  dailyChallenge: DailyChallengeRecord;
  proof: ChallengeProof | null;
};

const userBadgeInclude = {
  badge: true,
} as const;

type UserBadgeRecord = UserBadge & {
  badge: Badge;
};

function startOfDayIso(date: Date): string {
  return date.toISOString().split('T')[0];
}

function dateRange(date: string): { gte: Date; lte: Date } {
  const start = new Date(`${date}T00:00:00.000Z`);
  const end = new Date(`${date}T23:59:59.999Z`);
  return { gte: start, lte: end };
}

function toTemplateDto(record: ChallengeTemplateRecord): ChallengeTemplateDto {
  return {
    id: record.id,
    categoryId: record.categoryId ?? null,
    category: record.category
      ? {
          id: record.category.id,
          name: record.category.name,
          slug: record.category.slug,
          description: record.category.description ?? null,
        }
      : null,
    title: record.title,
    description: record.description,
    difficulty: record.difficulty,
    pointsReward: record.pointsReward,
    isActive: record.isActive,
  };
}

function toDailyChallengeDto(record: DailyChallengeRecord): DailyChallengeDto {
  return {
    id: record.id,
    template: toTemplateDto(record.template),
    challengeDate: record.challengeDate.toISOString(),
    displayOrder: record.displayOrder,
  };
}

export function toUserChallengeCompletionDto(
  record: UserChallengeCompletionRecord,
): UserChallengeCompletionDto {
  return {
    id: record.id,
    dailyChallengeId: record.dailyChallengeId,
    userId: record.userId,
    dailyChallenge: toDailyChallengeDto(record.dailyChallenge),
    status: record.status,
    completedAt: record.completedAt.toISOString(),
    proofUrl: record.proof?.fileUrl ?? null,
  };
}

function toBadgeDto(record: Badge): BadgeDto {
  return {
    id: record.id,
    name: record.name,
    description: record.description,
    iconUrl: record.iconUrl ?? null,
    criteriaType: record.criteriaType,
    criteriaValue: record.criteriaValue,
  };
}

function toUserBadgeDto(record: UserBadgeRecord): {
  badge: BadgeDto;
  earnedAt: string;
} {
  return {
    badge: toBadgeDto(record.badge),
    earnedAt: record.earnedAt.toISOString(),
  };
}

export const challengesRepository = {
  async listDailyChallenges(
    tx: Tx,
    date: string,
    page: number,
    limit: number,
  ): Promise<{ items: DailyChallengeDto[]; total: number }> {
    const where: Prisma.DailyChallengeWhereInput = {
      challengeDate: dateRange(date),
    };

    const [items, total] = await Promise.all([
      tx.dailyChallenge.findMany({
        where,
        include: dailyChallengeInclude,
        orderBy: [{ displayOrder: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      tx.dailyChallenge.count({ where }),
    ]);

    return { items: items.map(toDailyChallengeDto), total };
  },

  countDailyChallenges(tx: Tx, date: string): Promise<number> {
    return tx.dailyChallenge.count({
      where: { challengeDate: dateRange(date) },
    });
  },

  async findChallengeCategoryIdsBySlugs(tx: Tx, slugs: string[]): Promise<Map<string, string>> {
    if (slugs.length === 0) {
      return new Map();
    }

    const categories = await tx.challengeCategory.findMany({
      where: { slug: { in: slugs } },
      select: { id: true, slug: true },
    });

    return new Map(categories.map((category) => [category.slug, category.id]));
  },

  async createChallengeTemplate(
    tx: Tx,
    input: {
      categoryId: string | null;
      title: string;
      description: string;
      difficulty: string;
      pointsReward: number;
    },
  ): Promise<string> {
    const template = await tx.challengeTemplate.create({
      data: {
        categoryId: input.categoryId,
        title: input.title,
        description: input.description,
        difficulty: input.difficulty,
        pointsReward: input.pointsReward,
        // Generated templates are one-day content, not reusable static templates.
        isActive: false,
      },
      select: { id: true },
    });

    return template.id;
  },

  async findChallengeTemplates(tx: Tx): Promise<ChallengeTemplateDto[]> {
    const records = await tx.challengeTemplate.findMany({
      include: challengeTemplateInclude,
      orderBy: [{ pointsReward: 'desc' }, { id: 'asc' }],
    });
    return records.map(toTemplateDto);
  },

  async findActiveChallengeTemplates(tx: Tx): Promise<ChallengeTemplateDto[]> {
    const records = await tx.challengeTemplate.findMany({
      where: { isActive: true },
      include: challengeTemplateInclude,
      orderBy: [{ pointsReward: 'desc' }, { id: 'asc' }],
    });
    return records.map(toTemplateDto);
  },

  async findDailyChallengeById(tx: Tx, id: string): Promise<DailyChallengeDto | null> {
    const record = await tx.dailyChallenge.findUnique({
      where: { id },
      include: dailyChallengeInclude,
    });
    if (!record) {
      return null;
    }
    return toDailyChallengeDto(record);
  },

  async createDailyChallenge(
    tx: Tx,
    templateId: string,
    challengeDate: Date,
    displayOrder: number,
  ): Promise<DailyChallengeDto> {
    const record = await tx.dailyChallenge.create({
      data: {
        templateId,
        challengeDate,
        displayOrder,
      },
      include: dailyChallengeInclude,
    });
    return toDailyChallengeDto(record);
  },

  async findUserCompletion(
    tx: Tx,
    userId: string,
    dailyChallengeId: string,
  ): Promise<UserChallengeCompletionDto | null> {
    const record = await tx.userChallengeCompletion.findUnique({
      where: { userId_dailyChallengeId: { userId, dailyChallengeId } },
      include: userChallengeCompletionInclude,
    });
    if (!record) {
      return null;
    }
    return toUserChallengeCompletionDto(record);
  },
  async createCompletion(
    tx: Tx,
    userId: string,
    dailyChallengeId: string,
  ): Promise<UserChallengeCompletionDto> {
    const record = await tx.userChallengeCompletion.create({
      data: {
        userId,
        dailyChallengeId,
        status: 'COMPLETED',
        completedAt: new Date(),
      },
      include: userChallengeCompletionInclude,
    });
    return toUserChallengeCompletionDto(record);
  },

  async upsertChallengeProof(tx: Tx, completionId: string, fileUrl: string): Promise<void> {
    await tx.challengeProof.upsert({
      where: { completionId },
      update: { fileUrl },
      create: { completionId, fileUrl },
    });
  },

  async createPointTransaction(
    tx: Tx,
    data: {
      userId: string;
      points: number;
      transactionType: 'CHALLENGE_COMPLETED' | 'BADGE_REWARD' | 'ADMIN_ADJUSTMENT';
      referenceType?: string | null;
      referenceId?: string | null;
      idempotencyKey: string;
    },
  ): Promise<void> {
    await tx.pointTransaction.create({
      data: {
        userId: data.userId,
        points: data.points,
        transactionType: data.transactionType,
        referenceType: data.referenceType ?? null,
        referenceId: data.referenceId ?? null,
        idempotencyKey: data.idempotencyKey,
      },
    });
  },

  async findUserPoints(tx: Tx, userId: string) {
    return tx.userPoints.findUnique({ where: { userId } });
  },

  async upsertUserPoints(tx: Tx, userId: string, points: number): Promise<void> {
    await tx.userPoints.upsert({
      where: { userId },
      create: { userId, totalPoints: points, currentLevel: 1 },
      update: { totalPoints: { increment: points } },
    });
  },

  async setUserPointsTotal(tx: Tx, userId: string, totalPoints: number): Promise<void> {
    await tx.userPoints.upsert({
      where: { userId },
      create: { userId, totalPoints: Math.max(0, totalPoints), currentLevel: 1 },
      update: { totalPoints: Math.max(0, totalPoints) },
    });
  },

  async findUserStreak(tx: Tx, userId: string) {
    return tx.userStreak.findUnique({ where: { userId } });
  },

  async upsertUserStreak(tx: Tx, userId: string, activityDate: Date): Promise<void> {
    const activityDay = startOfDayIso(activityDate);
    const existing = await tx.userStreak.findUnique({ where: { userId } });

    if (!existing) {
      await tx.userStreak.create({
        data: {
          userId,
          currentStreak: 1,
          longestStreak: 1,
          lastActivityDate: activityDate,
        },
      });
      return;
    }

    const lastDay = existing.lastActivityDate ? startOfDayIso(existing.lastActivityDate) : null;
    const yesterday = new Date(activityDate);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    const yesterdayStr = startOfDayIso(yesterday);

    let currentStreak = existing.currentStreak;
    if (lastDay === activityDay) {
      // Same day activity; streak unchanged.
    } else if (lastDay === yesterdayStr) {
      currentStreak += 1;
    } else {
      currentStreak = 1;
    }

    await tx.userStreak.update({
      where: { userId },
      data: {
        currentStreak,
        longestStreak: Math.max(existing.longestStreak, currentStreak),
        lastActivityDate: activityDate,
      },
    });
  },

  async recomputeStreak(tx: Tx, userId: string): Promise<void> {
    const completions = await tx.userChallengeCompletion.findMany({
      where: { userId, status: 'COMPLETED' },
      select: { completedAt: true },
    });

    const days = [
      ...new Set(completions.map((completion) => startOfDayIso(completion.completedAt))),
    ].sort();

    let currentStreak = 0;
    let longestStreak = 0;
    let run = 0;
    let previous: string | null = null;

    for (const day of days) {
      if (previous === null) {
        run = 1;
      } else {
        const prevDate = new Date(previous);
        prevDate.setUTCDate(prevDate.getUTCDate() + 1);
        run = startOfDayIso(prevDate) === day ? run + 1 : 1;
      }
      longestStreak = Math.max(longestStreak, run);
      previous = day;
    }

    if (days.length > 0) {
      const latestDay = days[days.length - 1];
      const today = startOfDayIso(new Date());
      const yesterday = new Date(`${today}T00:00:00.000Z`);
      yesterday.setUTCDate(yesterday.getUTCDate() - 1);

      // A streak only survives while the latest completion is today or yesterday.
      if (latestDay === today || latestDay === startOfDayIso(yesterday)) {
        const cursor = new Date(`${latestDay}T00:00:00.000Z`);
        currentStreak = 0;
        while (days.includes(startOfDayIso(cursor))) {
          currentStreak += 1;
          cursor.setUTCDate(cursor.getUTCDate() - 1);
        }
      }
    }

    const lastActivityDate = days.length > 0 ? new Date(days[days.length - 1]) : null;

    await tx.userStreak.upsert({
      where: { userId },
      create: {
        userId,
        currentStreak,
        longestStreak,
        lastActivityDate,
      },
      update: {
        currentStreak,
        longestStreak,
        lastActivityDate,
      },
    });
  },

  async listUserChallengeCompletions(
    tx: Tx,
    userId: string,
    page: number,
    limit: number,
  ): Promise<{ items: UserChallengeCompletionDto[]; total: number }> {
    const where: Prisma.UserChallengeCompletionWhereInput = { userId };

    const [items, total] = await Promise.all([
      tx.userChallengeCompletion.findMany({
        where,
        include: userChallengeCompletionInclude,
        orderBy: [{ completedAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      tx.userChallengeCompletion.count({ where }),
    ]);

    return { items: items.map(toUserChallengeCompletionDto), total };
  },

  /**
   * Keeps the stored catalog in step with the code catalog. Badges are keyed by
   * their unique name, so this is safe to run on every award check.
   */
  async syncBadgeCatalog(tx: Tx, catalog: BadgeDefinition[]): Promise<void> {
    const existing = await tx.badge.findMany({
      where: { name: { in: catalog.map((badge) => badge.name) } },
    });
    const byName = new Map(existing.map((badge) => [badge.name, badge]));

    const missing = catalog.filter((badge) => !byName.has(badge.name));
    if (missing.length > 0) {
      await tx.badge.createMany({ data: missing });
    }

    for (const badge of catalog) {
      const current = byName.get(badge.name);
      if (
        current &&
        (current.criteriaType !== badge.criteriaType ||
          current.criteriaValue !== badge.criteriaValue ||
          current.description !== badge.description)
      ) {
        await tx.badge.update({
          where: { id: current.id },
          data: {
            criteriaType: badge.criteriaType,
            criteriaValue: badge.criteriaValue,
            description: badge.description,
          },
        });
      }
    }
  },

  /**
   * Grants the named badges, skipping ones the user already owns. Returns the
   * ids that were newly granted so the caller can notify about them.
   */
  async grantBadgesByNames(tx: Tx, userId: string, names: string[]): Promise<string[]> {
    if (names.length === 0) {
      return [];
    }

    const badges = await tx.badge.findMany({
      where: { name: { in: names } },
      select: { id: true },
    });

    if (badges.length === 0) {
      return [];
    }

    const owned = await tx.userBadge.findMany({
      where: { userId, badgeId: { in: badges.map((badge) => badge.id) } },
      select: { badgeId: true },
    });
    const ownedIds = new Set(owned.map((row) => row.badgeId));
    const newIds = badges.map((badge) => badge.id).filter((id) => !ownedIds.has(id));

    if (newIds.length > 0) {
      await tx.userBadge.createMany({
        data: newIds.map((badgeId) => ({ userId, badgeId })),
        skipDuplicates: true,
      });
    }

    return newIds;
  },

  async findBadgesByIds(tx: Tx, ids: string[]): Promise<BadgeDto[]> {
    if (ids.length === 0) {
      return [];
    }

    const records = await tx.badge.findMany({
      where: { id: { in: ids } },
      orderBy: [{ criteriaValue: 'asc' }],
    });
    return records.map(toBadgeDto);
  },

  async listBadges(tx: Tx): Promise<BadgeDto[]> {
    const records = await tx.badge.findMany({
      orderBy: [{ criteriaValue: 'asc' }, { name: 'asc' }],
    });
    return records.map(toBadgeDto);
  },

  async listUserBadges(tx: Tx, userId: string): Promise<{ badge: BadgeDto; earnedAt: string }[]> {
    const records = await tx.userBadge.findMany({
      where: { userId },
      include: userBadgeInclude,
      orderBy: [{ earnedAt: 'desc' }],
    });
    return records.map(toUserBadgeDto);
  },

  async revokeCompletion(tx: Tx, userId: string, dailyChallengeId: string): Promise<void> {
    await tx.userChallengeCompletion.updateMany({
      where: { userId, dailyChallengeId, status: 'COMPLETED' },
      data: { status: 'REVOKED' },
    });
    await tx.pointTransaction.deleteMany({
      where: {
        userId,
        idempotencyKey: `challenge:${userId}:${dailyChallengeId}`,
      },
    });
  },
};
