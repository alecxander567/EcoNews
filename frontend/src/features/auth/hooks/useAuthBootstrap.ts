import { useCallback, useEffect } from "react";

import { HttpError } from "../../../lib/api/client";
import { wakeServer } from "../../../lib/api/serverWake";
import { useAuthStore, type AuthStatus } from "../../../stores/auth.store";
import { configureAuthBridge } from "../services/auth-bridge";
import { authService } from "../services/auth.service";
import { sessionStorage } from "../services/session.storage";

let bootstrapPromise: Promise<void> | null = null;

/** True when the request did not produce a usable HTTP answer from the API. */
function isApiUnreachable(error: unknown): boolean {
  return (
    error instanceof HttpError && (error.status === 0 || error.status >= 500)
  );
}

async function bootstrapSession(): Promise<void> {
  configureAuthBridge();

  // A suspended API host answers nothing until it is woken. Do it behind the
  // branded loading screen so the first real request is not lost to a cold
  // start. When it never answers, keep the stored session and show a retryable
  // connection screen instead of silently signing the user out.
  if (!(await wakeServer())) {
    useAuthStore.getState().setUnreachable();
    return;
  }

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
    if (isApiUnreachable(error)) {
      useAuthStore.getState().setUnreachable();
      return;
    }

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

function startBootstrap(): Promise<void> {
  if (!bootstrapPromise) {
    bootstrapPromise = bootstrapSession().finally(() => {
      bootstrapPromise = null;
    });
  }

  return bootstrapPromise;
}

/**
 * Restores a session once per app launch by rotating the stored refresh token.
 * The route guard stays on the boot screen until the outcome is known, and an
 * unreachable API can be retried without discarding the stored session.
 */
export function useAuthBootstrap(): { status: AuthStatus; retry: () => void } {
  const status = useAuthStore((state) => state.status);

  useEffect(() => {
    void startBootstrap();
  }, []);

  const retry = useCallback(() => {
    if (bootstrapPromise) {
      return;
    }

    useAuthStore.getState().beginBootstrap();
    void startBootstrap();
  }, []);

  return { status, retry };
}
