import type { Request, Response } from 'express';

import { HttpError } from '../../shared/errors/http-error';
import { asyncHandler } from '../../shared/utils/async-handler';
import { sendSuccess } from '../../shared/utils/response';
import { usersService } from './users.service';
import type { UserResponse } from './users.types';
import type { UpdateProfileInput, UserSearchQueryInput } from './users.validation';

function params<T>(res: Response): T {
  return res.locals.params as T;
}

function body<T>(res: Response): T {
  return res.locals.body as T;
}

export const getCurrentUser = asyncHandler(async (_req, res) => {
  const user = res.locals.authUser as UserResponse;
  sendSuccess(res, usersService.getCurrentUser(user));
});

export const getMyAnalytics = asyncHandler(async (_req, res) => {
  const userId = (res.locals.authUser as UserResponse).id;
  sendSuccess(res, await usersService.getMyAnalytics(userId));
});

export const getPublicProfile = asyncHandler(async (_req, res) => {
  const { userId } = params<{ userId: string }>(res);
  const viewerId = (res.locals.authUser as UserResponse).id;
  sendSuccess(res, await usersService.getPublicProfile(userId, viewerId));
});

export const searchUsers = asyncHandler(async (_req, res) => {
  const viewerId = (res.locals.authUser as UserResponse).id;
  const input = res.locals.query as UserSearchQueryInput;
  sendSuccess(res, await usersService.searchUsers(viewerId, input));
});

export const updateMyProfile = asyncHandler(async (_req, res) => {
  const userId = (res.locals.authUser as UserResponse).id;
  const input = body<UpdateProfileInput>(res);
  sendSuccess(res, await usersService.updateMyProfile(userId, input));
});

export const uploadMyAvatar = asyncHandler(async (req: Request, res) => {
  const userId = (res.locals.authUser as UserResponse).id;
  const file = req.file;

  if (!file) {
    throw new HttpError(400, 'Choose an image to upload.', 'IMAGE_REQUIRED');
  }

  sendSuccess(
    res,
    await usersService.updateMyAvatar(userId, {
      buffer: file.buffer,
      mimeType: file.mimetype,
      filename: file.originalname,
    }),
  );
});
