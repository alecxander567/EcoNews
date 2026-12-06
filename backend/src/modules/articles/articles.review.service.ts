import { Prisma } from '@prisma/client';

import { HttpError } from '../../shared/errors/http-error';
import { notificationsService } from '../notifications/notifications.service';
import { articleReviewRepository } from './articles.review.repository';
import type { AdminArticleSubmissionDto, PaginatedAdminSubmissions } from './articles.review.types';
import type {
  ApproveSubmissionInput,
  RejectSubmissionInput,
  SubmissionQueueQueryInput,
} from './articles.review.validation';

function alreadyReviewed(): HttpError {
  return new HttpError(409, 'This submission was already reviewed.', 'SUBMISSION_ALREADY_REVIEWED');
}

function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

async function notifySubmitter(
  submission: AdminArticleSubmissionDto,
  decision: 'APPROVED' | 'REJECTED',
): Promise<void> {
  if (!submission.submitter) {
    return;
  }

  // An approved story points at the published article so the inbox can open it.
  const articleId = decision === 'APPROVED' ? submission.articleId : null;

  await notificationsService.notify({
    userId: submission.submitter.userId,
    type: decision === 'APPROVED' ? 'ARTICLE_SUBMISSION_APPROVED' : 'ARTICLE_SUBMISSION_REJECTED',
    referenceType: articleId ? 'ARTICLE' : 'ARTICLE_SUBMISSION',
    referenceId: articleId ?? submission.id,
    dedupeKey: `submission_review:${submission.id}:${decision}`,
  });
}

export const articleReviewService = {
  listSubmissions(query: SubmissionQueueQueryInput): Promise<PaginatedAdminSubmissions> {
    return articleReviewRepository.findSubmissionQueue(
      { status: query.status },
      query.page,
      query.limit,
    );
  },

  async approveSubmission(
    submissionId: string,
    reviewerId: string,
    input: ApproveSubmissionInput,
  ): Promise<AdminArticleSubmissionDto> {
    let submission: AdminArticleSubmissionDto | null;

    try {
      submission = await articleReviewRepository.approveSubmission({
        submissionId,
        reviewerId,
        title: input.title,
        summary: input.summary,
        imageUrl: input.imageUrl,
        categorySlugs: input.categorySlugs,
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new HttpError(
          409,
          'An article with this URL already exists.',
          'ARTICLE_ALREADY_EXISTS',
        );
      }
      throw error;
    }

    if (!submission) {
      throw alreadyReviewed();
    }

    await notifySubmitter(submission, 'APPROVED');

    return submission;
  },

  async rejectSubmission(
    submissionId: string,
    reviewerId: string,
    input: RejectSubmissionInput,
  ): Promise<AdminArticleSubmissionDto> {
    const submission = await articleReviewRepository.rejectSubmission({
      submissionId,
      reviewerId,
      reason: input.reason,
    });

    if (!submission) {
      throw alreadyReviewed();
    }

    await notifySubmitter(submission, 'REJECTED');

    return submission;
  },
};
