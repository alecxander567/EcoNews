import { Router } from 'express';

import { authenticate } from '../auth/auth.middleware';
import { createImageUploadMiddleware } from '../../shared/middleware/image-upload.middleware';
import { profileWriteRateLimiter } from '../../shared/middleware/rate-limit.middleware';
import { validate } from '../../shared/middleware/validate.middleware';
import {
  getCurrentUser,
  getMyAnalytics,
  getPublicProfile,
  searchUsers,
  updateMyProfile,
  uploadMyAvatar,
} from './users.controller';
import { userIdParamsSchema, updateProfileSchema, userSearchQuerySchema } from './users.validation';

export const usersRouter = Router();

usersRouter.get('/me', authenticate, getCurrentUser);

usersRouter.get('/me/analytics', authenticate, getMyAnalytics);

usersRouter.get('/', authenticate, validate(userSearchQuerySchema, 'query', 'query'), searchUsers);

usersRouter.get(
  '/:userId',
  authenticate,
  validate(userIdParamsSchema, 'params', 'params'),
  getPublicProfile,
);

usersRouter.patch(
  '/me/profile',
  authenticate,
  profileWriteRateLimiter,
  validate(updateProfileSchema, 'body', 'body'),
  updateMyProfile,
);

usersRouter.post(
  '/me/avatar',
  authenticate,
  profileWriteRateLimiter,
  createImageUploadMiddleware('avatar'),
  uploadMyAvatar,
);
