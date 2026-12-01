import { HttpError } from '../../shared/errors/http-error';
import { articlesRepository } from './articles.repository';
import type { ArticleQueryInput, CreateArticleInput } from './articles.validation';

export const articlesService = {
  listArticles(query: ArticleQueryInput) {
    return articlesRepository.findAll(query);
  },

  async getArticle(id: string) {
    const article = await articlesRepository.findById(id);
    if (!article) {
      throw new HttpError(404, 'Article not found.', 'ARTICLE_NOT_FOUND');
    }
    return article;
  },

  createArticle(input: CreateArticleInput) {
    return articlesRepository.create(input);
  },

  listCategories() {
    return articlesRepository.findCategories();
  },
};
