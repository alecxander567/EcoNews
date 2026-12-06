import type { Response } from 'express';

import { asyncHandler } from '../../shared/utils/async-handler';
import { sendSuccess } from '../../shared/utils/response';
import type { AuthenticatedContext } from '../auth/auth.types';
import { articleReviewService } from './articles.review.service';
import type {
  ApproveSubmissionInput,
  RejectSubmissionInput,
  SubmissionIdParamsInput,
  SubmissionQueueQueryInput,
} from './articles.review.validation';

function reviewerId(res: Response): string {
  return (res.locals.auth as AuthenticatedContext).userId;
}

function body<T>(res: Response): T {
  return res.locals.body as T;
}

function params<T>(res: Response): T {
  return res.locals.params as T;
}

function query<T>(res: Response): T {
  return res.locals.query as T;
}

export const listAdminSubmissions = asyncHandler(async (_req, res) => {
  sendSuccess(
    res,
    await articleReviewService.listSubmissions(query<SubmissionQueueQueryInput>(res)),
  );
});

export const approveAdminSubmission = asyncHandler(async (_req, res) => {
  const { submissionId } = params<SubmissionIdParamsInput>(res);

  sendSuccess(
    res,
    await articleReviewService.approveSubmission(
      submissionId,
      reviewerId(res),
      body<ApproveSubmissionInput>(res),
    ),
  );
});

export const rejectAdminSubmission = asyncHandler(async (_req, res) => {
  const { submissionId } = params<SubmissionIdParamsInput>(res);

  sendSuccess(
    res,
    await articleReviewService.rejectSubmission(
      submissionId,
      reviewerId(res),
      body<RejectSubmissionInput>(res),
    ),
  );
});
