import { request } from "../../../lib/api/client";
import type {
  AuthResult,
  AuthUser,
  SignInRequest,
  SignUpRequest,
  VerifyResetCodeResult,
} from "../types/auth";

/** API calls only. Tokens are persisted and applied by hooks/services. */
export const authService = {
  signIn(input: SignInRequest): Promise<AuthResult> {
    return request<AuthResult>("/auth/login", {
      method: "POST",
      body: input,
      auth: false,
    });
  },

  signUp(input: SignUpRequest): Promise<AuthResult> {
    return request<AuthResult>("/auth/signup", {
      method: "POST",
      body: input,
      auth: false,
    });
  },

  refresh(refreshToken: string): Promise<AuthResult> {
    return request<AuthResult>("/auth/refresh", {
      method: "POST",
      body: { refreshToken },
      auth: false,
    });
  },

  requestPasswordReset(email: string): Promise<{ message: string }> {
    return request<{ message: string }>("/auth/forgot-password", {
      method: "POST",
      body: { email },
      auth: false,
    });
  },

  verifyResetCode(email: string, code: string): Promise<VerifyResetCodeResult> {
    return request<VerifyResetCodeResult>("/auth/verify-reset-code", {
      method: "POST",
      body: { email, code },
      auth: false,
    });
  },

  async resetPassword(token: string, password: string): Promise<void> {
    await request<void>("/auth/reset-password", {
      method: "POST",
      body: { token, password },
      auth: false,
    });
  },

  async logout(refreshToken: string): Promise<void> {
    await request<void>("/auth/logout", {
      method: "POST",
      body: { refreshToken },
      auth: false,
    });
  },

  getCurrentUser(signal?: AbortSignal): Promise<AuthUser> {
    return request<AuthUser>("/users/me", { signal });
  },
};
