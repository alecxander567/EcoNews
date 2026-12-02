import { Router } from 'express';

import { authRateLimiter } from '../../shared/middleware/rate-limit.middleware';
import { validate } from '../../shared/middleware/validate.middleware';
import { login, logout, refresh, signUp } from './auth.controller';
import {
  logoutSchema,
  refreshTokenRequestSchema,
  signInSchema,
  signUpSchema,
} from './auth.validation';

export const authRouter = Router();

authRouter.post('/signup', authRateLimiter, validate(signUpSchema, 'body', 'body'), signUp);
authRouter.post('/login', authRateLimiter, validate(signInSchema, 'body', 'body'), login);
authRouter.post(
  '/refresh',
  authRateLimiter,
  validate(refreshTokenRequestSchema, 'body', 'body'),
  refresh,
);
authRouter.post('/logout', authRateLimiter, validate(logoutSchema, 'body', 'body'), logout);
