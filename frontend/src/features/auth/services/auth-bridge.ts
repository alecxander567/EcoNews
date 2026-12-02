import { configureApiAuth, HttpError } from "../../../lib/api/client";
import { useAuthStore } from "../../../stores/auth.store";
import { authService } from "./auth.service";
import { sessionStorage } from "./session.storage";

let configured = false;
let refreshInFlight: Promise<string | null> | null = null;

async function rotateRefreshToken(): Promise<string | null> {
  const refreshToken = await sessionStorage.getRefreshToken();

  if (!refreshToken) {
    return null;
  }

  try {
    const result = await authService.refresh(refreshToken);
    const currentToken = await sessionStorage.getRefreshToken();

    // A sign-out or a newer session may have replaced this token while the
    // request was in flight. Do not restore a session the user left.
    if (currentToken !== refreshToken) {
      return null;
    }

    await sessionStorage.setRefreshToken(result.tokens.refreshToken);
    useAuthStore.getState().setAccessToken(result.tokens.accessToken);
    return result.tokens.accessToken;
  } catch (error) {
    const sessionIsInvalid =
      error instanceof HttpError &&
      (error.status === 401 || error.status === 403);

    if (sessionIsInvalid) {
      await sessionStorage.clearRefreshToken();
      useAuthStore.getState().clearSession();
    }

    return null;
  }
}

/**
 * Connects the API client to the auth store and secure storage. This module
 * depends on the client; the client never imports feature code.
 */
export function configureAuthBridge(): void {
  if (configured) {
    return;
  }
  configured = true;

  configureApiAuth({
    getAccessToken: () => useAuthStore.getState().accessToken,
    refreshAccessToken: () => {
      // Parallel 401s share one rotation so a valid token is never reused.
      if (!refreshInFlight) {
        refreshInFlight = rotateRefreshToken().finally(() => {
          refreshInFlight = null;
        });
      }
      return refreshInFlight;
    },
  });
}
