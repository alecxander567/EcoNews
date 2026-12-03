import type { Response } from 'express';

import { asyncHandler } from '../../shared/utils/async-handler';
import { sendSuccess } from '../../shared/utils/response';
import type { AuthenticatedContext } from '../auth/auth.types';
import { friendsService } from './friends.service';
import type {
  FriendRequestIdParamsInput,
  PaginationQueryInput,
  SendFriendRequestInput,
  UserIdParamsInput,
} from './friends.validation';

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

export const sendFriendRequest = asyncHandler(async (_req, res) => {
  const input = body<SendFriendRequestInput>(res);
  const senderId = authenticatedUserId(res);

  sendSuccess(res, await friendsService.sendFriendRequest(senderId, input), 201);
});

export const acceptFriendRequest = asyncHandler(async (_req, res) => {
  const { requestId } = params<FriendRequestIdParamsInput>(res);
  const userId = authenticatedUserId(res);

  sendSuccess(res, await friendsService.acceptFriendRequest(requestId, userId));
});

export const declineFriendRequest = asyncHandler(async (_req, res) => {
  const { requestId } = params<FriendRequestIdParamsInput>(res);
  const userId = authenticatedUserId(res);

  sendSuccess(res, await friendsService.declineFriendRequest(requestId, userId));
});

export const cancelFriendRequest = asyncHandler(async (_req, res) => {
  const { requestId } = params<FriendRequestIdParamsInput>(res);
  const userId = authenticatedUserId(res);

  await friendsService.cancelFriendRequest(requestId, userId);
  res.status(204).send();
});

export const listReceivedFriendRequests = asyncHandler(async (_req, res) => {
  const userId = authenticatedUserId(res);
  const { page, limit } = query<PaginationQueryInput>(res);

  sendSuccess(res, await friendsService.listReceivedFriendRequests(userId, { page, limit }));
});

export const listSentFriendRequests = asyncHandler(async (_req, res) => {
  const userId = authenticatedUserId(res);
  const { page, limit } = query<PaginationQueryInput>(res);

  sendSuccess(res, await friendsService.listSentFriendRequests(userId, { page, limit }));
});

export const listFriends = asyncHandler(async (_req, res) => {
  const userId = authenticatedUserId(res);
  const { page, limit } = query<PaginationQueryInput>(res);

  sendSuccess(res, await friendsService.listFriends(userId, { page, limit }));
});

export const removeFriend = asyncHandler(async (_req, res) => {
  const { userId } = params<UserIdParamsInput>(res);
  const currentUserId = authenticatedUserId(res);

  await friendsService.removeFriend(currentUserId, userId);
  sendSuccess(res, { removed: true });
});

export const checkFriendshipStatus = asyncHandler(async (_req, res) => {
  const { userId } = params<UserIdParamsInput>(res);
  const currentUserId = authenticatedUserId(res);

  sendSuccess(res, await friendsService.checkFriendshipStatus(currentUserId, userId));
});
