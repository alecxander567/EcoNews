import type { Prisma } from '@prisma/client';

import { prisma } from '../../infrastructure/database/prisma';
import {
  articleDetailInclude,
  articleListInclude,
  type ArticleCategoryRecord,
  type ArticleDetailRecord,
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
  async findPage(query: ArticleQuery): Promise<Paginated<ArticleListRecord>> {
    const where = buildWhere(query);

    const [items, total] = await prisma.$transaction([
      prisma.article.findMany({
        where,
        include: articleListInclude,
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

  findPublishedById(id: string): Promise<ArticleDetailRecord | null> {
    return prisma.article.findFirst({
      where: { id, status: 'PUBLISHED' },
      include: articleDetailInclude,
    });
  },

  findCategories(): Promise<ArticleCategoryRecord[]> {
    return prisma.articleCategory.findMany({
      orderBy: { name: 'asc' },
    });
  },
};
