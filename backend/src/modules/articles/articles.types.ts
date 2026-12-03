import type { ArticleOrigin, ArticleStatus, Prisma } from '@prisma/client';

/** Relations needed by article list cards. */
export const articleListInclude = {
  source: true,
  categoryAssignments: { include: { category: true } },
} as const;

/** Relations needed by the article detail response. */
export const articleDetailInclude = {
  ...articleListInclude,
  tagAssignments: { include: { tag: true } },
} as const;

export type ArticleListRecord = Prisma.ArticleGetPayload<{
  include: typeof articleListInclude;
}>;

export type ArticleDetailRecord = Prisma.ArticleGetPayload<{
  include: typeof articleDetailInclude;
}>;

export type ArticleCategoryRecord = Prisma.ArticleCategoryGetPayload<Record<string, never>>;

export interface ArticleSourceDto {
  id: string;
  name: string;
  websiteUrl: string | null;
}

export interface ArticleCategoryDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
}

export interface ArticleTagDto {
  id: string;
  name: string;
  slug: string;
}

export interface ArticleListItemDto {
  id: string;
  title: string;
  summary: string | null;
  excerpt: string | null;
  canonicalUrl: string;
  imageUrl: string | null;
  publisherName: string | null;
  source: ArticleSourceDto | null;
  publishedAt: string | null;
  readMinutes: number;
  categories: ArticleCategoryDto[];
}

export interface ArticleDetailDto extends ArticleListItemDto {
  origin: ArticleOrigin;
  status: ArticleStatus;
  tags: ArticleTagDto[];
}

export interface ArticleQuery {
  category?: string;
  search?: string;
  page: number;
  limit: number;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
