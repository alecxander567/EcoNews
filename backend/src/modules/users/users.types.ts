import type { AccountStatus, PlatformRole, Prisma, ThemePreference } from '@prisma/client';

import type { UserInterestAnalyticsDto } from '../articles/articles.types';

export type UserProfileAnalyticsResponse = UserInterestAnalyticsDto;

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

export interface PublicProfileResponse {
  id: string;
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  location: string | null;
  websiteUrl: string | null;
  createdAt: string;
}

export type FriendshipRelationship = 'NONE' | 'FRIEND' | 'PENDING_SENT' | 'PENDING_RECEIVED';

export interface UserSearchResultResponse extends PublicProfileResponse {
  relationship: FriendshipRelationship;
}

export interface PaginatedPublicProfileRecords {
  items: PublicProfileRecord[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedUserSearchResults {
  items: UserSearchResultResponse[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PublicProfileRecord {
  id: string;
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  location: string | null;
  websiteUrl: string | null;
  createdAt: Date;
}

export type UserIdentityRecord = Prisma.UserGetPayload<{
  include: { profile: true; settings: true; roles: true };
}>;
