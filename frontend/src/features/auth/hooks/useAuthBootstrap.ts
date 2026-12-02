import { useEffect } from "react";

import { HttpError } from "../../../lib/api/client";
import { useAuthStore, type AuthStatus } from "../../../stores/auth.store";
import { configureAuthBridge } from "../services/auth-bridge";
import { authService } from "../services/auth.service";
import { sessionStorage } from "../services/session.storage";

let bootstrapPromise: Promise<void> | null = null;

async function bootstrapSession(): Promise<void> {
  configureAuthBridge();

  try {
    const refreshToken = await sessionStorage.getRefreshToken();

    if (!refreshToken) {
      useAuthStore.getState().clearSession();
      return;
    }

    const result = await authService.refresh(refreshToken);
    await sessionStorage.setRefreshToken(result.tokens.refreshToken);
    useAuthStore.getState().setAuthenticated(result.tokens.accessToken);
  } catch (error) {
    const sessionIsInvalid =
      error instanceof HttpError &&
      (error.status === 401 || error.status === 403);

    if (sessionIsInvalid) {
      await sessionStorage.clearRefreshToken();
    }

    // A temporary network failure should not destroy a refresh token that may
    // still be valid on the next launch.
    useAuthStore.getState().clearSession();
  }
}

/**
 * Restores a session once per app launch by rotating the stored refresh token.
 * The route guard stays on the boot screen until the outcome is known.
 */
export function useAuthBootstrap(): AuthStatus {
  const status = useAuthStore((state) => state.status);

  useEffect(() => {
    if (!bootstrapPromise) {
      bootstrapPromise = bootstrapSession();
    }
  }, []);

  return status;
}
