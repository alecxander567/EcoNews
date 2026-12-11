import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { env } from '../src/config/env';
import { resetAiTextGenerator, setAiTextGenerator } from '../src/infrastructure/ai';
import { resetWeatherProvider, setWeatherProvider } from '../src/infrastructure/weather';
import {
  isPastGenerationHour,
  runDailyChallengeGeneration,
  utcDateString,
} from '../src/scheduler/daily-challenge.scheduler';
import { prisma, resetDatabase } from './helpers/database';
import { signUp } from './helpers/http';

function todayIso(): string {
  return new Date().toISOString().split('T')[0];
}

function atUtcHour(hour: number): Date {
  const date = new Date(`${todayIso()}T00:00:00.000Z`);
  date.setUTCHours(hour, 0, 0, 0);
  return date;
}

async function seedChallengeCategories(): Promise<void> {
  await prisma.challengeCategory.createMany({
    data: [
      { name: 'Climate Action', slug: 'climate-action' },
      { name: 'Waste Reduction', slug: 'waste-reduction' },
      { name: 'Biodiversity', slug: 'biodiversity' },
      { name: 'Sustainable Living', slug: 'sustainable-living' },
    ],
  });
}

beforeEach(async () => {
  await resetDatabase();
  await seedChallengeCategories();
  setWeatherProvider({
    name: 'test-weather',
    isConfigured: () => true,
    fetchDaily: async (date) => ({
      date,
      temperatureMaxC: 22,
      temperatureMinC: 14,
      precipitationProbabilityMax: 10,
      weatherCode: 1,
      windSpeedMaxKmh: 12,
      uvIndexMax: 4,
    }),
  });
  setAiTextGenerator({
    name: 'test-ai',
    isConfigured: () => false,
    generateText: async () => '',
    generateGroundedText: async () => ({ status: 'failure', reason: 'not_configured' }),
  });
});

afterEach(() => {
  resetWeatherProvider();
  resetAiTextGenerator();
});

describe('daily challenge scheduler', () => {
  it('knows when the generation hour has passed', () => {
    expect(isPastGenerationHour(atUtcHour(5), 6)).toBe(false);
    expect(isPastGenerationHour(atUtcHour(6), 6)).toBe(true);
    expect(isPastGenerationHour(atUtcHour(23), 6)).toBe(true);
  });

  it('uses the UTC calendar date', () => {
    expect(utcDateString(new Date('2026-12-07T23:59:59.000Z'))).toBe('2026-12-07');
    expect(utcDateString(new Date('2026-12-08T00:00:00.000Z'))).toBe('2026-12-08');
  });

  it('generates the daily selection and notifies each user once', async () => {
    const response = await signUp({
      email: 'scheduled@example.com',
      username: 'scheduled_user',
      displayName: 'Scheduled User',
    });
    expect(response.status).toBe(201);
    const userId = response.body.data.user.id as string;

    const now = atUtcHour(env.CHALLENGE_GENERATION_HOUR_UTC);

    const first = await runDailyChallengeGeneration(now);
    expect(first).toBe(true);
    expect(await prisma.dailyChallenge.count()).toBe(5);

    const notificationFilter = {
      userId,
      notificationType: 'CHALLENGE_AVAILABLE' as const,
    };
    expect(await prisma.notification.count({ where: notificationFilter })).toBe(1);

    const second = await runDailyChallengeGeneration(now);
    expect(second).toBe(false);
    expect(await prisma.notification.count({ where: notificationFilter })).toBe(1);
  });

  it('backfills a missing challenge notification when the day already exists', async () => {
    const response = await signUp({
      email: 'healed@example.com',
      username: 'healed_user',
      displayName: 'Healed User',
    });
    expect(response.status).toBe(201);
    const userId = response.body.data.user.id as string;

    const now = atUtcHour(env.CHALLENGE_GENERATION_HOUR_UTC);

    expect(await runDailyChallengeGeneration(now)).toBe(true);

    const notificationFilter = {
      userId,
      notificationType: 'CHALLENGE_AVAILABLE' as const,
    };

    // Simulate an interrupted fan-out after the challenge rows committed.
    await prisma.notification.deleteMany({ where: notificationFilter });
    expect(await prisma.notification.count({ where: notificationFilter })).toBe(0);

    const rerun = await runDailyChallengeGeneration(now);

    expect(rerun).toBe(false);
    expect(await prisma.dailyChallenge.count()).toBe(5);
    expect(await prisma.notification.count({ where: notificationFilter })).toBe(1);
  });

  it('notifies members who joined after the day was generated', async () => {
    const first = await signUp({
      email: 'early@example.com',
      username: 'early_user',
      displayName: 'Early User',
    });
    expect(first.status).toBe(201);

    const now = atUtcHour(env.CHALLENGE_GENERATION_HOUR_UTC);
    expect(await runDailyChallengeGeneration(now)).toBe(true);

    const second = await signUp({
      email: 'late@example.com',
      username: 'late_user',
      displayName: 'Late User',
    });
    expect(second.status).toBe(201);
    const lateUserId = second.body.data.user.id as string;

    expect(
      await prisma.notification.count({
        where: { userId: lateUserId, notificationType: 'CHALLENGE_AVAILABLE' },
      }),
    ).toBe(0);

    expect(await runDailyChallengeGeneration(now)).toBe(false);

    expect(
      await prisma.notification.count({
        where: { userId: lateUserId, notificationType: 'CHALLENGE_AVAILABLE' },
      }),
    ).toBe(1);
  });
});
