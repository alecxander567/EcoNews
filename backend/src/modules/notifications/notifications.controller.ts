import type { Response } from 'express';

import { asyncHandler } from '../../shared/utils/async-handler';
import { sendSuccess } from '../../shared/utils/response';
import type { AuthenticatedContext } from '../auth/auth.types';
import { notificationsService } from './notifications.service';
import type {
  NotificationIdParamsInput,
  NotificationListQueryInput,
  RegisterPushTokenInput,
  RemovePushTokenInput,
} from './notifications.validation';

function authenticatedUserId(res: Response): string {
  return (res.locals.auth as AuthenticatedContext).userId;
}

function body<T>(res: Response): T {
  return res.locals.body as T;
}

function params<T>(res: Response): T {
  return res.locals.params as T;
}

function query<T>(res: Response): T {
  return res.locals.query as T;
}

export const listNotifications = asyncHandler(async (_req, res) => {
  const userId = authenticatedUserId(res);
  const input = query<NotificationListQueryInput>(res);

  sendSuccess(res, await notificationsService.listInbox(userId, input));
});

export const getUnreadNotificationCount = asyncHandler(async (_req, res) => {
  const userId = authenticatedUserId(res);

  sendSuccess(res, await notificationsService.getUnreadCount(userId));
});

export const markNotificationRead = asyncHandler(async (_req, res) => {
  const userId = authenticatedUserId(res);
  const { notificationId } = params<NotificationIdParamsInput>(res);

  sendSuccess(res, await notificationsService.markRead(notificationId, userId));
});

export const markAllNotificationsRead = asyncHandler(async (_req, res) => {
  const userId = authenticatedUserId(res);

  sendSuccess(res, await notificationsService.markAllRead(userId));
});

export const registerPushToken = asyncHandler(async (_req, res) => {
  const userId = authenticatedUserId(res);
  const input = body<RegisterPushTokenInput>(res);

  sendSuccess(res, await notificationsService.registerPushToken(userId, input), 201);
});

export const removePushToken = asyncHandler(async (_req, res) => {
  const userId = authenticatedUserId(res);
  const { token } = body<RemovePushTokenInput>(res);

  sendSuccess(res, await notificationsService.removePushToken(userId, token));
});
