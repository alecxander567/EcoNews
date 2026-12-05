import { Prisma } from '@prisma/client';

import { HttpError } from '../../shared/errors/http-error';
import { notificationsRepository } from '../notifications/notifications.repository';
import { notificationsService } from '../notifications/notifications.service';
import {
  challengesRepository,
  toUserChallengeCompletionDto,
  userChallengeCompletionInclude,
} from './challenges.repository';
import { prisma } from '../../infrastructure/database/prisma';
import type {
  ChallengeCompletionResult,
  ChallengeTemplateDto,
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

const DAILY_CHALLENGE_COUNT = 5;

/**
 * One "challenges are ready" notification per user per day. Generation can run
 * from a request or a future scheduler, so the dedupe key keeps it idempotent.
 */
async function notifyDailyChallengesAvailable(date: string): Promise<void> {
  const userIds = await notificationsRepository.findActiveUserIds();

  await notificationsService.notifyMany(
    userIds.map((userId) => ({
      userId,
      type: 'CHALLENGE_AVAILABLE' as const,
      referenceType: 'DAILY_CHALLENGE',
      referenceId: null,
      dedupeKey: `challenge_available:${date}:${userId}`,
    })),
  );
}

function todayDateString(): string {
  return new Date().toISOString().split('T')[0];
}

function isRetryableWriteConflict(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === 'P2002' || error.code === 'P2034')
  );
}

function dateSeed(value: string): number {
  let hash = 2_166_136_261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return hash >>> 0;
}

/**
 * Picks a stable, date-specific subset when there are more templates than a
 * single day needs. Every user receives the same selection, and regenerating
 * the same date cannot change it.
 */
function selectDailyTemplates(
  templates: ChallengeTemplateDto[],
  date: string,
): ChallengeTemplateDto[] {
  if (templates.length <= DAILY_CHALLENGE_COUNT) {
    return templates;
  }

  const selectedIds = new Set(
    [...templates]
      .sort((left, right) => {
        const difference = dateSeed(`${date}:${left.id}`) - dateSeed(`${date}:${right.id}`);
        return difference !== 0 ? difference : left.id.localeCompare(right.id);
      })
      .slice(0, DAILY_CHALLENGE_COUNT)
      .map((template) => template.id),
  );

  return templates.filter((template) => selectedIds.has(template.id));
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

  async generateDailySelection(date?: string): Promise<DailyChallengeDto[]> {
    const targetDate = date ?? todayDateString();
    const dateStart = new Date(`${targetDate}T00:00:00.000Z`);
    const dateEnd = new Date(`${targetDate}T23:59:59.999Z`);

    const templates = await challengesRepository.findActiveChallengeTemplates(prisma);
    const selected = selectDailyTemplates(templates, targetDate);

    const existing = await prisma.dailyChallenge.findMany({
      where: {
        challengeDate: { gte: dateStart, lte: dateEnd },
      },
      select: { templateId: true, displayOrder: true },
    });

    const existingTemplateIds = new Set(existing.map((item) => item.templateId));
    const maxOrder = existing.reduce((max, item) => Math.max(max, item.displayOrder), 0);

    const created: DailyChallengeDto[] = [];
    let order = maxOrder;

    try {
      await prisma.$transaction(async (tx) => {
        for (const template of selected) {
          if (existingTemplateIds.has(template.id)) {
            continue;
          }
          order += 1;
          const dailyChallenge = await challengesRepository.createDailyChallenge(
            tx,
            template.id,
            dateStart,
            order,
          );
          created.push(dailyChallenge);
        }
      });
    } catch (error) {
      if (isRetryableWriteConflict(error)) {
        // Another request generated this date first; its rows are authoritative.
        return [];
      }
      throw error;
    }

    if (created.length > 0) {
      await notifyDailyChallengesAvailable(targetDate);
    }

    return created;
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
      return { completion: existing, pointsAwarded: 0, alreadyCompleted: true };
    }

    try {
      const result = await prisma.$transaction(async (tx) => {
        // Re-check inside the transaction so concurrent completes cannot double-reward.
        const claimed = await challengesRepository.findUserCompletion(tx, userId, dailyChallengeId);
        if (claimed && claimed.status !== 'REVOKED') {
          return { completion: claimed, pointsAwarded: 0, alreadyCompleted: true };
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

        return {
          completion,
          pointsAwarded: points,
          alreadyCompleted: false,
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
          return { completion: duplicate, pointsAwarded: 0, alreadyCompleted: true };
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

    return {
      points,
      streak,
      badges,
      completions: completions.items,
    };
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
