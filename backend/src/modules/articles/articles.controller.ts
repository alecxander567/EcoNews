import type { AuthenticatedContext } from '../auth/auth.types';
import { asyncHandler } from '../../shared/utils/async-handler';
import { sendSuccess } from '../../shared/utils/response';
import { articleActionsService } from './articles.actions.service';
import { articlesService } from './articles.service';
import type { ArticleQueryInput } from './articles.validation';

function viewerId(res: { locals: Record<string, unknown> }): string | null {
  return (res.locals.auth as AuthenticatedContext | undefined)?.userId ?? null;
}

export const listArticles = asyncHandler(async (_req, res) => {
  const query = res.locals.query as ArticleQueryInput;
  sendSuccess(res, await articlesService.listArticles(query, viewerId(res)));
});

export const getArticle = asyncHandler(async (req, res) => {
  const id = req.params.id;
  sendSuccess(res, await articlesService.getArticle(Array.isArray(id) ? id[0] : id, viewerId(res)));
});

export const getArticleAction = asyncHandler(async (req, res) => {
  const id = req.params.id;
  sendSuccess(res, await articleActionsService.getAction(Array.isArray(id) ? id[0] : id));
});

export const listBookmarks = asyncHandler(async (_req, res) => {
  const query = res.locals.query as { page: number; limit: number };
  sendSuccess(res, await articlesService.listBookmarks(viewerId(res)!, query.page, query.limit));
});

export const listCategories = asyncHandler(async (_req, res) => {
  sendSuccess(res, await articlesService.listCategories());
});
