/// <reference types="node" />
import 'dotenv/config';
// Must stay first among app imports: it defaults PORT before env validation runs.
import './ingestion-bootstrap';

import { prisma } from '../src/infrastructure/database/prisma';
import { articlesIngestionService } from '../src/modules/articles/articles.ingestion.service';

async function main(): Promise<void> {
  try {
    const summary = await articlesIngestionService.run();

    console.log(
      JSON.stringify(
        {
          created: summary.created,
          updated: summary.updated,
          unchanged: summary.unchanged,
          skipped: summary.skipped,
          failedSources: summary.failedSources,
          sources: summary.sources.map((source) => ({
            name: source.sourceName,
            status: source.status,
            fetched: source.fetched,
            created: source.created,
            updated: source.updated,
            skipped: source.skipped,
            error: source.errorCode,
          })),
        },
        null,
        2,
      ),
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('Ingestion failed.', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
