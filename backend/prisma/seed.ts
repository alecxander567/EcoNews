import 'dotenv/config';

import { PrismaClient, type PlatformRole } from '@prisma/client';
import bcrypt from 'bcryptjs';

import { ARTICLE_CATEGORIES, DEMO_ARTICLES, DEMO_SOURCE } from './seed-data';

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

async function seedCategories(): Promise<void> {
  for (const category of ARTICLE_CATEGORIES) {
    await prisma.articleCategory.upsert({
      where: { slug: category.slug },
      update: {
        name: category.name,
        description: category.description,
      },
      create: category,
    });
  }

  console.log(`Seeded ${ARTICLE_CATEGORIES.length} article categories.`);
}

async function seedDemoArticles(): Promise<void> {
  if (process.env.SEED_DEMO_ARTICLES !== 'true') {
    console.log('Demo articles skipped: set SEED_DEMO_ARTICLES=true to seed them.');
    return;
  }

  const source =
    (await prisma.articleSource.findFirst({
      where: { name: DEMO_SOURCE.name },
    })) ??
    (await prisma.articleSource.create({
      data: DEMO_SOURCE,
    }));

  for (const article of DEMO_ARTICLES) {
    await prisma.article.upsert({
      where: { canonicalUrl: article.canonicalUrl },
      update: {},
      create: {
        sourceId: source.id,
        origin: 'EDITORIAL',
        title: article.title,
        summary: article.summary,
        contentExcerpt: article.contentExcerpt,
        canonicalUrl: article.canonicalUrl,
        publisherName: article.publisherName,
        publishedAt: new Date(article.publishedAt),
        categoryAssignments: {
          create: article.categorySlugs.map((slug) => ({
            category: { connect: { slug } },
          })),
        },
        tagAssignments: {
          create: article.tags.map((tag) => ({
            tag: {
              connectOrCreate: {
                where: { slug: tag.slug },
                create: tag,
              },
            },
          })),
        },
      },
    });
  }

  console.log(`Seeded ${DEMO_ARTICLES.length} demo articles.`);
}

async function main(): Promise<void> {
  await seedCategories();
  await seedDemoArticles();

  const identity = readSeedIdentity();

  if (!identity) {
    console.log(
      'Seed admin skipped: set SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, SEED_ADMIN_USERNAME, and SEED_ADMIN_DISPLAY_NAME.',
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
