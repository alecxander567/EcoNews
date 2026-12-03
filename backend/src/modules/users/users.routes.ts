import { Router } from 'express';

import { authenticate } from '../auth/auth.middleware';
import { validate } from '../../shared/middleware/validate.middleware';
import { getCurrentUser, getPublicProfile, searchUsers, updateMyProfile } from './users.controller';
import { userIdParamsSchema, updateProfileSchema, userSearchQuerySchema } from './users.validation';

export const usersRouter = Router();

usersRouter.get('/me', authenticate, getCurrentUser);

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
  validate(updateProfileSchema, 'body', 'body'),
  updateMyProfile,
);
