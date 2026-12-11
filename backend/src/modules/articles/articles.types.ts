import type { ArticleOrigin, ArticleStatus, Prisma, VoteType } from '@prisma/client';

/**
 * Filtered viewer relations are always included so record types stay stable.
 * Anonymous requests use this sentinel and receive no viewer state.
 */
const ANONYMOUS_VIEWER_ID = '00000000-0000-0000-0000-000000000000';

function viewerFilter(userId: string | null) {
  return { where: { userId: userId ?? ANONYMOUS_VIEWER_ID } };
}

/** Relations needed by article list cards and their viewer state. */
export function articleListInclude(userId: string | null) {
  return {
    source: true,
    categoryAssignments: { include: { category: true } },
    votes: { ...viewerFilter(userId), select: { vote: true } },
    bookmarks: { ...viewerFilter(userId), select: { articleId: true } },
  } as const;
}

/** Relations needed by the article detail response. */
export function articleDetailInclude(userId: string | null) {
  return {
    ...articleListInclude(userId),
    tagAssignments: { include: { tag: true } },
  } as const;
}

export type ArticleListRecord = Prisma.ArticleGetPayload<{
  include: ReturnType<typeof articleListInclude>;
}>;

export type ArticleDetailRecord = Prisma.ArticleGetPayload<{
  include: ReturnType<typeof articleDetailInclude>;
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

export interface ArticleViewerStateDto {
  vote: VoteType | null;
  bookmarked: boolean;
}

export interface ArticleDetailStatsDto {
  upvotes: number;
  downvotes: number;
  score: number;
  commentCount: number;
  bookmarkCount: number;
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
  viewer: ArticleViewerStateDto | null;
}

export interface ArticleDetailDto extends ArticleListItemDto {
  origin: ArticleOrigin;
  status: ArticleStatus;
  tags: ArticleTagDto[];
  stats: ArticleDetailStatsDto;
}

export interface ArticleActionSourceDto {
  title: string;
  url: string;
}

export interface ArticleActionDto {
  text: string;
  sources: ArticleActionSourceDto[];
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

export interface CategoryInterestDto {
  id: string;
  name: string;
  slug: string;
  reads: number;
  bookmarks: number;
  totalInteractions: number;
  sharePercent: number;
}

export interface UserInterestAnalyticsDto {
  articlesReadCount: number;
  totalViewsCount: number;
  bookmarkedCount: number;
  recentReads30d: number;
  topCategory: {
    id: string;
    name: string;
    slug: string;
  } | null;
  categories: CategoryInterestDto[];
}

export interface UserInterestArticleRecord {
  articleId: string;
  categories: Array<{
    id: string;
    name: string;
    slug: string;
  }>;
}

export interface UserInterestViewRecord extends UserInterestArticleRecord {
  viewedAt: Date;
}
