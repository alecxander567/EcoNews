import { createApp } from './app';
import { env } from './config/env';
import { disconnectDatabase } from './infrastructure/database/prisma';
import { logger } from './infrastructure/logging/logger';

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info('EcoNews API started', { port: env.PORT, prefix: env.API_PREFIX });
});

async function shutdown(signal: string): Promise<void> {
  server.close(async () => {
    await disconnectDatabase();
    logger.info('EcoNews API stopped', { signal });
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
