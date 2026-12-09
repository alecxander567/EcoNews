import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback } from "react";

import { useAppForeground } from "../../../hooks/useAppForeground";
import { messagingService } from "../services/messaging.service";
import type { Conversation } from "../types/messaging";

export const messagingKeys = {
  all: ["conversations"] as const,
  list: ["conversations", "list"] as const,
  unread: ["conversations", "unread-count"] as const,
  detail: (conversationId: string) =>
    ["conversations", conversationId] as const,
  messages: (conversationId: string) =>
    ["conversations", conversationId, "messages"] as const,
};

/** Lists the viewer's direct and community conversations, newest first. */
export function useConversations() {
  return useQuery({
    queryKey: messagingKeys.list,
    queryFn: () => messagingService.listConversations({ page: 1, limit: 25 }),
    refetchInterval: 30_000,
  });
}

/** Polls the total unread message count so the header badge stays fresh. */
export function useUnreadMessageCount(enabled = true) {
  const queryClient = useQueryClient();
  const refresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: messagingKeys.all });
  }, [queryClient]);

  useAppForeground(refresh);

  return useQuery({
    queryKey: messagingKeys.unread,
    queryFn: ({ signal }) => messagingService.unreadCount(signal),
    enabled,
    staleTime: 15_000,
    refetchInterval: 30_000,
  });
}

/** Loads one conversation with participants, unread count, and last message. */
export function useConversation(conversationId: string | null) {
  return useQuery({
    queryKey: messagingKeys.detail(conversationId ?? ""),
    queryFn: () => messagingService.getConversation(conversationId!),
    enabled: !!conversationId,
  });
}

/**
 * Loads messages newest-first so an inverted list can render the latest message
 * at the bottom and fetch older pages from the end.
 */
export function useConversationMessages(
  conversationId: string | null,
  limit = 30,
) {
  const query = useInfiniteQuery({
    queryKey: [...messagingKeys.messages(conversationId ?? ""), limit],
    queryFn: ({ pageParam, signal }) =>
      messagingService.listMessages(
        conversationId!,
        { page: pageParam, limit },
        signal,
      ),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined,
    enabled: !!conversationId,
  });

  const messages = query.data?.pages.flatMap((page) => page.items) ?? [];

  return {
    ...query,
    messages,
    total: query.data?.pages[0]?.total ?? 0,
  };
}

/** Starts (or reopens) a direct conversation with a friend. */
export function useStartDirectConversation() {
  const queryClient = useQueryClient();

  return useMutation<Conversation, Error, { participantId: string }>({
    mutationFn: ({ participantId }) =>
      messagingService.startDirectConversation(participantId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: messagingKeys.all });
    },
  });
}

/** Opens (or creates) the shared conversation of a community the viewer belongs to. */
export function useOpenCommunityConversation() {
  const queryClient = useQueryClient();

  return useMutation<Conversation, Error, { communityId: string }>({
    mutationFn: ({ communityId }) =>
      messagingService.openCommunityConversation(communityId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: messagingKeys.all });
    },
  });
}
