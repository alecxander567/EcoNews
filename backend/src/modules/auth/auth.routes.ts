import { Router } from 'express';

import { authRateLimiter } from '../../shared/middleware/rate-limit.middleware';
import { validate } from '../../shared/middleware/validate.middleware';
import {
  forgotPassword,
  login,
  logout,
  refresh,
  resetPassword,
  signUp,
  verifyResetCode,
} from './auth.controller';
import {
  forgotPasswordSchema,
  logoutSchema,
  refreshTokenRequestSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
  verifyResetCodeSchema,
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
authRouter.post(
  '/forgot-password',
  authRateLimiter,
  validate(forgotPasswordSchema, 'body', 'body'),
  forgotPassword,
);
authRouter.post(
  '/verify-reset-code',
  authRateLimiter,
  validate(verifyResetCodeSchema, 'body', 'body'),
  verifyResetCode,
);
authRouter.post(
  '/reset-password',
  authRateLimiter,
  validate(resetPasswordSchema, 'body', 'body'),
  resetPassword,
);
