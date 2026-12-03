import { Router } from 'express';

import { validate } from '../../shared/middleware/validate.middleware';
import { getArticle, listArticles, listCategories } from './articles.controller';
import { articleQuerySchema } from './articles.validation';

export const articlesRouter = Router();

articlesRouter.get('/', validate(articleQuerySchema, 'query', 'query'), listArticles);
articlesRouter.get('/categories', listCategories);
articlesRouter.get('/:id', getArticle);
