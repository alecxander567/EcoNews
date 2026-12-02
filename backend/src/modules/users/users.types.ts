import type { AccountStatus, PlatformRole, Prisma, ThemePreference } from '@prisma/client';

export interface UserProfileResponse {
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  location: string | null;
  websiteUrl: string | null;
}

export interface UserSettingsResponse {
  theme: ThemePreference;
  language: string;
  pushEnabled: boolean;
  emailEnabled: boolean;
}

export interface UserResponse {
  id: string;
  email: string;
  accountStatus: AccountStatus;
  emailVerified: boolean;
  createdAt: string;
  profile: UserProfileResponse | null;
  settings: UserSettingsResponse | null;
  roles: PlatformRole[];
}

export type UserIdentityRecord = Prisma.UserGetPayload<{
  include: { profile: true; settings: true; roles: true };
}>;
