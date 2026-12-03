import type { FriendRequestStatus } from '@prisma/client';

export interface FriendSummary {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface FriendRequestDto {
  id: string;
  senderId: string;
  receiverId: string;
  status: FriendRequestStatus;
  createdAt: string;
  respondedAt: string | null;
  sender: FriendSummary;
  receiver: FriendSummary;
}

export interface FriendDto {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  since: string;
}

export interface FriendshipCheckDto {
  areFriends: boolean;
  pendingRequest: FriendRequestDto | null;
}

export interface PaginatedFriendRequests {
  items: FriendRequestDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedFriends {
  items: FriendDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
