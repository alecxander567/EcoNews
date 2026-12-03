import type { Prisma } from '@prisma/client';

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
} from './articles.types';

function buildWhere(query: ArticleQuery): Prisma.ArticleWhereInput {
  const where: Prisma.ArticleWhereInput = { status: 'PUBLISHED' };

  if (query.category) {
    where.categoryAssignments = {
      some: { category: { slug: query.category } },
    };
  }

  if (query.search) {
    where.OR = [
      { title: { contains: query.search } },
      { summary: { contains: query.search } },
      { contentExcerpt: { contains: query.search } },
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
};
