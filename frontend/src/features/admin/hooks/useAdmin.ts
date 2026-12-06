import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { PlatformRole } from "../../auth/types/auth";
import {
  adminService,
  type AdminLogQuery,
  type ReportQuery,
  type SubmissionQuery,
} from "../services/admin.service";
import type { ApproveSubmissionInput } from "../types/admin";

const adminKey = ["admin"] as const;

export const adminKeys = {
  all: adminKey,
  overview: [...adminKey, "overview"] as const,
  reports: (query: ReportQuery) => [...adminKey, "reports", query] as const,
  submissions: (query: SubmissionQuery) =>
    [...adminKey, "submissions", query] as const,
  logs: (query: AdminLogQuery) => [...adminKey, "logs", query] as const,
  roles: (userId: string) => [...adminKey, "roles", userId] as const,
  userSearch: (search: string) => [...adminKey, "users", search] as const,
};

export function useAdminOverview() {
  return useQuery({
    queryKey: adminKeys.overview,
    queryFn: () => adminService.getOverview(),
    staleTime: 30_000,
  });
}

export function useAdminReports(query: ReportQuery) {
  return useQuery({
    queryKey: adminKeys.reports(query),
    queryFn: () => adminService.listReports(query),
  });
}

export function useResolveReport() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ reportId, note }: { reportId: string; note?: string }) =>
      adminService.resolveReport(reportId, note),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminKey });
    },
  });
}

export function useDismissReport() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ reportId, note }: { reportId: string; note?: string }) =>
      adminService.dismissReport(reportId, note),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminKey });
    },
  });
}

export function useAdminSubmissions(query: SubmissionQuery) {
  return useQuery({
    queryKey: adminKeys.submissions(query),
    queryFn: () => adminService.listSubmissions(query),
  });
}

export function useApproveSubmission() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      submissionId,
      input,
    }: {
      submissionId: string;
      input: ApproveSubmissionInput;
    }) => adminService.approveSubmission(submissionId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminKey });
      // The approved story is now in the public feed and the submitter's history.
      void queryClient.invalidateQueries({ queryKey: ["articles"] });
      void queryClient.invalidateQueries({ queryKey: ["submissions"] });
    },
  });
}

export function useRejectSubmission() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      submissionId,
      reason,
    }: {
      submissionId: string;
      reason?: string;
    }) => adminService.rejectSubmission(submissionId, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminKey });
    },
  });
}

export function useAdminLogs(query: AdminLogQuery) {
  return useQuery({
    queryKey: adminKeys.logs(query),
    queryFn: () => adminService.listLogs(query),
  });
}

export function useUserRoles(userId: string | null) {
  return useQuery({
    queryKey: adminKeys.roles(userId ?? ""),
    queryFn: () => adminService.getUserRoles(userId!),
    enabled: !!userId,
  });
}

export function useUpdateUserRoles() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      userId,
      roles,
    }: {
      userId: string;
      roles: PlatformRole[];
    }) => adminService.updateUserRoles(userId, roles),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminKey });
    },
  });
}

export function useAdminUserSearch(search: string) {
  const trimmed = search.trim();

  return useQuery({
    queryKey: adminKeys.userSearch(trimmed),
    queryFn: () => adminService.searchUsers(trimmed),
    enabled: trimmed.length >= 2,
  });
}
