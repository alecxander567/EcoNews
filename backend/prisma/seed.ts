/// <reference types="node" />
import 'dotenv/config';

import { PrismaClient, type ArticleSourceType, type PlatformRole } from '@prisma/client';
import bcrypt from 'bcryptjs';

import { POINT_BADGE_CATALOG } from '../src/modules/challenges/challenges.badges';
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

interface SeedIngestionSource {
  externalSourceKey: string;
  name: string;
  sourceType: ArticleSourceType;
  websiteUrl: string;
  feedUrl: string | null;
  requiresValue: string;
}

function envValue(name: string): string | null {
  return process.env[name]?.trim() || null;
}

/**
 * Provider rows are seeded from environment configuration only. A source is
 * skipped when its key or feed URL is missing, so a fresh checkout still seeds.
 */
function buildIngestionSources(): SeedIngestionSource[] {
  const definitions: SeedIngestionSource[] = [
    {
      externalSourceKey: 'gnews',
      name: 'GNews',
      sourceType: 'API',
      websiteUrl: 'https://gnews.io',
      feedUrl: null,
      requiresValue: 'GNEWS_API_KEY',
    },
    {
      externalSourceKey: 'newsdata',
      name: 'NewsData.io',
      sourceType: 'API',
      websiteUrl: 'https://newsdata.io',
      feedUrl: null,
      requiresValue: 'NEWS_DATA_IO_API_KEY',
    },
    {
      externalSourceKey: 'guardian',
      name: 'The Guardian',
      sourceType: 'API',
      websiteUrl: 'https://www.theguardian.com',
      feedUrl: null,
      requiresValue: 'THE_GUARDIAN_KEY',
    },
    {
      externalSourceKey: 'nasa',
      name: 'NASA APOD',
      sourceType: 'API',
      websiteUrl: 'https://apod.nasa.gov',
      feedUrl: null,
      requiresValue: 'NASA_API_KEY',
    },
    {
      externalSourceKey: 'mongabay',
      name: 'Mongabay',
      sourceType: 'RSS',
      websiteUrl: 'https://news.mongabay.com',
      feedUrl: envValue('MONGABAY_RSS_URL'),
      requiresValue: 'MONGABAY_RSS_URL',
    },
    {
      externalSourceKey: 'gdelt',
      name: 'GDELT Project',
      sourceType: 'RSS',
      websiteUrl: 'https://blog.gdeltproject.org',
      feedUrl: envValue('GDELT_PROJECT_RSS_URL'),
      requiresValue: 'GDELT_PROJECT_RSS_URL',
    },
  ];

  return definitions.filter((definition) =>
    definition.feedUrl ? true : Boolean(envValue(definition.requiresValue)),
  );
}

async function seedIngestionSources(): Promise<void> {
  const definitions = buildIngestionSources();

  if (definitions.length === 0) {
    console.log('Ingestion sources skipped: set provider API keys or RSS feed URLs to seed them.');
    return;
  }

  for (const definition of definitions) {
    const existing = await prisma.articleSource.findFirst({
      where: { externalSourceKey: definition.externalSourceKey },
      select: { id: true },
    });

    const data = {
      name: definition.name,
      sourceType: definition.sourceType,
      websiteUrl: definition.websiteUrl,
      feedUrl: definition.feedUrl,
      externalSourceKey: definition.externalSourceKey,
      isActive: true,
    };

    if (existing) {
      await prisma.articleSource.update({ where: { id: existing.id }, data });
    } else {
      await prisma.articleSource.create({ data });
    }
  }

  console.log(`Seeded ${definitions.length} ingestion sources.`);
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
      // Editorial demo content is never polled by ingestion.
      data: { ...DEMO_SOURCE, isActive: false },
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

interface SeedChallengeCategory {
  name: string;
  slug: string;
  description: string;
}

interface SeedChallengeTemplate {
  categorySlug: string;
  title: string;
  description: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  pointsReward: number;
}

const CHALLENGE_CATEGORIES: SeedChallengeCategory[] = [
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
    description: 'Protect and restore wildlife and habitats.',
  },
  {
    name: 'Sustainable Living',
    slug: 'sustainable-living',
    description: 'Everyday choices with a smaller footprint.',
  },
];

const CHALLENGE_TEMPLATES: SeedChallengeTemplate[] = [
  {
    categorySlug: 'waste-reduction',
    title: 'Bring a reusable bag to the palengke',
    description: 'Use a bayong or tote for market and sari-sari store runs.',
    difficulty: 'EASY',
    pointsReward: 10,
  },
  {
    categorySlug: 'waste-reduction',
    title: 'Segregate your household waste',
    description: 'Separate plastics, paper, and food scraps before collection day.',
    difficulty: 'EASY',
    pointsReward: 10,
  },
  {
    categorySlug: 'waste-reduction',
    title: 'Skip single-use plastic for one meal',
    description: 'Bring your own utensils or decline plastic cutlery and straws.',
    difficulty: 'EASY',
    pointsReward: 10,
  },
  {
    categorySlug: 'waste-reduction',
    title: 'Mend one item instead of replacing it',
    description: 'Repair a torn bag, shirt, or slipper with what you have at home.',
    difficulty: 'MEDIUM',
    pointsReward: 15,
  },
  {
    categorySlug: 'climate-action',
    title: 'Cook a vegetable-based Filipino meal',
    description:
      'Make a meat-free dish with kangkong, talong, malunggay, or squash from the palengke.',
    difficulty: 'MEDIUM',
    pointsReward: 15,
  },
  {
    categorySlug: 'climate-action',
    title: 'Turn off unused fans, lights, and aircon',
    description: 'Switch off appliances that nobody is using.',
    difficulty: 'EASY',
    pointsReward: 10,
  },
  {
    categorySlug: 'climate-action',
    title: 'Walk or take public transport for one errand',
    description: 'Leave the car for a short trip and walk, bike, or ride a jeepney or tricycle.',
    difficulty: 'MEDIUM',
    pointsReward: 15,
  },
  {
    categorySlug: 'sustainable-living',
    title: 'Air-dry your laundry',
    description: 'Hang clothes under the sun or by a fan instead of using a dryer.',
    difficulty: 'EASY',
    pointsReward: 10,
  },
  {
    categorySlug: 'sustainable-living',
    title: 'Water plants with rice-washing water',
    description: 'Reuse the water from rinsing rice on your plants.',
    difficulty: 'EASY',
    pointsReward: 10,
  },
  {
    categorySlug: 'sustainable-living',
    title: 'Learn your barangay waste schedule',
    description: 'Find out when recyclables and food waste are collected and tell your household.',
    difficulty: 'EASY',
    pointsReward: 10,
  },
  {
    categorySlug: 'biodiversity',
    title: 'Tend a plant at home',
    description: 'Water, weed, or repot a plant that feeds local pollinators.',
    difficulty: 'EASY',
    pointsReward: 10,
  },
];

/**
 * Generic templates from earlier seeds. They are deactivated instead of deleted
 * because past daily challenges may still reference them.
 */
const RETIRED_CHALLENGE_TITLES = [
  'Carry a reusable water bottle',
  'Use a reusable shopping bag',
  'Eat one plant-based meal',
  'Walk or bike instead of driving',
  'Plant a native plant or tree',
  'Switch to LED lighting',
];

async function seedChallenges(): Promise<void> {
  for (const category of CHALLENGE_CATEGORIES) {
    await prisma.challengeCategory.upsert({
      where: { slug: category.slug },
      update: {
        name: category.name,
        description: category.description,
      },
      create: category,
    });
  }

  const categories = await prisma.challengeCategory.findMany({
    select: { id: true, slug: true },
  });
  const categoryBySlug = new Map(categories.map((category) => [category.slug, category.id]));

  await prisma.challengeTemplate.updateMany({
    where: { title: { in: RETIRED_CHALLENGE_TITLES } },
    data: { isActive: false },
  });

  for (const template of CHALLENGE_TEMPLATES) {
    const categoryId = categoryBySlug.get(template.categorySlug);
    if (!categoryId) {
      throw new Error(`Unknown challenge category slug: ${template.categorySlug}`);
    }

    const existing = await prisma.challengeTemplate.findFirst({
      where: { title: template.title },
    });

    if (existing) {
      await prisma.challengeTemplate.update({
        where: { id: existing.id },
        data: {
          categoryId,
          description: template.description,
          difficulty: template.difficulty,
          pointsReward: template.pointsReward,
          isActive: true,
        },
      });
    } else {
      await prisma.challengeTemplate.create({
        data: {
          categoryId,
          title: template.title,
          description: template.description,
          difficulty: template.difficulty,
          pointsReward: template.pointsReward,
          isActive: true,
        },
      });
    }
  }

  console.log(
    `Seeded ${CHALLENGE_CATEGORIES.length} challenge categories and ${CHALLENGE_TEMPLATES.length} challenge templates.`,
  );
}

async function seedBadges(): Promise<void> {
  for (const badge of POINT_BADGE_CATALOG) {
    await prisma.badge.upsert({
      where: { name: badge.name },
      update: {
        description: badge.description,
        criteriaType: badge.criteriaType,
        criteriaValue: badge.criteriaValue,
      },
      create: badge,
    });
  }

  console.log(`Seeded ${POINT_BADGE_CATALOG.length} badges.`);
}

async function main(): Promise<void> {
  await seedCategories();
  await seedChallenges();
  await seedBadges();
  await seedDemoArticles();
  await seedIngestionSources();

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
