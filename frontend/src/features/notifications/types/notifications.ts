export type NotificationType =
  | "FRIEND_REQUEST"
  | "FRIEND_ACCEPTED"
  | "ARTICLE_VOTE"
  | "ARTICLE_COMMENT"
  | "COMMUNITY_INVITATION"
  | "COMMUNITY_JOIN_APPROVED"
  | "COMMUNITY_POST_CREATED"
  | "COMMUNITY_POST_APPROVED"
  | "COMMUNITY_POST_REJECTED"
  | "NEW_MESSAGE"
  | "CHALLENGE_AVAILABLE"
  | "CHALLENGE_COMPLETED"
  | "BADGE_EARNED"
  | "ARTICLE_UPVOTE"
  | "ARTICLE_DOWNVOTE"
  | "COMMUNITY_POST_UPVOTE"
  | "COMMUNITY_POST_DOWNVOTE"
  | "COMMUNITY_POST_COMMENT"
  | "COMMUNITY_JOIN_REQUEST"
  | "ARTICLE_SUBMISSION_APPROVED"
  | "ARTICLE_SUBMISSION_REJECTED"
  | "ARTICLE_SUBMISSION_PENDING"
  | "SYSTEM";

export interface NotificationActor {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface AppNotification {
  id: string;
  type: NotificationType;
  actor: NotificationActor | null;
  referenceType: string | null;
  referenceId: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface PaginatedNotifications {
  items: AppNotification[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  unreadCount: number;
}

export interface UnreadNotificationCount {
  count: number;
}

export interface MarkAllNotificationsReadResult {
  marked: number;
}

export type PushPlatform = "ANDROID" | "IOS";

export interface RegisterPushTokenInput {
  token: string;
  platform: PushPlatform;
  deviceId?: string;
}

export interface PushToken {
  id: string;
  platform: PushPlatform;
  deviceId: string | null;
  lastUsedAt: string | null;
  createdAt: string;
}

export type PushPermissionStatus =
  "checking" | "granted" | "denied" | "undetermined" | "unsupported";
