import type { Prisma, SubmissionStatus, VoteType } from '@prisma/client';

export const commentAuthorInclude = {
  user: { include: { profile: true } },
} as const;

export type CommentRecord = Prisma.ArticleCommentGetPayload<{
  include: typeof commentAuthorInclude;
}>;

export type SubmissionRecord = Prisma.ArticleSubmissionGetPayload<Record<string, never>>;

export interface CommentAuthorDto {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface ArticleCommentDto {
  id: string;
  articleId: string;
  parentCommentId: string | null;
  content: string | null;
  author: CommentAuthorDto | null;
  createdAt: string;
  updatedAt: string;
  deleted: boolean;
}

export interface VoteSummaryDto {
  articleId: string;
  upvotes: number;
  downvotes: number;
  score: number;
  viewerVote: VoteType | null;
}

export interface BookmarkStateDto {
  articleId: string;
  bookmarked: boolean;
}

export interface ArticleSubmissionDto {
  id: string;
  sourceUrl: string;
  proposedTitle: string | null;
  proposedSummary: string | null;
  proposedImageUrl: string | null;
  proposedCategorySlug: string | null;
  status: SubmissionStatus;
  articleId: string | null;
  reviewReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

export interface PaginatedResult<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
