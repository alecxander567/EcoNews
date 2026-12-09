import { Router } from 'express';

import { authenticate } from '../auth/auth.middleware';
import { messageWriteRateLimiter } from '../../shared/middleware/rate-limit.middleware';
import { validate } from '../../shared/middleware/validate.middleware';
import {
  getConversation,
  getUnreadCount,
  listConversations,
  listMessages,
  listParticipants,
  markConversationRead,
  openCommunityConversation,
  sendMessage,
  startDirectConversation,
} from './messages.controller';
import {
  conversationCommunityParamsSchema,
  conversationIdParamsSchema,
  conversationQuerySchema,
  createDirectConversationSchema,
  markConversationReadSchema,
  messageQuerySchema,
  sendMessageSchema,
} from './messages.validation';

export const messagesRouter = Router();

messagesRouter.get(
  '',
  authenticate,
  validate(conversationQuerySchema, 'query', 'query'),
  listConversations,
);

// Static path before the ":conversationId" route below.
messagesRouter.get('/unread-count', authenticate, getUnreadCount);

messagesRouter.post(
  '/direct',
  authenticate,
  messageWriteRateLimiter,
  validate(createDirectConversationSchema, 'body', 'body'),
  startDirectConversation,
);

messagesRouter.post(
  '/communities/:communityId',
  authenticate,
  messageWriteRateLimiter,
  validate(conversationCommunityParamsSchema, 'params', 'params'),
  openCommunityConversation,
);

messagesRouter.get(
  '/:conversationId',
  authenticate,
  validate(conversationIdParamsSchema, 'params', 'params'),
  getConversation,
);

messagesRouter.get(
  '/:conversationId/participants',
  authenticate,
  validate(conversationIdParamsSchema, 'params', 'params'),
  listParticipants,
);

messagesRouter.get(
  '/:conversationId/messages',
  authenticate,
  validate(conversationIdParamsSchema, 'params', 'params'),
  validate(messageQuerySchema, 'query', 'query'),
  listMessages,
);

messagesRouter.post(
  '/:conversationId/messages',
  authenticate,
  messageWriteRateLimiter,
  validate(conversationIdParamsSchema, 'params', 'params'),
  validate(sendMessageSchema, 'body', 'body'),
  sendMessage,
);

messagesRouter.post(
  '/:conversationId/read',
  authenticate,
  messageWriteRateLimiter,
  validate(conversationIdParamsSchema, 'params', 'params'),
  validate(markConversationReadSchema, 'body', 'body'),
  markConversationRead,
);
