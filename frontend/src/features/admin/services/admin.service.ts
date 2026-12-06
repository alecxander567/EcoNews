import { request } from "../../../lib/api/client";
import type { PlatformRole } from "../../auth/types/auth";
import type {
  AdminArticleSubmission,
  AdminContentReport,
  AdminLog,
  AdminOverview,
  ApproveSubmissionInput,
  PaginatedAdminLogs,
  PaginatedAdminReports,
  PaginatedAdminSubmissions,
  PaginatedAdminUserSearch,
  ReportStatus,
  ReportTargetType,
  UserRoles,
} from "../types/admin";

export interface ReportQuery {
  status?: ReportStatus;
  targetType?: ReportTargetType;
  page?: number;
  limit?: number;
}

export interface SubmissionQuery {
  status?: "PENDING" | "APPROVED" | "REJECTED";
  page?: number;
  limit?: number;
}

export interface AdminLogQuery {
  action?: string;
  targetType?: string;
  page?: number;
  limit?: number;
}

/** API calls for the admin surface. No UI or cache logic lives here. */
export const adminService = {
  getOverview(): Promise<AdminOverview> {
    return request<AdminOverview>("/admin/overview");
  },

  listReports(query: ReportQuery = {}): Promise<PaginatedAdminReports> {
    return request<PaginatedAdminReports>("/admin/reports", {
      query: { ...query },
    });
  },

  resolveReport(reportId: string, note?: string): Promise<AdminContentReport> {
    return request<AdminContentReport>(
      `/admin/reports/${encodeURIComponent(reportId)}/resolve`,
      { method: "POST", body: note ? { note } : {} },
    );
  },

  dismissReport(reportId: string, note?: string): Promise<AdminContentReport> {
    return request<AdminContentReport>(
      `/admin/reports/${encodeURIComponent(reportId)}/dismiss`,
      { method: "POST", body: note ? { note } : {} },
    );
  },

  listSubmissions(
    query: SubmissionQuery = {},
  ): Promise<PaginatedAdminSubmissions> {
    return request<PaginatedAdminSubmissions>("/admin/submissions", {
      query: { ...query },
    });
  },

  approveSubmission(
    submissionId: string,
    input: ApproveSubmissionInput,
  ): Promise<AdminArticleSubmission> {
    return request<AdminArticleSubmission>(
      `/admin/submissions/${encodeURIComponent(submissionId)}/approve`,
      { method: "POST", body: input },
    );
  },

  rejectSubmission(
    submissionId: string,
    reason?: string,
  ): Promise<AdminArticleSubmission> {
    return request<AdminArticleSubmission>(
      `/admin/submissions/${encodeURIComponent(submissionId)}/reject`,
      { method: "POST", body: reason ? { reason } : {} },
    );
  },

  listLogs(query: AdminLogQuery = {}): Promise<PaginatedAdminLogs> {
    return request<PaginatedAdminLogs>("/admin/logs", {
      query: { ...query },
    });
  },

  getUserRoles(userId: string): Promise<UserRoles> {
    return request<UserRoles>(
      `/admin/users/${encodeURIComponent(userId)}/roles`,
    );
  },

  updateUserRoles(userId: string, roles: PlatformRole[]): Promise<UserRoles> {
    return request<UserRoles>(
      `/admin/users/${encodeURIComponent(userId)}/roles`,
      { method: "PUT", body: { roles } },
    );
  },

  searchUsers(
    search: string,
    page = 1,
    limit = 20,
  ): Promise<PaginatedAdminUserSearch> {
    return request<PaginatedAdminUserSearch>("/users", {
      query: { search, page, limit },
    });
  },
};
