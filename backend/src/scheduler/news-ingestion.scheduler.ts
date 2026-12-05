import { env } from '../config/env';
import { logger } from '../infrastructure/logging/logger';
import { articlesIngestionService } from '../modules/articles/articles.ingestion.service';

/**
 * Lightweight in-process scheduler for the ingestion run. It is opt-in through
 * INGESTION_ENABLED and returns a stop function for graceful shutdown.
 * Overlapping runs are prevented because a slow provider would otherwise stack.
 */
export function startNewsIngestionScheduler(): () => void {
  if (!env.INGESTION_ENABLED) {
    logger.info('News ingestion scheduler disabled');
    return () => undefined;
  }

  let running = false;

  const run = async (): Promise<void> => {
    if (running) {
      logger.warn('Skipping news ingestion run because the previous run is still active');
      return;
    }

    running = true;

    try {
      await articlesIngestionService.run();
    } catch (error) {
      logger.error('News ingestion run failed', {
        errorName: error instanceof Error ? error.name : 'UnknownError',
      });
    } finally {
      running = false;
    }
  };

  void run();

  const timer = setInterval(() => void run(), env.INGESTION_INTERVAL_MINUTES * 60_000);
  timer.unref();

  logger.info('News ingestion scheduler started', {
    intervalMinutes: env.INGESTION_INTERVAL_MINUTES,
  });

  return () => {
    clearInterval(timer);
  };
}
