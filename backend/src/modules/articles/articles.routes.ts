import { Router } from 'express';

import {
  articlePreviewRateLimiter,
  articleSubmissionRateLimiter,
  articleWriteRateLimiter,
} from '../../shared/middleware/rate-limit.middleware';
import { validate } from '../../shared/middleware/validate.middleware';
import { authenticate, optionalAuthenticate } from '../auth/auth.middleware';
import {
  getArticle,
  getArticleAction,
  listArticles,
  listBookmarks,
  listCategories,
} from './articles.controller';
import {
  addArticleBookmark,
  createArticleComment,
  createArticleSubmission,
  deleteArticleComment,
  listArticleComments,
  listMyArticleSubmissions,
  removeArticleBookmark,
  removeArticleVote,
  updateArticleComment,
  voteOnArticle,
} from './articles.interactions.controller';
import {
  articleIdParamsSchema,
  commentParamsSchema,
  createCommentSchema,
  createSubmissionSchema,
  updateCommentSchema,
  voteSchema,
} from './articles.interactions.validation';
import { articleQuerySchema, paginationQuerySchema } from './articles.validation';
import {
  listArticleSourceHealth,
  previewArticleUrl,
  runArticleIngestion,
} from './articles.ingestion.controller';
import { requireIngestionToken } from './articles.ingestion.middleware';
import { ingestionRunSchema, urlPreviewSchema } from './articles.ingestion.validation';

export const articlesRouter = Router();

articlesRouter.get(
  '/',
  optionalAuthenticate,
  validate(articleQuerySchema, 'query', 'query'),
  listArticles,
);
articlesRouter.get('/categories', listCategories);
articlesRouter.post(
  '/url-preview',
  authenticate,
  articlePreviewRateLimiter,
  validate(urlPreviewSchema, 'body', 'body'),
  previewArticleUrl,
);
articlesRouter.post(
  '/ingestion/run',
  requireIngestionToken,
  validate(ingestionRunSchema, 'body', 'body'),
  runArticleIngestion,
);
articlesRouter.get('/ingestion/sources', requireIngestionToken, listArticleSourceHealth);
articlesRouter.get(
  '/bookmarks',
  authenticate,
  validate(paginationQuerySchema, 'query', 'query'),
  listBookmarks,
);
articlesRouter.get(
  '/submissions/mine',
  authenticate,
  validate(paginationQuerySchema, 'query', 'query'),
  listMyArticleSubmissions,
);
articlesRouter.post(
  '/submissions',
  authenticate,
  articleSubmissionRateLimiter,
  validate(createSubmissionSchema, 'body', 'body'),
  createArticleSubmission,
);

articlesRouter.get(
  '/:id/comments',
  validate(articleIdParamsSchema, 'params', 'params'),
  validate(paginationQuerySchema, 'query', 'query'),
  listArticleComments,
);
articlesRouter.post(
  '/:id/comments',
  authenticate,
  articleWriteRateLimiter,
  validate(articleIdParamsSchema, 'params', 'params'),
  validate(createCommentSchema, 'body', 'body'),
  createArticleComment,
);
articlesRouter.patch(
  '/:id/comments/:commentId',
  authenticate,
  articleWriteRateLimiter,
  validate(commentParamsSchema, 'params', 'params'),
  validate(updateCommentSchema, 'body', 'body'),
  updateArticleComment,
);
articlesRouter.delete(
  '/:id/comments/:commentId',
  authenticate,
  articleWriteRateLimiter,
  validate(commentParamsSchema, 'params', 'params'),
  deleteArticleComment,
);

articlesRouter.put(
  '/:id/vote',
  authenticate,
  articleWriteRateLimiter,
  validate(articleIdParamsSchema, 'params', 'params'),
  validate(voteSchema, 'body', 'body'),
  voteOnArticle,
);
articlesRouter.delete(
  '/:id/vote',
  authenticate,
  articleWriteRateLimiter,
  validate(articleIdParamsSchema, 'params', 'params'),
  removeArticleVote,
);
articlesRouter.put(
  '/:id/bookmark',
  authenticate,
  articleWriteRateLimiter,
  validate(articleIdParamsSchema, 'params', 'params'),
  addArticleBookmark,
);
articlesRouter.delete(
  '/:id/bookmark',
  authenticate,
  articleWriteRateLimiter,
  validate(articleIdParamsSchema, 'params', 'params'),
  removeArticleBookmark,
);

articlesRouter.get(
  '/:id/action',
  optionalAuthenticate,
  articlePreviewRateLimiter,
  getArticleAction,
);
articlesRouter.get('/:id', optionalAuthenticate, getArticle);
