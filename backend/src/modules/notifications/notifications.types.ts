import type { NotificationType, PushPlatform } from '@prisma/client';

export interface NotificationActorDto {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface NotificationDto {
  id: string;
  type: NotificationType;
  actor: NotificationActorDto | null;
  referenceType: string | null;
  referenceId: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface PaginatedNotifications {
  items: NotificationDto[];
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

export interface PushTokenDto {
  id: string;
  platform: PushPlatform;
  deviceId: string | null;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface RegisterPushTokenResult {
  token: PushTokenDto;
}

export interface EmitNotificationInput {
  userId: string;
  type: NotificationType;
  actorId?: string | null;
  referenceType?: string | null;
  referenceId?: string | null;
  dedupeKey?: string | null;
}

export interface EmitNotificationResult {
  notificationId: string;
  created: boolean;
}

export interface PushDeliverySummary {
  attempted: number;
  delivered: number;
  failed: number;
  skipped: number;
  invalidatedTokens: number;
}
