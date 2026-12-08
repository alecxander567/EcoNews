import { create } from "zustand";

export type AuthStatus =
  "booting" | "authenticated" | "unauthenticated" | "unreachable";

interface AuthState {
  status: AuthStatus;
  accessToken: string | null;
  setAuthenticated: (accessToken: string) => void;
  setAccessToken: (accessToken: string) => void;
  beginBootstrap: () => void;
  setUnreachable: () => void;
  clearSession: () => void;
}

/**
 * Client-only authentication state. The access token lives in memory only;
 * the refresh token is persisted in secure device storage.
 */
export const useAuthStore = create<AuthState>((set) => ({
  status: "booting",
  accessToken: null,
  setAuthenticated: (accessToken) =>
    set({ status: "authenticated", accessToken }),
  setAccessToken: (accessToken) =>
    set({ status: "authenticated", accessToken }),
  beginBootstrap: () => set({ status: "booting" }),
  // The API could not be reached or answered with a server error. Keep the
  // in-memory session untouched so a retry can recover without a new sign-in.
  setUnreachable: () => set({ status: "unreachable" }),
  clearSession: () => set({ status: "unauthenticated", accessToken: null }),
}));
