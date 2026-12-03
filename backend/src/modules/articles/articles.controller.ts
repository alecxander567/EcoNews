import { asyncHandler } from '../../shared/utils/async-handler';
import { sendSuccess } from '../../shared/utils/response';
import { articlesService } from './articles.service';
import type { ArticleQueryInput } from './articles.validation';

export const listArticles = asyncHandler(async (_req, res) => {
  const query = res.locals.query as ArticleQueryInput;
  sendSuccess(res, await articlesService.listArticles(query));
});

export const getArticle = asyncHandler(async (req, res) => {
  const id = req.params.id;
  sendSuccess(res, await articlesService.getArticle(Array.isArray(id) ? id[0] : id));
});

export const listCategories = asyncHandler(async (_req, res) => {
  sendSuccess(res, await articlesService.listCategories());
});
