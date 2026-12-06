import type { ReactNode } from "react";

import { Screen } from "../../../components/ui/Screen";
import { EmptyState, LoadingState } from "../../../components/ui/StateViews";
import type { PlatformRole } from "../../auth/types/auth";
import { useAdminAccess } from "../hooks/useAdminAccess";

interface AdminGateProps {
  minimumRole?: PlatformRole;
  children: ReactNode;
}

/**
 * Client-side access state for admin routes. It is a convenience only; the
 * backend enforces every platform-role check.
 */
export function AdminGate({
  minimumRole = "MODERATOR",
  children,
}: AdminGateProps) {
  const access = useAdminAccess();

  if (access.isLoading) {
    return (
      <Screen>
        <LoadingState label="Checking your access…" />
      </Screen>
    );
  }

  if (!access.can(minimumRole)) {
    return (
      <Screen>
        <EmptyState
          icon="🔒"
          title="Admins only"
          message="This area is limited to EcoNews moderators and administrators."
        />
      </Screen>
    );
  }

  return <>{children}</>;
}
