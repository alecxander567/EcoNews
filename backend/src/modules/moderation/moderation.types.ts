import type { PlatformRole, ReportStatus } from '@prisma/client';

export const REPORT_TARGET_TYPES = [
  'ARTICLE',
  'ARTICLE_COMMENT',
  'COMMUNITY_POST',
  'COMMUNITY_POST_COMMENT',
  'MESSAGE',
  'USER',
] as const;

export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];

export const REPORT_REASONS = [
  'SPAM',
  'HARASSMENT',
  'HATE_SPEECH',
  'MISINFORMATION',
  'VIOLENCE',
  'SEXUAL_CONTENT',
  'SELF_HARM',
  'OTHER',
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

/** Public shape returned to the reporter. Internal review data is never included. */
export interface ContentReportDto {
  id: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: string;
  status: ReportStatus;
  createdAt: string;
}

export interface ReportUserSummary {
  userId: string;
  username: string;
  displayName: string;
}

/** Moderator-only shape with review state and reporter context. */
export interface AdminContentReportDto extends ContentReportDto {
  description: string | null;
  reporter: ReportUserSummary | null;
  reviewer: ReportUserSummary | null;
  reviewedAt: string | null;
}

export interface PaginatedAdminReports {
  items: AdminContentReportDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface UserRolesDto {
  userId: string;
  roles: PlatformRole[];
}

export interface AdminOverviewDto {
  pendingReports: number;
  resolvedReports: number;
  dismissedReports: number;
  pendingSubmissions: number;
}

export interface AdminLogAdminSummary {
  userId: string;
  username: string;
  displayName: string;
}

export interface AdminLogDto {
  id: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  metadata: unknown;
  admin: AdminLogAdminSummary | null;
  createdAt: string;
}

export interface PaginatedAdminLogs {
  items: AdminLogDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
