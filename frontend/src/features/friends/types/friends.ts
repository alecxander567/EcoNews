import type { Paginated } from "../../news/types/article";

export type FriendRequestStatus =
  "PENDING" | "ACCEPTED" | "DECLINED" | "CANCELLED";

export interface FriendSummary {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface FriendRequest {
  id: string;
  senderId: string;
  receiverId: string;
  status: FriendRequestStatus;
  createdAt: string;
  respondedAt: string | null;
  sender: FriendSummary;
  receiver: FriendSummary;
}

export interface Friend {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  since: string;
}

export type FriendshipRelationship =
  "NONE" | "FRIEND" | "PENDING_SENT" | "PENDING_RECEIVED";

export interface UserSearchResult {
  id: string;
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  location: string | null;
  websiteUrl: string | null;
  createdAt: string;
  relationship: FriendshipRelationship;
}

export interface PaginatedFriendRequests extends Paginated<FriendRequest> {}
export interface PaginatedUserSearchResults extends Paginated<UserSearchResult> {}
export interface PaginatedFriends extends Paginated<Friend> {}

export interface FriendshipStatus {
  areFriends: boolean;
  pendingRequest: FriendRequest | null;
}

export interface UpdateProfileInput {
  displayName?: string;
  bio?: string | null;
  location?: string | null;
  websiteUrl?: string | null;
}
