import type { PlatformRole } from "../../auth/types/auth";

const ROLE_RANK: Record<PlatformRole, number> = {
  USER: 0,
  MODERATOR: 1,
  ADMIN: 2,
  SUPER_ADMIN: 3,
};

/** True when the holder has the required platform role or a stronger one. */
export function hasPlatformRole(
  roles: PlatformRole[] | undefined,
  required: PlatformRole,
): boolean {
  return (roles ?? []).some((role) => ROLE_RANK[role] >= ROLE_RANK[required]);
}

export function highestPlatformRole(
  roles: PlatformRole[] | undefined,
): PlatformRole | null {
  const sorted = [...(roles ?? [])].sort(
    (left, right) => ROLE_RANK[right] - ROLE_RANK[left],
  );
  return sorted[0] ?? null;
}

export function formatReportTarget(type: string): string {
  switch (type) {
    case "ARTICLE":
      return "Article";
    case "ARTICLE_COMMENT":
      return "Article comment";
    case "COMMUNITY_POST":
      return "Community post";
    case "COMMUNITY_POST_COMMENT":
      return "Post comment";
    case "MESSAGE":
      return "Message";
    case "USER":
      return "User";
    default:
      return type;
  }
}

export function formatAdminAction(action: string): string {
  return action
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function formatDateTime(value: string | null): string {
  if (!value) {
    return "";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
