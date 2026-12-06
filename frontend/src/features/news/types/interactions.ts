import type { Paginated, VoteType } from "./article";

export interface CommentAuthor {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface ArticleComment {
  id: string;
  articleId: string;
  parentCommentId: string | null;
  content: string | null;
  author: CommentAuthor | null;
  createdAt: string;
  updatedAt: string;
  deleted: boolean;
}

export interface VoteSummary {
  articleId: string;
  upvotes: number;
  downvotes: number;
  score: number;
  viewerVote: VoteType | null;
}

export interface BookmarkState {
  articleId: string;
  bookmarked: boolean;
}

export type SubmissionStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface ArticleSubmission {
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

export type PaginatedComments = Paginated<ArticleComment>;
export type PaginatedSubmissions = Paginated<ArticleSubmission>;
