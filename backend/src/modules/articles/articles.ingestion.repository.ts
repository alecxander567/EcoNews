import { Prisma } from '@prisma/client';

import { prisma } from '../../infrastructure/database/prisma';
import type {
  IngestedArticleInput,
  IngestionItemOutcome,
  IngestionSourceHealthDto,
  IngestionSourceRecord,
} from './articles.ingestion.types';

function managedFields(input: IngestedArticleInput): Prisma.ArticleUncheckedUpdateInput {
  return {
    sourceId: input.sourceId,
    origin: input.origin,
    title: input.title,
    summary: input.summary,
    contentExcerpt: input.contentExcerpt,
    imageUrl: input.imageUrl,
    publisherName: input.publisherName,
    // A feed without a date must not erase a previously stored publication date.
    ...(input.publishedAt ? { publishedAt: input.publishedAt } : {}),
  };
}

function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

/**
 * Adds classifier categories without removing existing assignments, so an
 * editorial category survives later ingestion runs.
 */
async function addCategoryAssignments(articleId: string, slugs: string[]): Promise<number> {
  if (slugs.length === 0) {
    return 0;
  }

  const categories = await prisma.articleCategory.findMany({
    where: { slug: { in: slugs } },
    select: { id: true },
  });

  if (categories.length === 0) {
    return 0;
  }

  const result = await prisma.articleCategoryAssignment.createMany({
    data: categories.map((category) => ({ articleId, categoryId: category.id })),
    skipDuplicates: true,
  });

  return result.count;
}

export const articleIngestionRepository = {
  findActiveSources(sourceIds?: string[]): Promise<IngestionSourceRecord[]> {
    return prisma.articleSource.findMany({
      where: {
        isActive: true,
        // Editorial-only sources (for example the demo desk) have neither a feed
        // URL nor a provider adapter and must never be polled.
        OR: [{ feedUrl: { not: null } }, { externalSourceKey: { not: null } }],
        ...(sourceIds && sourceIds.length > 0 ? { id: { in: sourceIds } } : {}),
      },
      select: {
        id: true,
        name: true,
        sourceType: true,
        websiteUrl: true,
        feedUrl: true,
        externalSourceKey: true,
        isActive: true,
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  },

  async findSourceHealth(): Promise<IngestionSourceHealthDto[]> {
    const sources = await prisma.articleSource.findMany({
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        name: true,
        sourceType: true,
        isActive: true,
        feedUrl: true,
        lastFetchedAt: true,
        lastSuccessAt: true,
        lastFailureAt: true,
        consecutiveFailures: true,
        lastError: true,
      },
    });

    return sources.map((source) => ({
      id: source.id,
      name: source.name,
      sourceType: source.sourceType,
      isActive: source.isActive,
      feedUrl: source.feedUrl,
      lastFetchedAt: source.lastFetchedAt?.toISOString() ?? null,
      lastSuccessAt: source.lastSuccessAt?.toISOString() ?? null,
      lastFailureAt: source.lastFailureAt?.toISOString() ?? null,
      consecutiveFailures: source.consecutiveFailures,
      lastError: source.lastError,
      healthy: source.consecutiveFailures === 0,
    }));
  },

  findArticleIdByCanonicalUrl(canonicalUrl: string): Promise<{ id: string } | null> {
    return prisma.article.findUnique({
      where: { canonicalUrl },
      select: { id: true },
    });
  },

  /**
   * Deduplicates on the canonical URL and never overwrites editorially managed
   * articles. Concurrent creates fall back to an update so a run is idempotent.
   */
  async upsertIngestedArticle(input: IngestedArticleInput): Promise<IngestionItemOutcome> {
    const existing = await prisma.article.findUnique({
      where: { canonicalUrl: input.canonicalUrl },
      select: { id: true, editoriallyManaged: true },
    });

    if (existing) {
      if (existing.editoriallyManaged) {
        return 'UNCHANGED';
      }

      await prisma.article.update({
        where: { id: existing.id },
        data: managedFields(input),
      });
      await addCategoryAssignments(existing.id, input.categorySlugs);

      return 'UPDATED';
    }

    try {
      const created = await prisma.article.create({
        data: {
          ...managedFields(input),
          canonicalUrl: input.canonicalUrl,
          status: 'PUBLISHED',
        } as Prisma.ArticleUncheckedCreateInput,
        select: { id: true },
      });
      await addCategoryAssignments(created.id, input.categorySlugs);

      return 'CREATED';
    } catch (error) {
      if (!isUniqueConstraintError(error)) {
        throw error;
      }

      const raced = await prisma.article.findUnique({
        where: { canonicalUrl: input.canonicalUrl },
        select: { id: true, editoriallyManaged: true },
      });

      if (!raced || raced.editoriallyManaged) {
        return 'UNCHANGED';
      }

      await prisma.article.update({ where: { id: raced.id }, data: managedFields(input) });
      await addCategoryAssignments(raced.id, input.categorySlugs);

      return 'UPDATED';
    }
  },

  addCategoryAssignments,

  recordSourceSuccess(sourceId: string): Promise<unknown> {
    const now = new Date();

    return prisma.articleSource.update({
      where: { id: sourceId },
      data: {
        lastFetchedAt: now,
        lastSuccessAt: now,
        consecutiveFailures: 0,
        lastError: null,
      },
    });
  },

  recordSourceFailure(sourceId: string, message: string): Promise<unknown> {
    const now = new Date();

    return prisma.articleSource.update({
      where: { id: sourceId },
      data: {
        lastFetchedAt: now,
        lastFailureAt: now,
        consecutiveFailures: { increment: 1 },
        lastError: message.slice(0, 500),
      },
    });
  },
};
