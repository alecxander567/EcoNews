import { Router } from 'express';

import { authenticate } from '../auth/auth.middleware';
import { friendWriteRateLimiter } from '../../shared/middleware/rate-limit.middleware';
import { validate } from '../../shared/middleware/validate.middleware';
import {
  acceptFriendRequest,
  cancelFriendRequest,
  checkFriendshipStatus,
  declineFriendRequest,
  listFriends,
  listReceivedFriendRequests,
  listSentFriendRequests,
  removeFriend,
  sendFriendRequest,
} from './friends.controller';
import {
  friendRequestIdParamsSchema,
  paginationQuerySchema,
  sendFriendRequestSchema,
  userIdParamsSchema,
} from './friends.validation';

export const friendsRouter = Router();

friendsRouter.post(
  '/requests',
  authenticate,
  friendWriteRateLimiter,
  validate(sendFriendRequestSchema, 'body', 'body'),
  sendFriendRequest,
);

friendsRouter.get(
  '/requests/received',
  authenticate,
  validate(paginationQuerySchema, 'query', 'query'),
  listReceivedFriendRequests,
);

friendsRouter.get(
  '/requests/sent',
  authenticate,
  validate(paginationQuerySchema, 'query', 'query'),
  listSentFriendRequests,
);

friendsRouter.post(
  '/requests/:requestId/accept',
  authenticate,
  friendWriteRateLimiter,
  validate(friendRequestIdParamsSchema, 'params', 'params'),
  acceptFriendRequest,
);

friendsRouter.post(
  '/requests/:requestId/decline',
  authenticate,
  friendWriteRateLimiter,
  validate(friendRequestIdParamsSchema, 'params', 'params'),
  declineFriendRequest,
);

friendsRouter.delete(
  '/requests/:requestId/cancel',
  authenticate,
  friendWriteRateLimiter,
  validate(friendRequestIdParamsSchema, 'params', 'params'),
  cancelFriendRequest,
);

friendsRouter.get('', authenticate, validate(paginationQuerySchema, 'query', 'query'), listFriends);

friendsRouter.delete(
  '/:userId',
  authenticate,
  friendWriteRateLimiter,
  validate(userIdParamsSchema, 'params', 'params'),
  removeFriend,
);

friendsRouter.get(
  '/:userId/status',
  authenticate,
  validate(userIdParamsSchema, 'params', 'params'),
  checkFriendshipStatus,
);
