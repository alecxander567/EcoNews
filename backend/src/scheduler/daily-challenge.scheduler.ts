import { env } from '../config/env';
import { getAiTextGenerator } from '../infrastructure/ai';
import { prisma } from '../infrastructure/database/prisma';
import { logger } from '../infrastructure/logging/logger';
import { getWeatherProvider } from '../infrastructure/weather';
import { challengesRepository } from '../modules/challenges/challenges.repository';
import { challengesService } from '../modules/challenges/challenges.service';

export function utcDateString(now: Date): string {
  return now.toISOString().slice(0, 10);
}

export function isPastGenerationHour(now: Date, hourUtc: number): boolean {
  return now.getUTCHours() >= hourUtc;
}

/**
 * Generates the shared selection once per UTC day after the configured hour.
 * Safe to call repeatedly: generation is idempotent and the "challenges ready"
 * notification uses a per-user, per-day dedupe key.
 *
 * Returns true only when this call created the day's challenges.
 */
export async function runDailyChallengeGeneration(now: Date = new Date()): Promise<boolean> {
  if (!isPastGenerationHour(now, env.CHALLENGE_GENERATION_HOUR_UTC)) {
    return false;
  }

  const date = utcDateString(now);

  if ((await challengesRepository.countDailyChallenges(prisma, date)) > 0) {
    // Challenges can exist while the fan-out was interrupted (crash, provider
    // failure, or a deploy between the write and the notification). Retrying here
    // heals the missing inbox rows instead of leaving the day unnotified.
    await challengesService.ensureDailyChallengesAvailable(date);
    return false;
  }

  const created = await challengesService.generateDailySelection(date);

  if (created.length === 0) {
    // Another instance may have won the race; make sure its users are notified.
    await challengesService.ensureDailyChallengesAvailable(date);
    return false;
  }

  return true;
}

/**
 * In-process daily challenge scheduler. It is on unless disabled, but stays
 * inert when neither weather nor AI is configured. Overlapping ticks are
 * skipped so a slow provider cannot stack runs.
 */
export function startDailyChallengeScheduler(): () => void {
  if (!env.CHALLENGE_SCHEDULER_ENABLED) {
    logger.info('Daily challenge scheduler disabled');
    return () => undefined;
  }

  if (!getWeatherProvider().isConfigured() && !getAiTextGenerator().isConfigured()) {
    logger.warn(
      'Daily challenge scheduler not started: configure weather coordinates or an AI provider',
    );
    return () => undefined;
  }

  let running = false;

  const run = async (): Promise<void> => {
    if (running) {
      logger.warn('Skipping daily challenge run because the previous run is still active');
      return;
    }

    running = true;

    try {
      const generated = await runDailyChallengeGeneration();
      if (generated) {
        logger.info('Daily challenge selection generated and users notified');
      }
    } catch (error) {
      logger.error('Daily challenge generation failed', {
        errorName: error instanceof Error ? error.name : 'UnknownError',
      });
    } finally {
      running = false;
    }
  };

  void run();

  const timer = setInterval(() => void run(), env.CHALLENGE_SCHEDULER_INTERVAL_MINUTES * 60_000);
  timer.unref();

  logger.info('Daily challenge scheduler started', {
    hourUtc: env.CHALLENGE_GENERATION_HOUR_UTC,
    intervalMinutes: env.CHALLENGE_SCHEDULER_INTERVAL_MINUTES,
  });

  return () => {
    clearInterval(timer);
  };
}
