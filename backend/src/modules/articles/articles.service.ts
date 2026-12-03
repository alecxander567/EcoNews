import { HttpError } from '../../shared/errors/http-error';
import { toArticleCategoryDto, toArticleDetailDto, toArticleListItemDto } from './articles.mapper';
import { articlesRepository } from './articles.repository';
import type { ArticleQueryInput } from './articles.validation';

export const articlesService = {
  async listArticles(query: ArticleQueryInput, viewerId: string | null) {
    const page = await articlesRepository.findPage(query, viewerId);

    return {
      ...page,
      items: page.items.map((article) => toArticleListItemDto(article, viewerId)),
    };
  },

  async getArticle(id: string, viewerId: string | null) {
    const article = await articlesRepository.findPublishedById(id, viewerId);
    if (!article) {
      throw new HttpError(404, 'Article not found.', 'ARTICLE_NOT_FOUND');
    }
    const stats = await articlesRepository.findDetailStats(article.id);
    return toArticleDetailDto(article, stats, viewerId);
  },

  async listBookmarks(userId: string, page: number, limit: number) {
    const bookmarks = await articlesRepository.findBookmarkedPage(userId, page, limit);

    return {
      ...bookmarks,
      items: bookmarks.items.map((article) => toArticleListItemDto(article, userId)),
    };
  },

  async listCategories() {
    const categories = await articlesRepository.findCategories();

    return categories.map(toArticleCategoryDto);
  },
};
