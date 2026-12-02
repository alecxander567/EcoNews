import 'dotenv/config';

import { PrismaClient, type PlatformRole } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const PASSWORD_ROUNDS = 12;

interface SeedIdentity {
  email: string;
  password: string;
  username: string;
  displayName: string;
  roles: PlatformRole[];
}

function readSeedIdentity(): SeedIdentity | null {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  const username = process.env.SEED_ADMIN_USERNAME?.trim();
  const displayName = process.env.SEED_ADMIN_DISPLAY_NAME?.trim();

  if (!email || !password || !username || !displayName) {
    return null;
  }

  if (password.length < 8) {
    throw new Error('SEED_ADMIN_PASSWORD must be at least 8 characters.');
  }

  return {
    email,
    password,
    username,
    displayName,
    roles: ['USER', 'SUPER_ADMIN'],
  };
}

async function seedAdmin(identity: SeedIdentity): Promise<void> {
  const existing = await prisma.user.findUnique({
    where: { email: identity.email },
  });

  if (existing) {
    await Promise.all(
      identity.roles.map((role) =>
        prisma.userRole.upsert({
          where: { userId_role: { userId: existing.id, role } },
          update: {},
          create: { userId: existing.id, role },
        }),
      ),
    );
    console.log(`Seed admin already exists (${identity.email}); roles ensured.`);
    return;
  }

  const passwordHash = await bcrypt.hash(identity.password, PASSWORD_ROUNDS);

  await prisma.user.create({
    data: {
      email: identity.email,
      passwordHash,
      profile: {
        create: {
          username: identity.username,
          displayName: identity.displayName,
        },
      },
      settings: { create: {} },
      roles: { create: identity.roles.map((role) => ({ role })) },
    },
  });

  console.log(`Seed admin created (${identity.email}).`);
}

async function main(): Promise<void> {
  const identity = readSeedIdentity();

  if (!identity) {
    console.log(
      'Seed skipped: set SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, SEED_ADMIN_USERNAME, and SEED_ADMIN_DISPLAY_NAME.',
    );
    return;
  }

  await seedAdmin(identity);
}

main()
  .catch((error) => {
    console.error('Seed failed.', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
