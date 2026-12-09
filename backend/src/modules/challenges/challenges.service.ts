import { Prisma } from '@prisma/client';

import { getWeatherProvider } from '../../infrastructure/weather';
import { logger } from '../../infrastructure/logging/logger';
import { HttpError } from '../../shared/errors/http-error';
import { notificationsRepository } from '../notifications/notifications.repository';
import { notificationsService } from '../notifications/notifications.service';
import {
  challengesRepository,
  toUserChallengeCompletionDto,
  userChallengeCompletionInclude,
} from './challenges.repository';
import { generateAiChallenges } from './challenges.ai';
import {
  POINT_BADGE_CATALOG,
  badgesEarnedAt,
  badgeProgressPercent,
  nextBadgeFor,
} from './challenges.badges';
import { buildWeatherChallenges } from './challenges.weather';
import { prisma } from '../../infrastructure/database/prisma';
import type {
  BadgeDto,
  BadgeProgressDto,
  ChallengeCompletionResult,
  DailyChallengeDto,
  GamificationProfileDto,
  PaginatedDailyChallenges,
  PaginatedUserChallengeCompletions,
  UserPointsDto,
  UserStreakDto,
} from './challenges.types';
import type { PaginationQueryInput } from './challenges.validation';

function notFound(message: string, code: string): HttpError {
  return new HttpError(404, message, code);
}

function conflict(message: string, code: string): HttpError {
  return new HttpError(409, message, code);
}

/**
 * One "challenges are ready" notification per active user per day. Generation
 * can run from a request, the scheduler, or a retry, so the dedupe key keeps it
 * idempotent and only users still missing the row are written.
 *
 * Returns how many users were missing it when the fan-out started.
 */
async function ensureDailyChallengesNotified(date: string): Promise<number> {
  const dedupePrefix = `challenge_available:${date}:`;
  const [activeUserIds, notifiedUserIds] = await Promise.all([
    notificationsRepository.findActiveUserIds(),
    notificationsRepository.findUserIdsWithDedupeKeyPrefix(dedupePrefix),
  ]);

  if (activeUserIds.length === 0) {
    return 0;
  }

  const notified = new Set(notifiedUserIds);
  const missing = activeUserIds.filter((userId) => !notified.has(userId));

  if (missing.length === 0) {
    return 0;
  }

  await notificationsService.notifyMany(
    missing.map((userId) => ({
      userId,
      type: 'CHALLENGE_AVAILABLE' as const,
      referenceType: 'DAILY_CHALLENGE',
      referenceId: null,
      dedupeKey: `${dedupePrefix}${userId}`,
    })),
  );

  logger.info('Daily challenge notifications backfilled', {
    date,
    recipients: missing.length,
  });

  return missing.length;
}

function todayDateString(): string {
  return new Date().toISOString().split('T')[0];
}

/**
 * Grants every point badge the user has reached and returns the new ones. Runs
 * inside the caller's transaction so a point change and its badge commit
 * together. Badges are never revoked, so a later refund keeps them earned.
 */
async function awardPointBadges(
  tx: Prisma.TransactionClient,
  userId: string,
  totalPoints: number,
): Promise<BadgeDto[]> {
  await challengesRepository.syncBadgeCatalog(tx, POINT_BADGE_CATALOG);

  const earnedNames = badgesEarnedAt(totalPoints).map((badge) => badge.name);
  const newIds = await challengesRepository.grantBadgesByNames(tx, userId, earnedNames);

  return challengesRepository.findBadgesByIds(tx, newIds);
}

function isRetryableWriteConflict(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === 'P2002' || error.code === 'P2034')
  );
}

export const challengesService = {
  async listDailyChallenges(input: PaginationQueryInput): Promise<PaginatedDailyChallenges> {
    const date = input.date ?? todayDateString();
    let result = await challengesRepository.listDailyChallenges(
      prisma,
      date,
      input.page,
      input.limit,
    );

    // There is no scheduler yet, so the first request for today lazily creates
    // the shared selection. Generation is idempotent for concurrent requests.
    if (result.total === 0 && date === todayDateString()) {
      await challengesService.generateDailySelection(date);
      result = await challengesRepository.listDailyChallenges(
        prisma,
        date,
        input.page,
        input.limit,
      );
    }

    return {
      items: result.items,
      page: input.page,
      limit: input.limit,
      total: result.total,
      totalPages: Math.max(1, Math.ceil(result.total / input.limit)),
    };
  },

  /**
   * Generates the shared selection from the day's weather. The weather call
   * happens before the transaction; template and daily-challenge writes commit
   * together so a concurrent loser rolls back cleanly.
   */
  async generateDailySelection(date?: string): Promise<DailyChallengeDto[]> {
    const targetDate = date ?? todayDateString();

    if ((await challengesRepository.countDailyChallenges(prisma, targetDate)) > 0) {
      return [];
    }

    const weather = await getWeatherProvider().fetchDaily(targetDate);
    const aiPlans = await generateAiChallenges({ date: targetDate, weather });
    const plans = aiPlans ?? (weather ? buildWeatherChallenges(weather, targetDate) : null);

    if (!plans) {
      logger.warn('Daily challenge generation skipped: AI and weather are unavailable', {
        date: targetDate,
      });
      return [];
    }

    if (!aiPlans) {
      logger.debug('Using deterministic challenge fallback', { date: targetDate });
    }

    const dateStart = new Date(`${targetDate}T00:00:00.000Z`);
    let created: DailyChallengeDto[];

    try {
      created = await prisma.$transaction(async (tx) => {
        // Another request may have generated this date while we fetched weather.
        if ((await challengesRepository.countDailyChallenges(tx, targetDate)) > 0) {
          return [];
        }

        const categoryIds = await challengesRepository.findChallengeCategoryIdsBySlugs(tx, [
          ...new Set(plans.map((plan) => plan.categorySlug)),
        ]);
        const rows: DailyChallengeDto[] = [];

        for (const [index, plan] of plans.entries()) {
          const templateId = await challengesRepository.createChallengeTemplate(tx, {
            categoryId: categoryIds.get(plan.categorySlug) ?? null,
            title: plan.title,
            description: plan.description,
            difficulty: plan.difficulty,
            pointsReward: plan.pointsReward,
          });
          rows.push(
            await challengesRepository.createDailyChallenge(tx, templateId, dateStart, index + 1),
          );
        }

        return rows;
      });
    } catch (error) {
      if (isRetryableWriteConflict(error)) {
        // Another request generated this date first; its rows are authoritative.
        return [];
      }
      throw error;
    }

    if (created.length > 0) {
      await ensureDailyChallengesNotified(targetDate);
    }

    return created;
  },

  /**
   * Retries the daily "challenges are ready" fan-out after a partial failure.
   * The dedupe key makes this safe to call on every scheduler tick: only active
   * users still missing the notification are written.
   */
  async ensureDailyChallengesAvailable(date?: string): Promise<number> {
    const targetDate = date ?? todayDateString();

    if ((await challengesRepository.countDailyChallenges(prisma, targetDate)) === 0) {
      return 0;
    }

    return ensureDailyChallengesNotified(targetDate);
  },
  async completeChallenge(
    dailyChallengeId: string,
    userId: string,
    proofUrl: string | null,
  ): Promise<ChallengeCompletionResult> {
    const dailyChallenge = await prisma.dailyChallenge.findUnique({
      where: { id: dailyChallengeId },
      include: { template: true },
    });

    if (!dailyChallenge) {
      throw notFound('Daily challenge not found.', 'DAILY_CHALLENGE_NOT_FOUND');
    }

    const existing = await challengesRepository.findUserCompletion(
      prisma,
      userId,
      dailyChallengeId,
    );

    if (existing && existing.status !== 'REVOKED') {
      // Idempotent: a completion already exists for this user and challenge.
      return { completion: existing, pointsAwarded: 0, alreadyCompleted: true, badgesEarned: [] };
    }

    try {
      const result = await prisma.$transaction(async (tx) => {
        // Re-check inside the transaction so concurrent completes cannot double-reward.
        const claimed = await challengesRepository.findUserCompletion(tx, userId, dailyChallengeId);
        if (claimed && claimed.status !== 'REVOKED') {
          return {
            completion: claimed,
            pointsAwarded: 0,
            alreadyCompleted: true,
            badgesEarned: [] as BadgeDto[],
          };
        }

        const completion = claimed
          ? toUserChallengeCompletionDto(
              await tx.userChallengeCompletion.update({
                where: { id: claimed.id },
                data: { status: 'COMPLETED', completedAt: new Date() },
                include: userChallengeCompletionInclude,
              }),
            )
          : await challengesRepository.createCompletion(tx, userId, dailyChallengeId);

        if (proofUrl) {
          await challengesRepository.upsertChallengeProof(tx, completion.id, proofUrl);
        }

        const points = dailyChallenge.template.pointsReward;
        const idempotencyKey = `challenge:${userId}:${dailyChallengeId}`;

        await challengesRepository.createPointTransaction(tx, {
          userId,
          points,
          transactionType: 'CHALLENGE_COMPLETED',
          referenceType: 'DAILY_CHALLENGE_COMPLETION',
          referenceId: completion.id,
          idempotencyKey,
        });

        await challengesRepository.upsertUserPoints(tx, userId, points);
        await challengesRepository.upsertUserStreak(tx, userId, new Date());

        const pointsRecord = await challengesRepository.findUserPoints(tx, userId);
        const badgesEarned = await awardPointBadges(
          tx,
          userId,
          pointsRecord?.totalPoints ?? points,
        );

        return {
          completion,
          pointsAwarded: points,
          alreadyCompleted: false,
          badgesEarned,
        };
      });

      if (!result.alreadyCompleted) {
        await notificationsService.notify({
          userId,
          type: 'CHALLENGE_COMPLETED',
          referenceType: 'DAILY_CHALLENGE',
          referenceId: dailyChallengeId,
          dedupeKey: `challenge_completed:${result.completion.id}`,
        });
      }

      for (const badge of result.badgesEarned) {
        await notificationsService.notifyBadgeEarned(userId, badge.id);
      }

      return result;
    } catch (error) {
      if (isRetryableWriteConflict(error)) {
        // A concurrent retry committed first; report the stored completion so
        // the caller still receives an idempotent success response.
        const duplicate = await challengesRepository.findUserCompletion(
          prisma,
          userId,
          dailyChallengeId,
        );
        if (duplicate && duplicate.status !== 'REVOKED') {
          return {
            completion: duplicate,
            pointsAwarded: 0,
            alreadyCompleted: true,
            badgesEarned: [],
          };
        }
      }
      throw error;
    }
  },
  async revokeChallengeCompletion(
    dailyChallengeId: string,
    userId: string,
  ): Promise<{ revoked: boolean }> {
    const completion = await challengesRepository.findUserCompletion(
      prisma,
      userId,
      dailyChallengeId,
    );

    if (!completion || completion.status === 'REVOKED') {
      throw notFound(
        'Challenge completion not found or already revoked.',
        'CHALLENGE_COMPLETION_NOT_FOUND',
      );
    }

    await prisma.$transaction(async (tx) => {
      await challengesRepository.revokeCompletion(tx, userId, dailyChallengeId);

      // Point totals are derived from point transactions and cannot go negative.
      const aggregate = await tx.pointTransaction.aggregate({
        where: { userId },
        _sum: { points: true },
      });
      const totalPoints = aggregate._sum.points ?? 0;
      await challengesRepository.setUserPointsTotal(tx, userId, totalPoints);

      await challengesRepository.recomputeStreak(tx, userId);
    });

    return { revoked: true };
  },

  async getGamificationProfile(userId: string): Promise<GamificationProfileDto> {
    // Points may predate the badge catalog, so reconcile once before reading.
    const currentPoints = await challengesRepository.findUserPoints(prisma, userId);
    if (currentPoints && currentPoints.totalPoints > 0) {
      await prisma.$transaction(async (tx) => {
        await awardPointBadges(tx, userId, currentPoints.totalPoints);
      });
    }

    const [pointsRecord, streakRecord, badges, completions] = await Promise.all([
      challengesRepository.findUserPoints(prisma, userId),
      challengesRepository.findUserStreak(prisma, userId),
      challengesRepository.listUserBadges(prisma, userId),
      challengesRepository.listUserChallengeCompletions(prisma, userId, 1, 20),
    ]);

    const points: UserPointsDto = pointsRecord
      ? {
          userId: pointsRecord.userId,
          totalPoints: pointsRecord.totalPoints,
          currentLevel: pointsRecord.currentLevel,
        }
      : { userId, totalPoints: 0, currentLevel: 1 };

    const streak: UserStreakDto = streakRecord
      ? {
          userId: streakRecord.userId,
          currentStreak: streakRecord.currentStreak,
          longestStreak: streakRecord.longestStreak,
          lastActivityDate: streakRecord.lastActivityDate
            ? streakRecord.lastActivityDate.toISOString()
            : null,
        }
      : { userId, currentStreak: 0, longestStreak: 0, lastActivityDate: null };

    const earnedAt = new Map(badges.map((entry) => [entry.badge.id, entry.earnedAt]));
    const nextThresholdValue = nextBadgeFor(points.totalPoints)?.criteriaValue ?? null;
    const allBadges = await challengesService.listBadgeProgress(
      userId,
      points.totalPoints,
      earnedAt,
    );

    return {
      points,
      streak,
      badges,
      allBadges,
      nextBadge:
        nextThresholdValue === null
          ? null
          : (allBadges.find((badge) => badge.criteriaValue === nextThresholdValue) ?? null),
      completions: completions.items,
    };
  },

  /** Every catalog badge with the viewer's earned date and progress. */
  async listBadgeProgress(
    userId: string,
    totalPoints: number,
    knownEarnedAt?: Map<string, string>,
  ): Promise<BadgeProgressDto[]> {
    const stored = await challengesRepository.listBadges(prisma);
    const earned =
      knownEarnedAt ??
      new Map(
        (await challengesRepository.listUserBadges(prisma, userId)).map((entry) => [
          entry.badge.id,
          entry.earnedAt,
        ]),
      );

    return stored.map((badge) => ({
      ...badge,
      earnedAt: earned.get(badge.id) ?? null,
      progressPercent: badgeProgressPercent(totalPoints, badge.criteriaValue),
    }));
  },

  async listBadges(userId: string): Promise<BadgeProgressDto[]> {
    const pointsRecord = await challengesRepository.findUserPoints(prisma, userId);
    const totalPoints = pointsRecord?.totalPoints ?? 0;

    // Keep stored rows in step with the catalog even for freshly seeded data.
    await prisma.$transaction(async (tx) => {
      await challengesRepository.syncBadgeCatalog(tx, POINT_BADGE_CATALOG);
      await awardPointBadges(tx, userId, totalPoints);
    });

    // The repository returns the catalog lowest threshold first.
    return challengesService.listBadgeProgress(userId, totalPoints);
  },

  async listUserChallengeCompletions(
    userId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedUserChallengeCompletions> {
    const { items, total } = await challengesRepository.listUserChallengeCompletions(
      prisma,
      userId,
      page,
      limit,
    );

    return {
      items,
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  },
};
