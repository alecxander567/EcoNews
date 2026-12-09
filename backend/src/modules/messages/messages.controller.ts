import type { Response } from 'express';

import { asyncHandler } from '../../shared/utils/async-handler';
import { sendSuccess } from '../../shared/utils/response';
import type { AuthenticatedContext } from '../auth/auth.types';
import { messagesService } from './messages.service';
import type {
  ConversationCommunityParamsInput,
  ConversationIdParamsInput,
  ConversationQueryInput,
  CreateDirectConversationInput,
  MarkConversationReadInput,
  MessageQueryInput,
  SendMessageInput,
} from './messages.validation';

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

export const listConversations = asyncHandler(async (_req, res) => {
  const userId = authenticatedUserId(res);
  const input = query<ConversationQueryInput>(res);

  sendSuccess(res, await messagesService.listConversations(userId, input));
});

export const getUnreadCount = asyncHandler(async (_req, res) => {
  const userId = authenticatedUserId(res);

  sendSuccess(res, await messagesService.getUnreadCount(userId));
});

export const startDirectConversation = asyncHandler(async (_req, res) => {
  const userId = authenticatedUserId(res);
  const input = body<CreateDirectConversationInput>(res);

  sendSuccess(res, await messagesService.startDirectConversation(userId, input), 201);
});

export const openCommunityConversation = asyncHandler(async (_req, res) => {
  const { communityId } = params<ConversationCommunityParamsInput>(res);
  const userId = authenticatedUserId(res);

  sendSuccess(res, await messagesService.openCommunityConversation(communityId, userId), 201);
});

export const getConversation = asyncHandler(async (_req, res) => {
  const { conversationId } = params<ConversationIdParamsInput>(res);
  const userId = authenticatedUserId(res);

  sendSuccess(res, await messagesService.getConversation(conversationId, userId));
});

export const listParticipants = asyncHandler(async (_req, res) => {
  const { conversationId } = params<ConversationIdParamsInput>(res);
  const userId = authenticatedUserId(res);

  sendSuccess(res, {
    items: await messagesService.listParticipants(conversationId, userId),
  });
});

export const listMessages = asyncHandler(async (_req, res) => {
  const { conversationId } = params<ConversationIdParamsInput>(res);
  const userId = authenticatedUserId(res);
  const input = query<MessageQueryInput>(res);

  sendSuccess(res, await messagesService.listMessages(conversationId, userId, input));
});

export const sendMessage = asyncHandler(async (_req, res) => {
  const { conversationId } = params<ConversationIdParamsInput>(res);
  const userId = authenticatedUserId(res);
  const input = body<SendMessageInput>(res);

  sendSuccess(res, await messagesService.sendMessage(conversationId, userId, input), 201);
});

export const markConversationRead = asyncHandler(async (_req, res) => {
  const { conversationId } = params<ConversationIdParamsInput>(res);
  const userId = authenticatedUserId(res);
  const input = body<MarkConversationReadInput>(res);

  sendSuccess(res, await messagesService.markRead(conversationId, userId, input));
});
