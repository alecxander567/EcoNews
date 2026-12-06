import { HttpError } from '../../shared/errors/http-error';
import { toArticleCategoryDto, toArticleDetailDto, toArticleListItemDto } from './articles.mapper';
import { articlesRepository } from './articles.repository';
import type { CategoryInterestDto, UserInterestAnalyticsDto } from './articles.types';
import type { ArticleQueryInput } from './articles.validation';

const VIEW_DEDUPE_WINDOW_MS = 30 * 60 * 1000;
const RECENT_READ_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

interface CategoryAccumulator {
  id: string;
  name: string;
  slug: string;
  readArticleIds: Set<string>;
  bookmarkedArticleIds: Set<string>;
}

function ensureCategoryEntry(
  map: Map<string, CategoryAccumulator>,
  category: { id: string; name: string; slug: string },
): CategoryAccumulator {
  const existing = map.get(category.id);

  if (existing) {
    return existing;
  }

  const created: CategoryAccumulator = {
    ...category,
    readArticleIds: new Set<string>(),
    bookmarkedArticleIds: new Set<string>(),
  };
  map.set(category.id, created);
  return created;
}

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

    if (viewerId) {
      await articlesRepository.recordAuthenticatedView(article.id, viewerId, VIEW_DEDUPE_WINDOW_MS);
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

  async getUserInterestAnalytics(userId: string): Promise<UserInterestAnalyticsDto> {
    const { views, bookmarks } = await articlesRepository.findUserInterestSources(userId);
    const recentCutoff = Date.now() - RECENT_READ_WINDOW_MS;

    const readArticleIds = new Set<string>();
    const recentReadArticleIds = new Set<string>();
    const bookmarkedArticleIds = new Set<string>();
    const byCategory = new Map<string, CategoryAccumulator>();

    for (const view of views) {
      readArticleIds.add(view.articleId);

      if (view.viewedAt.getTime() >= recentCutoff) {
        recentReadArticleIds.add(view.articleId);
      }

      for (const category of view.categories) {
        ensureCategoryEntry(byCategory, category).readArticleIds.add(view.articleId);
      }
    }

    for (const bookmark of bookmarks) {
      bookmarkedArticleIds.add(bookmark.articleId);

      for (const category of bookmark.categories) {
        ensureCategoryEntry(byCategory, category).bookmarkedArticleIds.add(bookmark.articleId);
      }
    }

    const rawCategories = [...byCategory.values()].map((entry) => {
      const reads = entry.readArticleIds.size;
      const bookmarkCount = entry.bookmarkedArticleIds.size;
      return {
        id: entry.id,
        name: entry.name,
        slug: entry.slug,
        reads,
        bookmarks: bookmarkCount,
        totalInteractions: reads + bookmarkCount,
      };
    });

    const totalCategoryInteractions = rawCategories.reduce(
      (sum, entry) => sum + entry.totalInteractions,
      0,
    );

    const categories: CategoryInterestDto[] = rawCategories
      .map((entry) => ({
        ...entry,
        sharePercent:
          totalCategoryInteractions > 0
            ? Math.round((entry.totalInteractions / totalCategoryInteractions) * 100)
            : 0,
      }))
      .sort(
        (left, right) =>
          right.totalInteractions - left.totalInteractions ||
          right.bookmarks - left.bookmarks ||
          right.reads - left.reads ||
          left.name.localeCompare(right.name),
      );

    const top = categories[0];

    return {
      articlesReadCount: readArticleIds.size,
      totalViewsCount: views.length,
      bookmarkedCount: bookmarkedArticleIds.size,
      recentReads30d: recentReadArticleIds.size,
      topCategory: top ? { id: top.id, name: top.name, slug: top.slug } : null,
      categories,
    };
  },
};
