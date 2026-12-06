import { Prisma } from '@prisma/client';

import { HttpError } from '../../shared/errors/http-error';
import { articlesRepository } from './articles.repository';
import { articleInteractionsRepository } from './articles.interactions.repository';
import { notificationsService } from '../notifications/notifications.service';
import { toArticleCommentDto, toArticleSubmissionDto } from './articles.interactions.mapper';
import type {
  ArticleCommentDto,
  ArticleSubmissionDto,
  BookmarkStateDto,
  PaginatedResult,
  VoteSummaryDto,
} from './articles.interactions.types';
import type {
  CreateCommentInput,
  CreateSubmissionInput,
  UpdateCommentInput,
  VoteInput,
} from './articles.interactions.validation';
import { hashArticleUrl, normalizeArticleUrl } from './articles.url';
import { assertSafeHttpUrl, UrlSafetyError } from '../../infrastructure/news/url-safety';

async function assertPublishedArticle(articleId: string): Promise<void> {
  if (!(await articlesRepository.existsPublishedById(articleId))) {
    throw new HttpError(404, 'Article not found.', 'ARTICLE_NOT_FOUND');
  }
}

function duplicateSubmissionError(): HttpError {
  return new HttpError(409, 'You already submitted this article.', 'SUBMISSION_ALREADY_EXISTS');
}

export const articleInteractionsService = {
  async vote(articleId: string, userId: string, input: VoteInput): Promise<VoteSummaryDto> {
    await assertPublishedArticle(articleId);
    await articleInteractionsRepository.upsertVote(articleId, userId, input.vote);

    const authorId = await articleInteractionsRepository.findArticleAuthorId(articleId);

    if (authorId && authorId !== userId) {
      await notificationsService.notify({
        userId: authorId,
        type: input.vote === 'UPVOTE' ? 'ARTICLE_UPVOTE' : 'ARTICLE_DOWNVOTE',
        actorId: userId,
        referenceType: 'ARTICLE',
        referenceId: articleId,
        dedupeKey: `article_vote:${articleId}:${userId}:${input.vote}`,
      });
    }

    return articleInteractionsRepository.voteSummary(articleId, userId);
  },

  async removeVote(articleId: string, userId: string): Promise<VoteSummaryDto> {
    await assertPublishedArticle(articleId);
    await articleInteractionsRepository.deleteVote(articleId, userId);

    return articleInteractionsRepository.voteSummary(articleId, userId);
  },

  async addBookmark(articleId: string, userId: string): Promise<BookmarkStateDto> {
    await assertPublishedArticle(articleId);
    await articleInteractionsRepository.addBookmark(articleId, userId);

    return { articleId, bookmarked: true };
  },

  async removeBookmark(articleId: string, userId: string): Promise<BookmarkStateDto> {
    await assertPublishedArticle(articleId);
    await articleInteractionsRepository.removeBookmark(articleId, userId);

    return { articleId, bookmarked: false };
  },

  async listComments(
    articleId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedResult<ArticleCommentDto>> {
    await assertPublishedArticle(articleId);
    const comments = await articleInteractionsRepository.findCommentThread(articleId, page, limit);

    return {
      ...comments,
      items: comments.items.map(toArticleCommentDto),
    };
  },

  async createComment(
    articleId: string,
    userId: string,
    input: CreateCommentInput,
  ): Promise<ArticleCommentDto> {
    await assertPublishedArticle(articleId);

    let parentAuthorId: string | null = null;

    if (input.parentCommentId) {
      const parent = await articleInteractionsRepository.findParentComment(
        input.parentCommentId,
        articleId,
      );

      if (!parent) {
        throw new HttpError(400, 'Parent comment was not found.', 'INVALID_PARENT_COMMENT');
      }

      parentAuthorId = parent.userId;
    }

    const comment = await articleInteractionsRepository.createComment({
      articleId,
      userId,
      content: input.content,
      parentCommentId: input.parentCommentId,
    });

    const articleAuthorId = await articleInteractionsRepository.findArticleAuthorId(articleId);
    const recipients = new Set(
      [articleAuthorId, parentAuthorId].filter(
        (recipientId): recipientId is string => Boolean(recipientId) && recipientId !== userId,
      ),
    );

    await Promise.all(
      [...recipients].map((recipientId) =>
        notificationsService.notify({
          userId: recipientId,
          type: 'ARTICLE_COMMENT',
          actorId: userId,
          referenceType: 'ARTICLE',
          referenceId: articleId,
          dedupeKey: `article_comment:${comment.id}:${recipientId}`,
        }),
      ),
    );

    return toArticleCommentDto(comment);
  },

  async updateComment(
    articleId: string,
    commentId: string,
    userId: string,
    input: UpdateCommentInput,
  ): Promise<ArticleCommentDto> {
    const comment = await articleInteractionsRepository.findCommentById(commentId);

    if (!comment || comment.articleId !== articleId || comment.deletedAt) {
      throw new HttpError(404, 'Comment not found.', 'COMMENT_NOT_FOUND');
    }

    if (comment.userId !== userId) {
      throw new HttpError(403, 'You can only edit your own comments.', 'COMMENT_FORBIDDEN');
    }

    const updated = await articleInteractionsRepository.updateComment(commentId, input.content);

    return toArticleCommentDto(updated);
  },

  async deleteComment(articleId: string, commentId: string, userId: string): Promise<void> {
    const comment = await articleInteractionsRepository.findCommentById(commentId);

    if (!comment || comment.articleId !== articleId || comment.deletedAt) {
      throw new HttpError(404, 'Comment not found.', 'COMMENT_NOT_FOUND');
    }

    if (comment.userId !== userId) {
      throw new HttpError(403, 'You can only delete your own comments.', 'COMMENT_FORBIDDEN');
    }

    await articleInteractionsRepository.softDeleteComment(commentId);
  },

  async submitArticle(userId: string, input: CreateSubmissionInput): Promise<ArticleSubmissionDto> {
    const normalized = normalizeArticleUrl(input.sourceUrl);

    if (!normalized || normalized.length > 2048) {
      throw new HttpError(400, 'Enter a valid HTTP or HTTPS article URL.', 'INVALID_ARTICLE_URL');
    }

    // Reject private-network and local destinations before a submission is stored.
    try {
      assertSafeHttpUrl(new URL(normalized));
    } catch (error) {
      if (error instanceof UrlSafetyError) {
        throw new HttpError(400, error.message, 'UNSAFE_ARTICLE_URL');
      }
      throw error;
    }

    const sourceUrlHash = hashArticleUrl(normalized);

    // Categories are reference data; an unknown slug is a client mistake.
    if (
      input.categorySlug &&
      !(await articleInteractionsRepository.findCategoryBySlug(input.categorySlug))
    ) {
      throw new HttpError(400, 'Unknown article category.', 'INVALID_CATEGORY');
    }

    if (await articleInteractionsRepository.findArticleByCanonicalUrl(normalized)) {
      throw new HttpError(409, 'This article is already on EcoNews.', 'ARTICLE_ALREADY_EXISTS');
    }

    if (await articleInteractionsRepository.findDuplicateSubmission(userId, sourceUrlHash)) {
      throw duplicateSubmissionError();
    }

    try {
      const submission = await articleInteractionsRepository.createSubmission({
        submittedById: userId,
        sourceUrl: normalized,
        sourceUrlHash,
        proposedTitle: input.proposedTitle,
        proposedSummary: input.summary,
        proposedImageUrl: input.imageUrl,
        proposedCategorySlug: input.categorySlug,
      });

      // Platform staff hear about every new submission; failure never blocks it.
      await notificationsService.notifySubmissionPending({
        submissionId: submission.id,
        submitterId: userId,
      });

      return toArticleSubmissionDto(submission);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw duplicateSubmissionError();
      }
      throw error;
    }
  },

  async listMySubmissions(
    userId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedResult<ArticleSubmissionDto>> {
    const submissions = await articleInteractionsRepository.findSubmissionPage(userId, page, limit);

    return {
      ...submissions,
      items: submissions.items.map(toArticleSubmissionDto),
    };
  },
};
