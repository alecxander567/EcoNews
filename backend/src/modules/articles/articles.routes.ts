import { Router } from 'express';

import { validate } from '../../shared/middleware/validate.middleware';
import {
  createArticle,
  getArticle,
  listArticles,
  listCategories,
} from './articles.controller';
import { articleQuerySchema, createArticleSchema } from './articles.validation';

export const articlesRouter = Router();

articlesRouter.get('/', validate(articleQuerySchema, 'query', 'query'), listArticles);
articlesRouter.post('/', validate(createArticleSchema, 'body', 'body'), createArticle);
articlesRouter.get('/categories', listCategories);
articlesRouter.get('/:id', getArticle);
