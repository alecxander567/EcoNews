import { useMutation } from "@tanstack/react-query";

import { reportsService } from "../services/reports.service";
import type {
  ContentReport,
  ReportReason,
  ReportTargetType,
} from "../types/reports";

/** Submits one report for a target; the server rejects duplicates and bad targets. */
export function useReportTarget(
  targetType: ReportTargetType,
  targetId: string,
) {
  return useMutation<
    ContentReport,
    Error,
    { reason: ReportReason; description?: string }
  >({
    mutationFn: ({ reason, description }) =>
      reportsService.createReport({
        targetType,
        targetId,
        reason,
        description,
      }),
  });
}
