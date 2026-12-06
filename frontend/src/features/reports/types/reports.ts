export type ReportTargetType =
  | "ARTICLE"
  | "ARTICLE_COMMENT"
  | "COMMUNITY_POST"
  | "COMMUNITY_POST_COMMENT"
  | "MESSAGE"
  | "USER";

export type ReportReason =
  | "SPAM"
  | "HARASSMENT"
  | "HATE_SPEECH"
  | "MISINFORMATION"
  | "VIOLENCE"
  | "SEXUAL_CONTENT"
  | "SELF_HARM"
  | "OTHER";

export interface ContentReport {
  id: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: string;
  status: "PENDING" | "RESOLVED" | "DISMISSED";
  createdAt: string;
}

export interface CreateReportInput {
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  description?: string;
}

export const REPORT_REASON_OPTIONS: { value: ReportReason; label: string }[] = [
  { value: "SPAM", label: "Spam" },
  { value: "HARASSMENT", label: "Harassment" },
  { value: "HATE_SPEECH", label: "Hate speech" },
  { value: "MISINFORMATION", label: "Misinformation" },
  { value: "VIOLENCE", label: "Violence" },
  { value: "SEXUAL_CONTENT", label: "Sexual content" },
  { value: "SELF_HARM", label: "Self-harm" },
  { value: "OTHER", label: "Something else" },
];
