import { create } from "zustand";

export type AuthStatus = "booting" | "authenticated" | "unauthenticated";

interface AuthState {
  status: AuthStatus;
  accessToken: string | null;
  setAuthenticated: (accessToken: string) => void;
  setAccessToken: (accessToken: string) => void;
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
  clearSession: () => set({ status: "unauthenticated", accessToken: null }),
}));
