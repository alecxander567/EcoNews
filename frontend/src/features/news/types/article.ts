export interface ArticleSource {
  id: string;
  name: string;
  websiteUrl: string | null;
}

export interface ArticleCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
}

export interface ArticleTag {
  id: string;
  name: string;
  slug: string;
}

export type VoteType = "UPVOTE" | "DOWNVOTE";

export interface ArticleViewerState {
  vote: VoteType | null;
  bookmarked: boolean;
}

export interface ArticleDetailStats {
  upvotes: number;
  downvotes: number;
  score: number;
  commentCount: number;
  bookmarkCount: number;
}

export interface Article {
  id: string;
  title: string;
  summary: string | null;
  excerpt: string | null;
  canonicalUrl: string;
  imageUrl: string | null;
  publisherName: string | null;
  source: ArticleSource | null;
  publishedAt: string | null;
  readMinutes: number;
  categories: ArticleCategory[];
  viewer: ArticleViewerState | null;
}

export interface ArticleDetail extends Article {
  origin: "API" | "RSS" | "USER_SUBMITTED" | "EDITORIAL";
  status: "PUBLISHED" | "ARCHIVED" | "REMOVED";
  tags: ArticleTag[];
  stats: ArticleDetailStats;
}

export interface ArticleActionSource {
  title: string;
  url: string;
}

export interface ArticleAction {
  text: string;
  sources: ArticleActionSource[];
}

export interface UrlPreview {
  url: string;
  canonicalUrl: string;
  title: string | null;
  summary: string | null;
  imageUrl: string | null;
  publisherName: string | null;
  alreadyOnEcoNews: boolean;
}

export interface ArticleQuery {
  category?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
