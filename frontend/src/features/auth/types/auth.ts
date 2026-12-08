export type AccountStatus = "ACTIVE" | "SUSPENDED" | "DEACTIVATED";

export type PlatformRole = "USER" | "MODERATOR" | "ADMIN" | "SUPER_ADMIN";

export interface AuthUserProfile {
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  location: string | null;
  websiteUrl: string | null;
}

export interface AuthUserSettings {
  theme: "LIGHT" | "DARK" | "SYSTEM";
  language: string;
  pushEnabled: boolean;
  emailEnabled: boolean;
}

export interface AuthUser {
  id: string;
  email: string;
  accountStatus: AccountStatus;
  emailVerified: boolean;
  createdAt: string;
  profile: AuthUserProfile | null;
  settings: AuthUserSettings | null;
  roles: PlatformRole[];
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresIn: number;
  refreshTokenExpiresAt: string;
}

export interface AuthResult {
  user: AuthUser;
  tokens: AuthTokens;
}

export interface SignInRequest {
  email: string;
  password: string;
  deviceName?: string;
  deviceId?: string;
}

export interface VerifyResetCodeResult {
  resetToken: string;
  expiresInSeconds: number;
}

export interface SignUpRequest extends SignInRequest {
  username: string;
  displayName: string;
}
