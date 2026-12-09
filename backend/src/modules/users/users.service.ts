import { mediaStorage } from '../../infrastructure/media';
import { HttpError } from '../../shared/errors/http-error';
import { articlesService } from '../articles/articles.service';
import { friendsRepository } from '../friends/friends.repository';
import { toPublicProfileResponse, toUserResponse } from './users.mapper';
import { usersRepository } from './users.repository';
import type {
  FriendshipRelationship,
  PaginatedUserSearchResults,
  PublicProfileRecord,
  PublicProfileResponse,
  UserProfileAnalyticsResponse,
  UserResponse,
} from './users.types';
import type { UpdateProfileInput, UserSearchQueryInput } from './users.validation';

function relationshipFor(
  userId: string,
  relationships: {
    friendIds: Set<string>;
    sentPendingIds: Set<string>;
    receivedPendingIds: Set<string>;
  },
): FriendshipRelationship {
  if (relationships.friendIds.has(userId)) {
    return 'FRIEND';
  }

  if (relationships.sentPendingIds.has(userId)) {
    return 'PENDING_SENT';
  }

  if (relationships.receivedPendingIds.has(userId)) {
    return 'PENDING_RECEIVED';
  }

  return 'NONE';
}

export const usersService = {
  /**
   * Resolves the authenticated user from server-side state. The middleware and
   * the current-user endpoint share this so account status is always enforced.
   */
  async getAuthenticatedUser(userId: string): Promise<UserResponse> {
    const user = await usersRepository.findIdentityById(userId);

    if (!user) {
      throw new HttpError(401, 'Authentication required.', 'UNAUTHENTICATED');
    }

    if (user.accountStatus !== 'ACTIVE') {
      throw new HttpError(403, 'This account is not active.', 'ACCOUNT_INACTIVE');
    }

    return toUserResponse(user);
  },

  getCurrentUser(user: UserResponse): UserResponse {
    return user;
  },

  getMyAnalytics(userId: string): Promise<UserProfileAnalyticsResponse> {
    return articlesService.getUserInterestAnalytics(userId);
  },

  async getPublicProfile(userId: string, viewerId: string): Promise<PublicProfileResponse> {
    const profile = await usersRepository.findPublicProfile(userId);

    if (!profile) {
      throw new HttpError(404, 'Profile not found.', 'PROFILE_NOT_FOUND');
    }

    if (viewerId !== userId) {
      const blocked = await friendsRepository.findBlockBetween(viewerId, userId);
      if (blocked) {
        throw new HttpError(404, 'Profile not found.', 'PROFILE_NOT_FOUND');
      }
    }

    return toPublicProfileResponse(profile);
  },

  async searchUsers(
    viewerId: string,
    input: UserSearchQueryInput,
  ): Promise<PaginatedUserSearchResults> {
    const results = await usersRepository.searchPublicProfiles(
      viewerId,
      input.search,
      input.page,
      input.limit,
    );

    const relationships = await friendsRepository.findRelationshipsWith(
      viewerId,
      results.items.map((item) => item.id),
    );

    return {
      ...results,
      items: results.items.map((item: PublicProfileRecord) => ({
        ...toPublicProfileResponse(item),
        relationship: relationshipFor(item.id, relationships),
      })),
    };
  },

  async updateMyProfile(userId: string, input: UpdateProfileInput): Promise<PublicProfileResponse> {
    const user = await usersRepository.findIdentityById(userId);

    if (!user || user.accountStatus !== 'ACTIVE') {
      throw new HttpError(403, 'This account is not active.', 'ACCOUNT_INACTIVE');
    }

    const updated = await usersRepository.updateProfile(userId, {
      displayName: input.displayName,
      bio: input.bio,
      location: input.location,
      websiteUrl: input.websiteUrl,
    });

    return toPublicProfileResponse(updated);
  },

  /**
   * Uploads an avatar through the media provider, then stores the returned CDN
   * URL. The client never picks the URL; a failed upload leaves the old one.
   */
  async updateMyAvatar(
    userId: string,
    file: { buffer: Buffer; mimeType: string; filename?: string },
  ): Promise<PublicProfileResponse> {
    const user = await usersRepository.findIdentityById(userId);

    if (!user || user.accountStatus !== 'ACTIVE') {
      throw new HttpError(403, 'This account is not active.', 'ACCOUNT_INACTIVE');
    }

    if (!mediaStorage.isConfigured()) {
      throw new HttpError(
        503,
        'Profile photo upload is not available right now.',
        'MEDIA_NOT_CONFIGURED',
      );
    }

    const uploaded = await mediaStorage.uploadImage({
      buffer: file.buffer,
      mimeType: file.mimeType,
      filename: file.filename,
      folder: `econews/avatars/${userId}`,
    });

    const updated = await usersRepository.updateAvatar(userId, uploaded.url);

    return toPublicProfileResponse(updated);
  },
};
