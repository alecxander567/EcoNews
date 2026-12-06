import type { PlatformRole } from "../../auth/types/auth";
import type { Paginated } from "../../news/types/article";

export type ReportStatus = "PENDING" | "RESOLVED" | "DISMISSED";

export type ReportTargetType =
  | "ARTICLE"
  | "ARTICLE_COMMENT"
  | "COMMUNITY_POST"
  | "COMMUNITY_POST_COMMENT"
  | "MESSAGE"
  | "USER";

export interface AdminUserSummary {
  userId: string;
  username: string;
  displayName: string;
}

export interface AdminContentReport {
  id: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: string;
  status: ReportStatus;
  createdAt: string;
  description: string | null;
  reporter: AdminUserSummary | null;
  reviewer: AdminUserSummary | null;
  reviewedAt: string | null;
}

export interface AdminArticleSubmission {
  id: string;
  sourceUrl: string;
  proposedTitle: string | null;
  proposedSummary: string | null;
  proposedImageUrl: string | null;
  proposedCategorySlug: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  articleId: string | null;
  reviewReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
  submitter: AdminUserSummary | null;
  reviewer: AdminUserSummary | null;
}

export interface AdminLog {
  id: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  metadata: unknown;
  admin: AdminUserSummary | null;
  createdAt: string;
}

export interface AdminOverview {
  pendingReports: number;
  resolvedReports: number;
  dismissedReports: number;
  pendingSubmissions: number;
}

export interface UserRoles {
  userId: string;
  roles: PlatformRole[];
}

export interface AdminUserSearchResult {
  id: string;
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  location: string | null;
  websiteUrl: string | null;
  createdAt: string;
  relationship: string;
}

export interface ApproveSubmissionInput {
  title?: string;
  summary?: string;
  imageUrl?: string;
  categorySlugs?: string[];
}

export type PaginatedAdminReports = Paginated<AdminContentReport>;
export type PaginatedAdminSubmissions = Paginated<AdminArticleSubmission>;
export type PaginatedAdminLogs = Paginated<AdminLog>;
export type PaginatedAdminUserSearch = Paginated<AdminUserSearchResult>;
