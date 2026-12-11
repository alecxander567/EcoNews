import { Prisma } from '@prisma/client';

import { prisma } from '../../infrastructure/database/prisma';
import {
  articleDetailInclude,
  articleListInclude,
  type ArticleCategoryRecord,
  type ArticleDetailRecord,
  type ArticleDetailStatsDto,
  type ArticleListRecord,
  type ArticleQuery,
  type Paginated,
  type ArticleActionSourceDto,
  type UserInterestArticleRecord,
  type UserInterestViewRecord,
} from './articles.types';

function parseActionSources(value: Prisma.JsonValue | null): ArticleActionSourceDto[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .flatMap((entry) => {
      if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
        return [];
      }

      const title = 'title' in entry ? entry.title : null;
      const url = 'url' in entry ? entry.url : null;

      if (typeof title !== 'string' || typeof url !== 'string') {
        return [];
      }

      return [{ title, url }];
    })
    .slice(0, 5);
}

function buildWhere(query: ArticleQuery): Prisma.ArticleWhereInput {
  const where: Prisma.ArticleWhereInput = { status: 'PUBLISHED' };

  if (query.category) {
    where.categoryAssignments = {
      some: { category: { slug: query.category } },
    };
  }

  if (query.search) {
    // PostgreSQL is case-sensitive by default; matching MySQL's old collation
    // behavior keeps feed search familiar.
    where.OR = [
      { title: { contains: query.search, mode: 'insensitive' } },
      { summary: { contains: query.search, mode: 'insensitive' } },
      { contentExcerpt: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  return where;
}

export const articlesRepository = {
  async findPage(
    query: ArticleQuery,
    viewerId: string | null,
  ): Promise<Paginated<ArticleListRecord>> {
    const where = buildWhere(query);

    const [items, total] = await prisma.$transaction([
      prisma.article.findMany({
        where,
        include: articleListInclude(viewerId),
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      prisma.article.count({ where }),
    ]);

    return {
      items,
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    };
  },

  async findBookmarkedPage(
    userId: string,
    page: number,
    limit: number,
  ): Promise<Paginated<ArticleListRecord>> {
    const where = { userId, article: { status: 'PUBLISHED' as const } };

    const [bookmarks, total] = await prisma.$transaction([
      prisma.articleBookmark.findMany({
        where,
        include: { article: { include: articleListInclude(userId) } },
        orderBy: [{ createdAt: 'desc' }, { articleId: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.articleBookmark.count({ where }),
    ]);

    return {
      items: bookmarks.map((bookmark) => bookmark.article),
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  },

  findPublishedById(id: string, viewerId: string | null): Promise<ArticleDetailRecord | null> {
    return prisma.article.findFirst({
      where: { id, status: 'PUBLISHED' },
      include: articleDetailInclude(viewerId),
    });
  },

  async findActionContext(id: string): Promise<{
    title: string;
    summary: string | null;
    excerpt: string | null;
    actionNote: string | null;
    actionSources: ArticleActionSourceDto[];
    categories: Array<{ name: string; slug: string }>;
  } | null> {
    const article = await prisma.article.findFirst({
      where: { id, status: 'PUBLISHED' },
      select: {
        title: true,
        summary: true,
        contentExcerpt: true,
        actionNote: true,
        actionSources: true,
        categoryAssignments: {
          select: { category: { select: { name: true, slug: true } } },
        },
      },
    });

    if (!article) {
      return null;
    }

    return {
      title: article.title,
      summary: article.summary,
      excerpt: article.contentExcerpt,
      actionNote: article.actionNote,
      actionSources: parseActionSources(article.actionSources),
      categories: article.categoryAssignments.map((assignment) => assignment.category),
    };
  },

  /** Writes the note only when none exists, so concurrent requests keep one canonical text. */
  async saveActionNoteIfEmpty(
    id: string,
    note: string,
    sources: ArticleActionSourceDto[],
  ): Promise<void> {
    await prisma.article.updateMany({
      where: { id, actionNote: null },
      data: {
        actionNote: note,
        // Sources are plain JSON objects and are re-validated by parseActionSources.
        actionSources:
          sources.length > 0 ? (sources as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
      },
    });
  },

  async findActionNote(
    id: string,
  ): Promise<{ text: string; sources: ArticleActionSourceDto[] } | null> {
    const article = await prisma.article.findUnique({
      where: { id },
      select: { actionNote: true, actionSources: true },
    });

    if (!article?.actionNote) {
      return null;
    }

    return {
      text: article.actionNote,
      sources: parseActionSources(article.actionSources),
    };
  },

  async existsPublishedById(id: string): Promise<boolean> {
    const article = await prisma.article.findFirst({
      where: { id, status: 'PUBLISHED' },
      select: { id: true },
    });
    return Boolean(article);
  },

  async findDetailStats(articleId: string): Promise<ArticleDetailStatsDto> {
    const [upvotes, downvotes, commentCount, bookmarkCount] = await prisma.$transaction([
      prisma.articleVote.count({ where: { articleId, vote: 'UPVOTE' } }),
      prisma.articleVote.count({ where: { articleId, vote: 'DOWNVOTE' } }),
      prisma.articleComment.count({ where: { articleId, deletedAt: null } }),
      prisma.articleBookmark.count({ where: { articleId } }),
    ]);

    return {
      upvotes,
      downvotes,
      score: upvotes - downvotes,
      commentCount,
      bookmarkCount,
    };
  },

  findCategories(): Promise<ArticleCategoryRecord[]> {
    return prisma.articleCategory.findMany({
      orderBy: { name: 'asc' },
    });
  },

  async recordAuthenticatedView(
    articleId: string,
    userId: string,
    dedupeWindowMs: number,
  ): Promise<void> {
    const windowStart = new Date(Date.now() - dedupeWindowMs);
    const existing = await prisma.articleView.findFirst({
      where: {
        articleId,
        userId,
        viewedAt: { gte: windowStart },
      },
      select: { id: true },
    });

    if (existing) {
      return;
    }

    await prisma.articleView.create({
      data: { articleId, userId },
    });
  },

  async findUserInterestSources(userId: string): Promise<{
    views: UserInterestViewRecord[];
    bookmarks: UserInterestArticleRecord[];
  }> {
    const publishedWhere = { userId, article: { status: 'PUBLISHED' as const } };
    const categorySelect = {
      categoryAssignments: {
        select: {
          category: {
            select: { id: true, name: true, slug: true },
          },
        },
      },
    } as const;

    const [views, bookmarks] = await prisma.$transaction([
      prisma.articleView.findMany({
        where: publishedWhere,
        select: {
          articleId: true,
          viewedAt: true,
          article: { select: categorySelect },
        },
      }),
      prisma.articleBookmark.findMany({
        where: publishedWhere,
        select: {
          articleId: true,
          article: { select: categorySelect },
        },
      }),
    ]);

    return {
      views: views.map((view) => ({
        articleId: view.articleId,
        viewedAt: view.viewedAt,
        categories: view.article.categoryAssignments.map((assignment) => assignment.category),
      })),
      bookmarks: bookmarks.map((bookmark) => ({
        articleId: bookmark.articleId,
        categories: bookmark.article.categoryAssignments.map((assignment) => assignment.category),
      })),
    };
  },
};
