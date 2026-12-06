import { Prisma } from '@prisma/client';

import { prisma } from '../../infrastructure/database/prisma';
import type {
  AdminArticleSubmissionDto,
  PaginatedAdminSubmissions,
  SubmissionQueueFilters,
  SubmissionUserSummary,
} from './articles.review.types';

const submissionInclude = {
  submittedBy: { include: { profile: true } },
  reviewedBy: { include: { profile: true } },
} as const;

type SubmissionRecord = Prisma.ArticleSubmissionGetPayload<{
  include: typeof submissionInclude;
}>;

type Tx = Prisma.TransactionClient;

function toUserSummary(
  user: SubmissionRecord['submittedBy'] | SubmissionRecord['reviewedBy'],
): SubmissionUserSummary | null {
  if (!user) {
    return null;
  }

  return {
    userId: user.id,
    username: user.profile?.username ?? '',
    displayName: user.profile?.displayName ?? '',
  };
}

function toAdminSubmissionDto(record: SubmissionRecord): AdminArticleSubmissionDto {
  return {
    id: record.id,
    sourceUrl: record.sourceUrl,
    proposedTitle: record.proposedTitle,
    proposedSummary: record.proposedSummary,
    proposedImageUrl: record.proposedImageUrl,
    proposedCategorySlug: record.proposedCategorySlug,
    status: record.status,
    articleId: record.articleId,
    reviewReason: record.reviewReason,
    createdAt: record.createdAt.toISOString(),
    reviewedAt: record.reviewedAt?.toISOString() ?? null,
    submitter: toUserSummary(record.submittedBy),
    reviewer: toUserSummary(record.reviewedBy),
  };
}

function fallbackTitle(sourceUrl: string): string {
  try {
    const url = new URL(sourceUrl);
    const path = url.pathname.replace(/\/+$/, '');
    return path && path !== '/' ? `${url.hostname}${path}`.slice(0, 500) : url.hostname;
  } catch {
    return 'Submitted story';
  }
}

function publisherFromUrl(sourceUrl: string): string | null {
  try {
    return new URL(sourceUrl).hostname.slice(0, 200);
  } catch {
    return null;
  }
}

async function addCategoryAssignments(tx: Tx, articleId: string, slugs: string[]): Promise<void> {
  if (slugs.length === 0) {
    return;
  }

  const categories = await tx.articleCategory.findMany({
    where: { slug: { in: slugs } },
    select: { id: true },
  });

  if (categories.length === 0) {
    return;
  }

  await tx.articleCategoryAssignment.createMany({
    data: categories.map((category) => ({ articleId, categoryId: category.id })),
    skipDuplicates: true,
  });
}

export const articleReviewRepository = {
  async findSubmissionQueue(
    filters: SubmissionQueueFilters,
    page: number,
    limit: number,
  ): Promise<PaginatedAdminSubmissions> {
    const where: Prisma.ArticleSubmissionWhereInput = { status: filters.status };

    const [items, total] = await prisma.$transaction([
      prisma.articleSubmission.findMany({
        where,
        include: submissionInclude,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.articleSubmission.count({ where }),
    ]);

    return {
      items: items.map(toAdminSubmissionDto),
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  },

  /**
   * Claims a pending submission, creates or links its article, and writes the
   * audit entry in one transaction. Returns null when another reviewer won.
   */
  async approveSubmission(input: {
    submissionId: string;
    reviewerId: string;
    title?: string;
    summary?: string;
    imageUrl?: string;
    categorySlugs?: string[];
  }): Promise<AdminArticleSubmissionDto | null> {
    return prisma.$transaction(async (tx) => {
      const submission = await tx.articleSubmission.findUnique({
        where: { id: input.submissionId },
        select: {
          id: true,
          sourceUrl: true,
          proposedTitle: true,
          proposedSummary: true,
          proposedImageUrl: true,
          proposedCategorySlug: true,
          submittedById: true,
          status: true,
        },
      });

      if (!submission || submission.status !== 'PENDING') {
        return null;
      }

      const claimed = await tx.articleSubmission.updateMany({
        where: { id: submission.id, status: 'PENDING' },
        data: {
          status: 'APPROVED',
          reviewedById: input.reviewerId,
          reviewedAt: new Date(),
        },
      });

      if (claimed.count !== 1) {
        return null;
      }

      const existing = await tx.article.findUnique({
        where: { canonicalUrl: submission.sourceUrl },
        select: { id: true },
      });

      const articleId =
        existing?.id ??
        (
          await tx.article.create({
            data: {
              origin: 'USER_SUBMITTED',
              submittedById: submission.submittedById,
              title: input.title ?? submission.proposedTitle ?? fallbackTitle(submission.sourceUrl),
              // The author-supplied preview is the default; an admin override wins.
              summary: input.summary ?? submission.proposedSummary ?? null,
              imageUrl: input.imageUrl ?? submission.proposedImageUrl ?? null,
              publisherName: publisherFromUrl(submission.sourceUrl),
              canonicalUrl: submission.sourceUrl,
              publishedAt: new Date(),
              status: 'PUBLISHED',
            },
            select: { id: true },
          })
        ).id;

      // The author's chosen category is merged with any admin-supplied categories.
      await addCategoryAssignments(tx, articleId, [
        ...new Set([
          ...(input.categorySlugs ?? []),
          ...(submission.proposedCategorySlug ? [submission.proposedCategorySlug] : []),
        ]),
      ]);

      const updated = await tx.articleSubmission.update({
        where: { id: submission.id },
        data: { articleId },
        include: submissionInclude,
      });

      await tx.adminLog.create({
        data: {
          adminId: input.reviewerId,
          action: 'ARTICLE_SUBMISSION_APPROVED',
          targetType: 'ARTICLE_SUBMISSION',
          targetId: submission.id,
          metadata: { articleId, sourceUrl: submission.sourceUrl },
        },
      });

      return toAdminSubmissionDto(updated);
    });
  },

  /** Rejects a pending submission and writes the audit entry in one transaction. */
  async rejectSubmission(input: {
    submissionId: string;
    reviewerId: string;
    reason?: string;
  }): Promise<AdminArticleSubmissionDto | null> {
    return prisma.$transaction(async (tx) => {
      const claimed = await tx.articleSubmission.updateMany({
        where: { id: input.submissionId, status: 'PENDING' },
        data: {
          status: 'REJECTED',
          reviewedById: input.reviewerId,
          reviewedAt: new Date(),
          reviewReason: input.reason ?? null,
        },
      });

      if (claimed.count !== 1) {
        return null;
      }

      const updated = await tx.articleSubmission.findUniqueOrThrow({
        where: { id: input.submissionId },
        include: submissionInclude,
      });

      await tx.adminLog.create({
        data: {
          adminId: input.reviewerId,
          action: 'ARTICLE_SUBMISSION_REJECTED',
          targetType: 'ARTICLE_SUBMISSION',
          targetId: input.submissionId,
          metadata: input.reason ? { reason: input.reason } : {},
        },
      });

      return toAdminSubmissionDto(updated);
    });
  },
};
