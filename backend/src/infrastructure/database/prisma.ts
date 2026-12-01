import { PrismaClient } from '@prisma/client';

import { logger } from '../logging/logger';

export const prisma = new PrismaClient({
  log: [
    { level: 'warn', emit: 'event' },
    { level: 'error', emit: 'event' },
  ],
});

prisma.$on('warn', (event) => {
  logger.warn('Prisma warning', { message: event.message });
});

prisma.$on('error', (event) => {
  logger.error('Prisma error', { message: event.message });
});

/** Lightweight connectivity check used by the health endpoint. */
export async function pingDatabase(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch (error) {
    logger.error('Database ping failed', {
      message: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
}

export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
}
