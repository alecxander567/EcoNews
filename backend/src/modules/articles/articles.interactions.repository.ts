import type { VoteType } from '@prisma/client';

import { prisma } from '../../infrastructure/database/prisma';
import {
  commentAuthorInclude,
  type CommentRecord,
  type PaginatedResult,
  type SubmissionRecord,
  type VoteSummaryDto,
} from './articles.interactions.types';

export const articleInteractionsRepository = {
  async upsertVote(articleId: string, userId: string, vote: VoteType): Promise<void> {
    await prisma.articleVote.upsert({
      where: { articleId_userId: { articleId, userId } },
      create: { articleId, userId, vote },
      update: { vote },
    });
  },

  async deleteVote(articleId: string, userId: string): Promise<void> {
    await prisma.articleVote.deleteMany({ where: { articleId, userId } });
  },

  async voteSummary(articleId: string, userId: string): Promise<VoteSummaryDto> {
    const [upvotes, downvotes, viewerVote] = await prisma.$transaction([
      prisma.articleVote.count({ where: { articleId, vote: 'UPVOTE' } }),
      prisma.articleVote.count({ where: { articleId, vote: 'DOWNVOTE' } }),
      prisma.articleVote.findUnique({
        where: { articleId_userId: { articleId, userId } },
        select: { vote: true },
      }),
    ]);

    return {
      articleId,
      upvotes,
      downvotes,
      score: upvotes - downvotes,
      viewerVote: viewerVote?.vote ?? null,
    };
  },

  async addBookmark(articleId: string, userId: string): Promise<void> {
    await prisma.articleBookmark.upsert({
      where: { userId_articleId: { userId, articleId } },
      create: { userId, articleId },
      update: {},
    });
  },

  async removeBookmark(articleId: string, userId: string): Promise<void> {
    await prisma.articleBookmark.deleteMany({ where: { userId, articleId } });
  },

  async findCommentThread(
    articleId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedResult<CommentRecord>> {
    const where = { articleId, deletedAt: null };
    const [items, total] = await prisma.$transaction([
      prisma.articleComment.findMany({
        where,
        include: commentAuthorInclude,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.articleComment.count({ where }),
    ]);

    return {
      items,
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  },

  findCommentById(commentId: string): Promise<CommentRecord | null> {
    return prisma.articleComment.findUnique({
      where: { id: commentId },
      include: commentAuthorInclude,
    });
  },

  findParentComment(parentCommentId: string, articleId: string) {
    return prisma.articleComment.findFirst({
      where: { id: parentCommentId, articleId, deletedAt: null },
      select: { id: true, userId: true },
    });
  },

  findArticleAuthorId(articleId: string): Promise<string | null> {
    return prisma.article
      .findUnique({
        where: { id: articleId },
        select: { submittedById: true },
      })
      .then((article) => article?.submittedById ?? null);
  },

  createComment(input: {
    articleId: string;
    userId: string;
    content: string;
    parentCommentId?: string;
  }): Promise<CommentRecord> {
    return prisma.articleComment.create({
      data: input,
      include: commentAuthorInclude,
    });
  },

  updateComment(commentId: string, content: string): Promise<CommentRecord> {
    return prisma.articleComment.update({
      where: { id: commentId },
      data: { content },
      include: commentAuthorInclude,
    });
  },

  async softDeleteComment(commentId: string): Promise<void> {
    await prisma.articleComment.update({
      where: { id: commentId },
      data: { deletedAt: new Date() },
    });
  },

  findArticleByCanonicalUrl(canonicalUrl: string) {
    return prisma.article.findUnique({
      where: { canonicalUrl },
      select: { id: true },
    });
  },

  findCategoryBySlug(slug: string): Promise<{ id: string } | null> {
    return prisma.articleCategory.findUnique({
      where: { slug },
      select: { id: true },
    });
  },

  findDuplicateSubmission(userId: string, sourceUrlHash: string) {
    return prisma.articleSubmission.findFirst({
      where: {
        submittedById: userId,
        sourceUrlHash,
        status: { in: ['PENDING', 'APPROVED'] },
      },
      select: { id: true, status: true },
    });
  },

  createSubmission(input: {
    submittedById: string;
    sourceUrl: string;
    sourceUrlHash: string;
    proposedTitle?: string;
    proposedSummary?: string;
    proposedImageUrl?: string;
    proposedCategorySlug?: string;
  }): Promise<SubmissionRecord> {
    return prisma.articleSubmission.create({ data: input });
  },

  async findSubmissionPage(
    userId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedResult<SubmissionRecord>> {
    const where = { submittedById: userId };
    const [items, total] = await prisma.$transaction([
      prisma.articleSubmission.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.articleSubmission.count({ where }),
    ]);

    return {
      items,
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  },
};
