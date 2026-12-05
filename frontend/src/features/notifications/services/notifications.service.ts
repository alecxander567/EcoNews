import { request } from "../../../lib/api/client";
import type {
  AppNotification,
  MarkAllNotificationsReadResult,
  PaginatedNotifications,
  PushToken,
  RegisterPushTokenInput,
  UnreadNotificationCount,
} from "../types/notifications";

/** API calls for the notification inbox and push-token registry. */
export const notificationsService = {
  list(
    query: { page?: number; limit?: number; unreadOnly?: boolean } = {},
    signal?: AbortSignal,
  ): Promise<PaginatedNotifications> {
    return request<PaginatedNotifications>("/notifications", {
      query: {
        page: query.page,
        limit: query.limit,
        unreadOnly:
          query.unreadOnly === undefined ? undefined : String(query.unreadOnly),
      },
      signal,
    });
  },

  unreadCount(signal?: AbortSignal): Promise<UnreadNotificationCount> {
    return request<UnreadNotificationCount>("/notifications/unread-count", {
      signal,
    });
  },

  markRead(notificationId: string): Promise<AppNotification> {
    return request<AppNotification>(
      `/notifications/${encodeURIComponent(notificationId)}/read`,
      { method: "POST" },
    );
  },

  markAllRead(): Promise<MarkAllNotificationsReadResult> {
    return request<MarkAllNotificationsReadResult>("/notifications/read-all", {
      method: "POST",
    });
  },

  registerPushToken(input: RegisterPushTokenInput): Promise<PushToken> {
    return request<PushToken>("/notifications/push-tokens", {
      method: "POST",
      body: input,
    });
  },

  removePushToken(token: string): Promise<{ removed: boolean }> {
    return request<{ removed: boolean }>("/notifications/push-tokens", {
      method: "DELETE",
      body: { token },
    });
  },
};
