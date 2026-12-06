import { useCurrentUser } from "../../auth/hooks/useCurrentUser";
import type { PlatformRole } from "../../auth/types/auth";
import { hasPlatformRole, highestPlatformRole } from "../utils/access";

export interface AdminAccess {
  isLoading: boolean;
  isStaff: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  roles: PlatformRole[];
  highestRole: PlatformRole | null;
  can: (required: PlatformRole) => boolean;
}

/** Derives the viewer's platform capabilities from the cached current user. */
export function useAdminAccess(): AdminAccess {
  const { data: user, isLoading } = useCurrentUser();
  const roles = user?.roles ?? [];

  return {
    isLoading,
    isStaff: hasPlatformRole(roles, "MODERATOR"),
    isAdmin: hasPlatformRole(roles, "ADMIN"),
    isSuperAdmin: hasPlatformRole(roles, "SUPER_ADMIN"),
    roles,
    highestRole: highestPlatformRole(roles),
    can: (required) => hasPlatformRole(roles, required),
  };
}
