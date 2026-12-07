import { createServer } from 'node:http';

import { createApp } from './app';
import { env } from './config/env';
import { disconnectDatabase } from './infrastructure/database/prisma';
import { logger } from './infrastructure/logging/logger';
import { createSocketServer } from './sockets/socket.server';
import { startNewsIngestionScheduler } from './scheduler/news-ingestion.scheduler';
import { startDailyChallengeScheduler } from './scheduler/daily-challenge.scheduler';

const app = createApp();
const server = createServer(app);
const io = createSocketServer(server);
const stopIngestionScheduler = startNewsIngestionScheduler();
const stopChallengeScheduler = startDailyChallengeScheduler();

server.listen(env.PORT, () => {
  logger.info('EcoNews API started', { port: env.PORT, prefix: env.API_PREFIX });
});

async function shutdown(signal: string): Promise<void> {
  stopIngestionScheduler();
  stopChallengeScheduler();
  await new Promise<void>((resolve) => {
    io.close(() => resolve());
  });
  await disconnectDatabase();
  logger.info('EcoNews API stopped', { signal });
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
