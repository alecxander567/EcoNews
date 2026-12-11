import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { resetAiTextGenerator, setAiTextGenerator } from '../src/infrastructure/ai';
import { resetWeatherProvider, setWeatherProvider } from '../src/infrastructure/weather';
import type { DailyWeatherSnapshot } from '../src/infrastructure/weather/weather.types';
import { prisma, resetDatabase } from './helpers/database';
import { API, app, signUp } from './helpers/http';

interface TestUser {
  id: string;
  token: string;
  auth: { Authorization: string };
}

async function createUser(
  email = 'reader@example.com',
  username = 'econews_reader',
  displayName = 'EcoNews Reader',
): Promise<TestUser> {
  const response = await signUp({ email, username, displayName });
  expect(response.status).toBe(201);

  const token = response.body.data.tokens.accessToken as string;
  return {
    id: response.body.data.user.id,
    token,
    auth: { Authorization: `Bearer ${token}` },
  };
}

async function seedChallengeCategories(): Promise<void> {
  await prisma.challengeCategory.createMany({
    data: [
      {
        name: 'Climate Action',
        slug: 'climate-action',
        description: 'Reduce emissions and support climate solutions.',
      },
      {
        name: 'Waste Reduction',
        slug: 'waste-reduction',
        description: 'Cut single-use waste and compost organic matter.',
      },
      {
        name: 'Biodiversity',
        slug: 'biodiversity',
        description: 'Protect habitats and species.',
      },
      {
        name: 'Sustainable Living',
        slug: 'sustainable-living',
        description: 'Everyday choices with a lighter footprint.',
      },
    ],
  });
}

function fakeWeather(overrides: Partial<DailyWeatherSnapshot> = {}): DailyWeatherSnapshot {
  return {
    date: todayIso(),
    temperatureMaxC: 22,
    temperatureMinC: 14,
    precipitationProbabilityMax: 10,
    weatherCode: 1,
    windSpeedMaxKmh: 12,
    uvIndexMax: 4,
    ...overrides,
  };
}

function todayIso(): string {
  return new Date().toISOString().split('T')[0];
}

beforeEach(async () => {
  await resetDatabase();
  setWeatherProvider({
    name: 'test-weather',
    isConfigured: () => true,
    fetchDaily: async (date) => fakeWeather({ date }),
  });
});

afterEach(() => {
  resetWeatherProvider();
  resetAiTextGenerator();
});

describe('Daily challenges', () => {
  it('GET /challenges requires authentication', async () => {
    const response = await request(app).get(`${API}/challenges`);
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('GET /challenges returns an empty list when weather is unavailable', async () => {
    setWeatherProvider({
      name: 'test-weather',
      isConfigured: () => true,
      fetchDaily: async () => null,
    });
    const user = await createUser();

    const response = await request(app).get(`${API}/challenges`).set(user.auth);

    expect(response.status).toBe(200);
    expect(response.body.data.items).toHaveLength(0);
    expect(response.body.data.total).toBe(0);
  });

  it("POST /challenges/daily-challenges generates today's selection", async () => {
    await createUser();
    await seedChallengeCategories();

    const response = await request(app)
      .post(`${API}/challenges/daily-challenges`)
      .set((await createUser('gen@example.com', 'gen_user', 'Gen')).auth)
      .send({ date: todayIso() });

    expect(response.status).toBe(201);
    expect(response.body.data).toHaveLength(5);
    expect(response.body.data[0].template.title).toBeDefined();
    expect(response.body.data[0].template.description).toContain('°C');
    expect(response.body.data[0].challengeDate).toContain(todayIso());
  });

  it('uses AI-generated challenges when the generator is configured', async () => {
    await seedChallengeCategories();
    setAiTextGenerator({
      name: 'test-ai',
      isConfigured: () => true,
      generateText: async () =>
        JSON.stringify({
          challenges: Array.from({ length: 5 }, (_, index) => ({
            title: `AI challenge ${index + 1}`,
            description: `An actionable AI-generated challenge number ${index + 1}.`,
            difficulty: 'EASY',
            pointsReward: 10 + index,
            categorySlug: 'climate-action',
          })),
        }),
      generateGroundedText: async () => ({ status: 'failure', reason: 'not_configured' }),
    });
    const user = await createUser();

    const response = await request(app)
      .post(`${API}/challenges/daily-challenges`)
      .set(user.auth)
      .send({ date: todayIso() });

    expect(response.status).toBe(201);
    expect(response.body.data).toHaveLength(5);
    expect(
      response.body.data.map((item: { template: { title: string } }) => item.template.title),
    ).toEqual([
      'AI challenge 1',
      'AI challenge 2',
      'AI challenge 3',
      'AI challenge 4',
      'AI challenge 5',
    ]);
  });

  it('generating the daily selection twice is idempotent', async () => {
    await createUser();
    await seedChallengeCategories();
    const user = await createUser('idem@example.com', 'idem_user', 'Idem');

    const first = await request(app)
      .post(`${API}/challenges/daily-challenges`)
      .set(user.auth)
      .send({ date: todayIso() });
    expect(first.status).toBe(201);
    const firstCount = first.body.data.length;

    const second = await request(app)
      .post(`${API}/challenges/daily-challenges`)
      .set(user.auth)
      .send({ date: todayIso() });
    expect(second.status).toBe(201);
    expect(second.body.data).toHaveLength(0);

    const stored = await prisma.dailyChallenge.count({
      where: {
        challengeDate: {
          gte: new Date(`${todayIso()}T00:00:00.000Z`),
          lte: new Date(`${todayIso()}T23:59:59.999Z`),
        },
      },
    });
    expect(stored).toBe(firstCount);
  });

  it("GET /challenges lazily generates today's selection when none exists", async () => {
    await createUser();
    await seedChallengeCategories();
    const user = await createUser('lazy@example.com', 'lazy_user', 'Lazy');

    const response = await request(app).get(`${API}/challenges`).set(user.auth);

    expect(response.status).toBe(200);
    expect(response.body.data.items).toHaveLength(5);
    expect(response.body.data.total).toBe(5);

    const stored = await prisma.dailyChallenge.count({
      where: {
        challengeDate: {
          gte: new Date(`${todayIso()}T00:00:00.000Z`),
          lte: new Date(`${todayIso()}T23:59:59.999Z`),
        },
      },
    });
    expect(stored).toBe(5);
  });

  it("GET /challenges lists today's challenges with templates", async () => {
    await createUser();
    await seedChallengeCategories();
    const user = await createUser('list@example.com', 'list_user', 'List');

    await request(app)
      .post(`${API}/challenges/daily-challenges`)
      .set(user.auth)
      .send({ date: todayIso() });

    const response = await request(app).get(`${API}/challenges?date=${todayIso()}`).set(user.auth);

    expect(response.status).toBe(200);
    expect(response.body.data.items).toHaveLength(5);
    expect(response.body.data.items[0].template).toMatchObject({
      title: expect.any(String),
      pointsReward: expect.any(Number),
    });
    expect(response.body.data.items[0].template.category).toMatchObject({
      name: expect.any(String),
    });
  });

  it('POST /daily-challenges/:id/complete awards points and records completion', async () => {
    const user = await createUser();
    await seedChallengeCategories();

    const generated = await request(app)
      .post(`${API}/challenges/daily-challenges`)
      .set(user.auth)
      .send({ date: todayIso() });
    const dailyChallengeId = generated.body.data[0].id;
    const points = generated.body.data[0].template.pointsReward as number;

    const response = await request(app)
      .post(`${API}/challenges/daily-challenges/${dailyChallengeId}/complete`)
      .set(user.auth)
      .send({ proofUrl: 'https://example.com/proof.jpg' });

    expect(response.status).toBe(200);
    expect(response.body.data.pointsAwarded).toBe(points);
    expect(response.body.data.alreadyCompleted).toBe(false);

    const completion = await prisma.userChallengeCompletion.findFirst({
      where: { userId: user.id },
      include: { proof: true },
    });
    expect(completion).not.toBeNull();
    expect(completion?.status).toBe('COMPLETED');
    expect(completion?.proof?.fileUrl).toBe('https://example.com/proof.jpg');

    const profile = await request(app).get(`${API}/challenges/me/gamification`).set(user.auth);
    expect(profile.status).toBe(200);
    expect(profile.body.data.points.totalPoints).toBe(points);
    expect(profile.body.data.streak.currentStreak).toBe(1);
  });

  it('completing the same challenge twice does not double-award points', async () => {
    const user = await createUser();
    await seedChallengeCategories();

    const generated = await request(app)
      .post(`${API}/challenges/daily-challenges`)
      .set(user.auth)
      .send({ date: todayIso() });
    const dailyChallengeId = generated.body.data[0].id;
    const points = generated.body.data[0].template.pointsReward as number;

    await request(app)
      .post(`${API}/challenges/daily-challenges/${dailyChallengeId}/complete`)
      .set(user.auth)
      .send({});

    const second = await request(app)
      .post(`${API}/challenges/daily-challenges/${dailyChallengeId}/complete`)
      .set(user.auth)
      .send({});
    expect(second.status).toBe(200);
    expect(second.body.data.pointsAwarded).toBe(0);
    expect(second.body.data.alreadyCompleted).toBe(true);

    const profile = await request(app).get(`${API}/challenges/me/gamification`).set(user.auth);
    expect(profile.body.data.points.totalPoints).toBe(points);

    const transactions = await prisma.pointTransaction.count({
      where: { userId: user.id },
    });
    expect(transactions).toBe(1);
  });

  it('POST /daily-challenges/:id/revoke revokes the completion and removes points', async () => {
    const user = await createUser();
    await seedChallengeCategories();

    const generated = await request(app)
      .post(`${API}/challenges/daily-challenges`)
      .set(user.auth)
      .send({ date: todayIso() });
    const dailyChallengeId = generated.body.data[0].id;

    await request(app)
      .post(`${API}/challenges/daily-challenges/${dailyChallengeId}/complete`)
      .set(user.auth)
      .send({});

    const revoke = await request(app)
      .post(`${API}/challenges/daily-challenges/${dailyChallengeId}/revoke`)
      .set(user.auth);
    expect(revoke.status).toBe(200);
    expect(revoke.body.data.revoked).toBe(true);

    const completion = await prisma.userChallengeCompletion.findFirst({
      where: { userId: user.id },
    });
    expect(completion?.status).toBe('REVOKED');

    const profile = await request(app).get(`${API}/challenges/me/gamification`).set(user.auth);
    expect(profile.body.data.points.totalPoints).toBe(0);

    const transactions = await prisma.pointTransaction.count({
      where: { userId: user.id },
    });
    expect(transactions).toBe(0);
  });

  it('GET /me/gamification returns zeros before any completion', async () => {
    const user = await createUser();

    const profile = await request(app).get(`${API}/challenges/me/gamification`).set(user.auth);
    expect(profile.status).toBe(200);
    expect(profile.body.data.points.totalPoints).toBe(0);
    expect(profile.body.data.points.currentLevel).toBe(1);
    expect(profile.body.data.streak.currentStreak).toBe(0);
    expect(profile.body.data.badges).toHaveLength(0);
    expect(profile.body.data.completions).toHaveLength(0);
  });

  it('GET /me/completions is paginated and empty initially', async () => {
    const user = await createUser();

    const response = await request(app).get(`${API}/challenges/me/completions`).set(user.auth);
    expect(response.status).toBe(200);
    expect(response.body.data.items).toHaveLength(0);
    expect(response.body.data.total).toBe(0);
  });

  it('POST /complete rejects an invalid proof URL', async () => {
    const user = await createUser();
    await seedChallengeCategories();

    const generated = await request(app)
      .post(`${API}/challenges/daily-challenges`)
      .set(user.auth)
      .send({ date: todayIso() });
    const dailyChallengeId = generated.body.data[0].id;

    const response = await request(app)
      .post(`${API}/challenges/daily-challenges/${dailyChallengeId}/complete`)
      .set(user.auth)
      .send({ proofUrl: 'not-a-url' });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /complete rejects a non-HTTP proof URL', async () => {
    const user = await createUser();
    await seedChallengeCategories();

    const generated = await request(app)
      .post(`${API}/challenges/daily-challenges`)
      .set(user.auth)
      .send({ date: todayIso() });
    const dailyChallengeId = generated.body.data[0].id;

    const response = await request(app)
      .post(`${API}/challenges/daily-challenges/${dailyChallengeId}/complete`)
      .set(user.auth)
      .send({ proofUrl: 'ftp://example.com/proof.jpg' });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /daily-challenges rejects an invalid date', async () => {
    const user = await createUser();

    const response = await request(app)
      .post(`${API}/challenges/daily-challenges`)
      .set(user.auth)
      .send({ date: 'not-a-date' });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');

    const impossible = await request(app)
      .post(`${API}/challenges/daily-challenges`)
      .set(user.auth)
      .send({ date: '2026-02-31' });
    expect(impossible.status).toBe(400);
    expect(impossible.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('completing an unknown daily challenge returns 404', async () => {
    const user = await createUser();

    const response = await request(app)
      .post(`${API}/challenges/daily-challenges/00000000-0000-0000-0000-000000000000/complete`)
      .set(user.auth)
      .send({});
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('DAILY_CHALLENGE_NOT_FOUND');
  });

  it('revoking an unknown completion returns 404', async () => {
    const user = await createUser();

    const response = await request(app)
      .post(`${API}/challenges/daily-challenges/00000000-0000-0000-0000-000000000000/revoke`)
      .set(user.auth);
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('CHALLENGE_COMPLETION_NOT_FOUND');
  });

  it('revocation clears a stale current streak', async () => {
    const user = await createUser();
    await seedChallengeCategories();

    const generated = await request(app)
      .post(`${API}/challenges/daily-challenges`)
      .set(user.auth)
      .send({ date: todayIso() });
    const [staleChallengeId, recentChallengeId] = generated.body.data.map(
      (challenge: { id: string }) => challenge.id,
    );

    await request(app)
      .post(`${API}/challenges/daily-challenges/${staleChallengeId}/complete`)
      .set(user.auth)
      .send({});
    await request(app)
      .post(`${API}/challenges/daily-challenges/${recentChallengeId}/complete`)
      .set(user.auth)
      .send({});

    const stale = await prisma.userChallengeCompletion.findFirst({
      where: { userId: user.id, dailyChallengeId: staleChallengeId },
    });
    const tenDaysAgo = new Date();
    tenDaysAgo.setUTCDate(tenDaysAgo.getUTCDate() - 10);
    await prisma.userChallengeCompletion.update({
      where: { id: stale!.id },
      data: { completedAt: tenDaysAgo },
    });

    const revoke = await request(app)
      .post(`${API}/challenges/daily-challenges/${recentChallengeId}/revoke`)
      .set(user.auth);
    expect(revoke.status).toBe(200);

    const profile = await request(app).get(`${API}/challenges/me/gamification`).set(user.auth);
    expect(profile.body.data.streak.currentStreak).toBe(0);
    expect(profile.body.data.streak.longestStreak).toBe(1);
  });

  it('concurrent completions award points once', async () => {
    const user = await createUser();
    await seedChallengeCategories();

    const generated = await request(app)
      .post(`${API}/challenges/daily-challenges`)
      .set(user.auth)
      .send({ date: todayIso() });
    const dailyChallengeId = generated.body.data[0].id;
    const points = generated.body.data[0].template.pointsReward as number;

    const [first, second] = await Promise.all([
      request(app)
        .post(`${API}/challenges/daily-challenges/${dailyChallengeId}/complete`)
        .set(user.auth)
        .send({}),
      request(app)
        .post(`${API}/challenges/daily-challenges/${dailyChallengeId}/complete`)
        .set(user.auth)
        .send({}),
    ]);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);

    const awarded = [first, second].map((response) => response.body.data.pointsAwarded as number);
    expect(awarded.sort()).toEqual([0, points]);

    const profile = await request(app).get(`${API}/challenges/me/gamification`).set(user.auth);
    expect(profile.body.data.points.totalPoints).toBe(points);

    const transactions = await prisma.pointTransaction.count({
      where: { userId: user.id },
    });
    expect(transactions).toBe(1);
  });

  it('point totals cannot go negative and are derived from transactions', async () => {
    const user = await createUser();
    await seedChallengeCategories();

    const generated = await request(app)
      .post(`${API}/challenges/daily-challenges`)
      .set(user.auth)
      .send({ date: todayIso() });
    const dailyChallengeId = generated.body.data[0].id;

    await request(app)
      .post(`${API}/challenges/daily-challenges/${dailyChallengeId}/complete`)
      .set(user.auth)
      .send({});

    await request(app)
      .post(`${API}/challenges/daily-challenges/${dailyChallengeId}/revoke`)
      .set(user.auth);

    const profile = await request(app).get(`${API}/challenges/me/gamification`).set(user.auth);
    expect(profile.body.data.points.totalPoints).toBeGreaterThanOrEqual(0);

    const sum = await prisma.pointTransaction.aggregate({
      where: { userId: user.id },
      _sum: { points: true },
    });
    expect(profile.body.data.points.totalPoints).toBe(sum._sum.points ?? 0);
  });
});

describe('Point badges', () => {
  async function grantPoints(userId: string, points: number): Promise<void> {
    await prisma.pointTransaction.create({
      data: {
        userId,
        points,
        transactionType: 'ADMIN_ADJUSTMENT',
        idempotencyKey: `test-points:${userId}`,
      },
    });
    await prisma.userPoints.upsert({
      where: { userId },
      create: { userId, totalPoints: points, currentLevel: 1 },
      update: { totalPoints: points },
    });
  }

  it('awards every badge under the point total and reports the next badge', async () => {
    const user = await createUser();
    await grantPoints(user.id, 300);

    const profile = await request(app).get(`${API}/challenges/me/gamification`).set(user.auth);

    expect(profile.status).toBe(200);
    expect(profile.body.data.allBadges).toHaveLength(52);
    expect(
      profile.body.data.badges
        .map((entry: { badge: { criteriaValue: number } }) => entry.badge.criteriaValue)
        .sort((a: number, b: number) => a - b),
    ).toEqual([100, 150, 230]);
    expect(profile.body.data.nextBadge.criteriaValue).toBe(320);
    expect(profile.body.data.nextBadge.progressPercent).toBe(93);
  });

  it('does not award the same badge twice', async () => {
    const user = await createUser();
    await grantPoints(user.id, 300);

    await request(app).get(`${API}/challenges/me/gamification`).set(user.auth);
    await request(app).get(`${API}/challenges/me/gamification`).set(user.auth);

    expect(await prisma.userBadge.count({ where: { userId: user.id } })).toBe(3);
    expect(
      await prisma.notification.count({
        where: { userId: user.id, notificationType: 'BADGE_EARNED' },
      }),
    ).toBe(0);
  });

  it('completing a challenge that crosses a threshold awards and notifies the badge', async () => {
    const user = await createUser();
    await seedChallengeCategories();
    await grantPoints(user.id, 95);

    const generated = await request(app)
      .post(`${API}/challenges/daily-challenges`)
      .set(user.auth)
      .send({ date: todayIso() });
    const dailyChallengeId = generated.body.data[0].id;

    const response = await request(app)
      .post(`${API}/challenges/daily-challenges/${dailyChallengeId}/complete`)
      .set(user.auth)
      .send({});

    expect(response.status).toBe(200);
    expect(response.body.data.badgesEarned).toHaveLength(1);
    expect(response.body.data.badgesEarned[0].name).toBe('Sprout Starter');

    const notifications = await prisma.notification.count({
      where: { userId: user.id, notificationType: 'BADGE_EARNED' },
    });
    expect(notifications).toBe(1);
  });

  it('GET /me/badges lists the full catalog with earned state and progress', async () => {
    const user = await createUser();
    await grantPoints(user.id, 300);

    const response = await request(app).get(`${API}/challenges/me/badges`).set(user.auth);

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(52);
    expect(response.body.data[0]).toMatchObject({
      name: 'Sprout Starter',
      criteriaValue: 100,
      progressPercent: 100,
    });
    expect(response.body.data[0].earnedAt).toEqual(expect.any(String));
    expect(response.body.data[3]).toMatchObject({
      name: 'Compost Cadet',
      criteriaValue: 320,
      earnedAt: null,
    });
  });

  it('requires authentication for the badge catalog', async () => {
    const response = await request(app).get(`${API}/challenges/me/badges`);
    expect(response.status).toBe(401);
  });
});
