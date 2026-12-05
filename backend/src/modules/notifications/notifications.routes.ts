import { Router } from 'express';

import { authenticate } from '../auth/auth.middleware';
import { notificationWriteRateLimiter } from '../../shared/middleware/rate-limit.middleware';
import { validate } from '../../shared/middleware/validate.middleware';
import {
  getUnreadNotificationCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  registerPushToken,
  removePushToken,
} from './notifications.controller';
import {
  notificationIdParamsSchema,
  notificationListQuerySchema,
  registerPushTokenSchema,
  removePushTokenSchema,
} from './notifications.validation';

export const notificationsRouter = Router();

notificationsRouter.get(
  '',
  authenticate,
  validate(notificationListQuerySchema, 'query', 'query'),
  listNotifications,
);

notificationsRouter.get('/unread-count', authenticate, getUnreadNotificationCount);

notificationsRouter.post(
  '/read-all',
  authenticate,
  notificationWriteRateLimiter,
  markAllNotificationsRead,
);

notificationsRouter.post(
  '/push-tokens',
  authenticate,
  notificationWriteRateLimiter,
  validate(registerPushTokenSchema, 'body', 'body'),
  registerPushToken,
);

notificationsRouter.delete(
  '/push-tokens',
  authenticate,
  notificationWriteRateLimiter,
  validate(removePushTokenSchema, 'body', 'body'),
  removePushToken,
);

notificationsRouter.post(
  '/:notificationId/read',
  authenticate,
  notificationWriteRateLimiter,
  validate(notificationIdParamsSchema, 'params', 'params'),
  markNotificationRead,
);
