import { request } from "../../../lib/api/client";
import type {
  Friend,
  FriendRequest,
  FriendshipStatus,
  PaginatedFriendRequests,
  PaginatedFriends,
  PaginatedUserSearchResults,
  UpdateProfileInput,
} from "../types/friends";

/** API calls for profiles and friendships. No UI or cache logic lives here. */
export const friendsService = {
  getPublicProfile(userId: string): Promise<Friend> {
    return request<Friend>(`/users/${encodeURIComponent(userId)}`);
  },

  updateMyProfile(input: UpdateProfileInput): Promise<Friend> {
    return request<Friend>("/users/me/profile", {
      method: "PATCH",
      body: input,
    });
  },

  searchUsers(query: {
    search: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedUserSearchResults> {
    return request<PaginatedUserSearchResults>("/users", {
      query: { ...query },
    });
  },

  sendFriendRequest(receiverId: string): Promise<FriendRequest> {
    return request<FriendRequest>("/friends/requests", {
      method: "POST",
      body: { receiverId },
    });
  },

  listReceivedFriendRequests(
    query: { page?: number; limit?: number } = {},
  ): Promise<PaginatedFriendRequests> {
    return request<PaginatedFriendRequests>("/friends/requests/received", {
      query: { ...query },
    });
  },

  listSentFriendRequests(
    query: { page?: number; limit?: number } = {},
  ): Promise<PaginatedFriendRequests> {
    return request<PaginatedFriendRequests>("/friends/requests/sent", {
      query: { ...query },
    });
  },

  acceptFriendRequest(requestId: string): Promise<FriendRequest> {
    return request<FriendRequest>(
      `/friends/requests/${encodeURIComponent(requestId)}/accept`,
      { method: "POST" },
    );
  },

  declineFriendRequest(requestId: string): Promise<FriendRequest> {
    return request<FriendRequest>(
      `/friends/requests/${encodeURIComponent(requestId)}/decline`,
      { method: "POST" },
    );
  },

  cancelFriendRequest(requestId: string): Promise<void> {
    return request<void>(
      `/friends/requests/${encodeURIComponent(requestId)}/cancel`,
      { method: "DELETE" },
    );
  },

  listFriends(
    query: { page?: number; limit?: number } = {},
  ): Promise<PaginatedFriends> {
    return request<PaginatedFriends>("/friends", {
      query: { ...query },
    });
  },

  removeFriend(userId: string): Promise<{ removed: boolean }> {
    return request<{ removed: boolean }>(
      `/friends/${encodeURIComponent(userId)}`,
      {
        method: "DELETE",
      },
    );
  },

  checkFriendshipStatus(userId: string): Promise<FriendshipStatus> {
    return request<FriendshipStatus>(
      `/friends/${encodeURIComponent(userId)}/status`,
    );
  },
};
