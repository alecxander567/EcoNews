import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();

/**
 * Deletes Phase 1 data between tests. Foreign-key-safe order avoids relying on
 * cascade behavior while keeping each test isolated and deterministic.
 */
export async function resetDatabase(): Promise<void> {
  await prisma.userBlock.deleteMany();
  await prisma.userRole.deleteMany();
  await prisma.userSession.deleteMany();
  await prisma.userSettings.deleteMany();
  await prisma.userProfile.deleteMany();
  await prisma.user.deleteMany();
}
