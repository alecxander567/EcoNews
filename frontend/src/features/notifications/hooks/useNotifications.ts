import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback } from "react";

import { useAppForeground } from "../../../hooks/useAppForeground";
import { notificationsService } from "../services/notifications.service";
import type {
  AppNotification,
  MarkAllNotificationsReadResult,
} from "../types/notifications";

export const notificationKeys = {
  all: ["notifications"] as const,
  inbox: (limit: number) => ["notifications", "inbox", limit] as const,
  unread: ["notifications", "unread-count"] as const,
};

/** Loads the inbox newest-first with infinite pagination. */
export function useNotificationInbox(limit = 20) {
  return useInfiniteQuery({
    queryKey: notificationKeys.inbox(limit),
    queryFn: ({ pageParam, signal }) =>
      notificationsService.list({ page: pageParam, limit }, signal),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined,
    staleTime: 15_000,
  });
}

/** Polls the unread count so the header badge stays reasonably fresh. */
export function useUnreadNotificationCount(enabled = true) {
  const queryClient = useQueryClient();
  const refresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
  }, [queryClient]);

  // A background app misses poll ticks; refresh the badge the moment it returns.
  useAppForeground(refresh);

  return useQuery({
    queryKey: notificationKeys.unread,
    queryFn: ({ signal }) => notificationsService.unreadCount(signal),
    enabled,
    staleTime: 15_000,
    refetchInterval: 30_000,
  });
}

/** Marks one notification as read and refreshes inbox-derived caches. */
export function useMarkNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation<AppNotification, Error, string>({
    mutationFn: (notificationId) =>
      notificationsService.markRead(notificationId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();

  return useMutation<MarkAllNotificationsReadResult, Error, void>({
    mutationFn: () => notificationsService.markAllRead(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}
