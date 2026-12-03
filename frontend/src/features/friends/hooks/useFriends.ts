import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { friendsService } from "../services/friends.service";
import type {
  Friend,
  FriendRequest,
  PaginatedFriendRequests,
  PaginatedFriends,
  UpdateProfileInput,
} from "../types/friends";

const friendsKey = ["friends"] as const;
const friendRequestsKey = ["friend-requests"] as const;
const receivedKey = (query: { page?: number; limit?: number }) =>
  ["friend-requests", "received", query] as const;
const sentKey = (query: { page?: number; limit?: number }) =>
  ["friend-requests", "sent", query] as const;
const friendshipStatusKey = (userId: string) =>
  ["friendship-status", userId] as const;
const userSearchKey = ["user-search"] as const;

/** Searches public profiles by username or display name. */
export function useUserSearch(search: string) {
  const trimmed = search.trim();

  return useQuery({
    queryKey: [...userSearchKey, trimmed],
    queryFn: () =>
      friendsService.searchUsers({ search: trimmed, page: 1, limit: 25 }),
    enabled: trimmed.length >= 2,
  });
}

/** Lists the authenticated user's friends. */
export function useFriends(query: { page?: number; limit?: number } = {}) {
  return useQuery({
    queryKey: [...friendsKey, query],
    queryFn: ({ signal }) =>
      friendsService.listFriends(query).then((data) => data),
  });
}

/** Lists friend requests received by the authenticated user. */
export function useReceivedFriendRequests(
  query: { page?: number; limit?: number } = {},
) {
  return useQuery({
    queryKey: receivedKey(query),
    queryFn: () => friendsService.listReceivedFriendRequests(query),
  });
}

/** Lists friend requests sent by the authenticated user. */
export function useSentFriendRequests(
  query: { page?: number; limit?: number } = {},
) {
  return useQuery({
    queryKey: sentKey(query),
    queryFn: () => friendsService.listSentFriendRequests(query),
  });
}

/** Checks friendship status with another user. */
export function useFriendshipStatus(userId: string | null) {
  return useQuery({
    queryKey: friendshipStatusKey(userId ?? ""),
    queryFn: () => friendsService.checkFriendshipStatus(userId!),
    enabled: !!userId,
  });
}

/** Sends a friend request to another user. */
export function useSendFriendRequest() {
  const queryClient = useQueryClient();

  return useMutation<FriendRequest, Error, { receiverId: string }>({
    mutationFn: ({ receiverId }) =>
      friendsService.sendFriendRequest(receiverId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: friendRequestsKey });
      void queryClient.invalidateQueries({ queryKey: friendsKey });
      void queryClient.invalidateQueries({ queryKey: userSearchKey });
    },
  });
}

/** Accepts a pending friend request. */
export function useAcceptFriendRequest() {
  const queryClient = useQueryClient();

  return useMutation<FriendRequest, Error, { requestId: string }>({
    mutationFn: ({ requestId }) =>
      friendsService.acceptFriendRequest(requestId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: friendRequestsKey });
      void queryClient.invalidateQueries({ queryKey: friendsKey });
    },
  });
}

/** Declines a pending friend request. */
export function useDeclineFriendRequest() {
  const queryClient = useQueryClient();

  return useMutation<FriendRequest, Error, { requestId: string }>({
    mutationFn: ({ requestId }) =>
      friendsService.declineFriendRequest(requestId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: friendRequestsKey });
    },
  });
}

/** Cancels a pending friend request sent by the authenticated user. */
export function useCancelFriendRequest() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { requestId: string }>({
    mutationFn: ({ requestId }) =>
      friendsService.cancelFriendRequest(requestId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: friendRequestsKey });
    },
  });
}

/** Removes a friendship. */
export function useRemoveFriend() {
  const queryClient = useQueryClient();

  return useMutation<{ removed: boolean }, Error, { userId: string }>({
    mutationFn: ({ userId }) => friendsService.removeFriend(userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: friendsKey });
      void queryClient.invalidateQueries({ queryKey: friendRequestsKey });
    },
  });
}

/** Updates the authenticated user's profile. */
export function useUpdateMyProfile() {
  const queryClient = useQueryClient();

  return useMutation<Friend, Error, UpdateProfileInput>({
    mutationFn: (input) => friendsService.updateMyProfile(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
    },
  });
}
