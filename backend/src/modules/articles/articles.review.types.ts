import type { SubmissionStatus } from '@prisma/client';

import type { ArticleSubmissionDto } from './articles.interactions.types';

export interface SubmissionUserSummary {
  userId: string;
  username: string;
  displayName: string;
}

/** Moderator-only submission shape with submitter and reviewer context. */
export interface AdminArticleSubmissionDto extends ArticleSubmissionDto {
  submitter: SubmissionUserSummary | null;
  reviewer: SubmissionUserSummary | null;
}

export interface PaginatedAdminSubmissions {
  items: AdminArticleSubmissionDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface SubmissionQueueFilters {
  status: SubmissionStatus;
}
