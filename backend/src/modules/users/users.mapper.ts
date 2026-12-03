import type {
  PublicProfileRecord,
  PublicProfileResponse,
  UserIdentityRecord,
  UserResponse,
} from './users.types';

/** Maps a persistence record to the only user shape allowed to leave the API. */
export function toUserResponse(user: UserIdentityRecord): UserResponse {
  return {
    id: user.id,
    email: user.email,
    accountStatus: user.accountStatus,
    emailVerified: user.emailVerifiedAt !== null,
    createdAt: user.createdAt.toISOString(),
    profile: user.profile
      ? {
          username: user.profile.username,
          displayName: user.profile.displayName,
          bio: user.profile.bio,
          avatarUrl: user.profile.avatarUrl,
          location: user.profile.location,
          websiteUrl: user.profile.websiteUrl,
        }
      : null,
    settings: user.settings
      ? {
          theme: user.settings.theme,
          language: user.settings.language,
          pushEnabled: user.settings.pushEnabled,
          emailEnabled: user.settings.emailEnabled,
        }
      : null,
    roles: user.roles.map((role) => role.role),
  };
}

/** Maps a public profile record to the public-facing DTO. */
export function toPublicProfileResponse(profile: PublicProfileRecord): PublicProfileResponse {
  return {
    id: profile.id,
    username: profile.username,
    displayName: profile.displayName,
    bio: profile.bio,
    avatarUrl: profile.avatarUrl,
    location: profile.location,
    websiteUrl: profile.websiteUrl,
    createdAt: profile.createdAt.toISOString(),
  };
}
