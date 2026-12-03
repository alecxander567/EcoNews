import { HttpError } from '../../shared/errors/http-error';
import { toArticleCategoryDto, toArticleDetailDto, toArticleListItemDto } from './articles.mapper';
import { articlesRepository } from './articles.repository';
import type { ArticleQueryInput } from './articles.validation';

export const articlesService = {
  async listArticles(query: ArticleQueryInput) {
    const page = await articlesRepository.findPage(query);

    return {
      ...page,
      items: page.items.map(toArticleListItemDto),
    };
  },

  async getArticle(id: string) {
    const article = await articlesRepository.findPublishedById(id);
    if (!article) {
      throw new HttpError(404, 'Article not found.', 'ARTICLE_NOT_FOUND');
    }
    return toArticleDetailDto(article);
  },

  async listCategories() {
    const categories = await articlesRepository.findCategories();

    return categories.map(toArticleCategoryDto);
  },
};
