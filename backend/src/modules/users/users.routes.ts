import { Router } from 'express';

import { authenticate } from '../auth/auth.middleware';
import { getCurrentUser } from './users.controller';

export const usersRouter = Router();

usersRouter.get('/me', authenticate, getCurrentUser);
