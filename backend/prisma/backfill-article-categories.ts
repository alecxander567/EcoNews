/// <reference types="node" />
import 'dotenv/config';

import { prisma } from '../src/infrastructure/database/prisma';
import { categorizeArticle } from '../src/modules/articles/articles.categorization';
import { articleIngestionRepository } from '../src/modules/articles/articles.ingestion.repository';

const BATCH_SIZE = 100;

/**
 * Idempotently classifies existing articles that predate keyword
 * categorisation. Existing assignments are preserved.
 */
async function main(): Promise<void> {
  let cursor: string | undefined;
  let scanned = 0;
  let matched = 0;
  const assignmentsBefore = await prisma.articleCategoryAssignment.count();

  while (true) {
    const articles = await prisma.article.findMany({
      take: BATCH_SIZE,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      orderBy: { id: 'asc' },
      select: {
        id: true,
        title: true,
        summary: true,
        contentExcerpt: true,
      },
    });

    if (articles.length === 0) {
      break;
    }

    for (const article of articles) {
      const slugs = categorizeArticle(article);
      scanned += 1;

      if (slugs.length > 0) {
        matched += 1;
        await articleIngestionRepository.addCategoryAssignments(article.id, slugs);
      }
    }

    cursor = articles[articles.length - 1].id;
  }

  const assignmentsAfter = await prisma.articleCategoryAssignment.count();

  console.log(
    JSON.stringify(
      {
        scanned,
        matched,
        assignmentsAdded: assignmentsAfter - assignmentsBefore,
      },
      null,
      2,
    ),
  );
}

main()
  .catch((error: unknown) => {
    console.error('Category backfill failed.', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
