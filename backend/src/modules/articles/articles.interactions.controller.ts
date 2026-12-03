import type { Response } from 'express';

import { asyncHandler } from '../../shared/utils/async-handler';
import { sendSuccess } from '../../shared/utils/response';
import type { AuthenticatedContext } from '../auth/auth.types';
import { articleInteractionsService } from './articles.interactions.service';
import type {
  ArticleIdParamsInput,
  CommentParamsInput,
  CreateCommentInput,
  CreateSubmissionInput,
  UpdateCommentInput,
  VoteInput,
} from './articles.interactions.validation';
import type { PaginationQueryInput } from './articles.validation';

function authenticatedUserId(res: Response): string {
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

export const voteOnArticle = asyncHandler(async (_req, res) => {
  const { id } = params<ArticleIdParamsInput>(res);
  sendSuccess(
    res,
    await articleInteractionsService.vote(id, authenticatedUserId(res), body<VoteInput>(res)),
  );
});

export const removeArticleVote = asyncHandler(async (_req, res) => {
  const { id } = params<ArticleIdParamsInput>(res);
  sendSuccess(res, await articleInteractionsService.removeVote(id, authenticatedUserId(res)));
});

export const addArticleBookmark = asyncHandler(async (_req, res) => {
  const { id } = params<ArticleIdParamsInput>(res);
  sendSuccess(res, await articleInteractionsService.addBookmark(id, authenticatedUserId(res)));
});

export const removeArticleBookmark = asyncHandler(async (_req, res) => {
  const { id } = params<ArticleIdParamsInput>(res);
  sendSuccess(res, await articleInteractionsService.removeBookmark(id, authenticatedUserId(res)));
});

export const listArticleComments = asyncHandler(async (_req, res) => {
  const { id } = params<ArticleIdParamsInput>(res);
  const { page, limit } = query<PaginationQueryInput>(res);
  sendSuccess(res, await articleInteractionsService.listComments(id, page, limit));
});

export const createArticleComment = asyncHandler(async (_req, res) => {
  const { id } = params<ArticleIdParamsInput>(res);
  const comment = await articleInteractionsService.createComment(
    id,
    authenticatedUserId(res),
    body<CreateCommentInput>(res),
  );
  sendSuccess(res, comment, 201);
});

export const updateArticleComment = asyncHandler(async (_req, res) => {
  const { id, commentId } = params<CommentParamsInput>(res);
  sendSuccess(
    res,
    await articleInteractionsService.updateComment(
      id,
      commentId,
      authenticatedUserId(res),
      body<UpdateCommentInput>(res),
    ),
  );
});

export const deleteArticleComment = asyncHandler(async (_req, res) => {
  const { id, commentId } = params<CommentParamsInput>(res);
  await articleInteractionsService.deleteComment(id, commentId, authenticatedUserId(res));
  sendSuccess(res, { deleted: true });
});

export const createArticleSubmission = asyncHandler(async (_req, res) => {
  const submission = await articleInteractionsService.submitArticle(
    authenticatedUserId(res),
    body<CreateSubmissionInput>(res),
  );
  sendSuccess(res, submission, 201);
});

export const listMyArticleSubmissions = asyncHandler(async (_req, res) => {
  const { page, limit } = query<PaginationQueryInput>(res);
  sendSuccess(
    res,
    await articleInteractionsService.listMySubmissions(authenticatedUserId(res), page, limit),
  );
});
