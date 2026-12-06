import { request } from "../../../lib/api/client";
import type { ContentReport, CreateReportInput } from "../types/reports";

/** API calls for content reports. No UI or cache logic. */
export const reportsService = {
  createReport(input: CreateReportInput): Promise<ContentReport> {
    return request<ContentReport>("/reports", {
      method: "POST",
      body: input,
    });
  },
};
