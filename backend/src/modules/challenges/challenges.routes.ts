import { Router } from 'express';

import { authenticate } from '../auth/auth.middleware';
import { challengeWriteRateLimiter } from '../../shared/middleware/rate-limit.middleware';
import { validate } from '../../shared/middleware/validate.middleware';
import {
  completeChallenge,
  generateDailyChallenge,
  getGamificationProfile,
  listBadges,
  listDailyChallenges,
  listUserChallengeCompletions,
  revokeChallengeCompletion,
} from './challenges.controller';
import {
  completeChallengeSchema,
  dailyChallengeIdParamsSchema,
  generateDailyChallengeSchema,
  paginationQuerySchema,
} from './challenges.validation';

export const challengesRouter = Router();

challengesRouter.get(
  '',
  authenticate,
  validate(paginationQuerySchema, 'query', 'query'),
  listDailyChallenges,
);

challengesRouter.post(
  '/daily-challenges',
  authenticate,
  challengeWriteRateLimiter,
  validate(generateDailyChallengeSchema, 'body', 'body'),
  generateDailyChallenge,
);

challengesRouter.post(
  '/daily-challenges/:dailyChallengeId/complete',
  authenticate,
  challengeWriteRateLimiter,
  validate(dailyChallengeIdParamsSchema, 'params', 'params'),
  validate(completeChallengeSchema, 'body', 'body'),
  completeChallenge,
);

challengesRouter.post(
  '/daily-challenges/:dailyChallengeId/revoke',
  authenticate,
  challengeWriteRateLimiter,
  validate(dailyChallengeIdParamsSchema, 'params', 'params'),
  revokeChallengeCompletion,
);

challengesRouter.get('/me/gamification', authenticate, getGamificationProfile);

challengesRouter.get('/me/badges', authenticate, listBadges);

challengesRouter.get(
  '/me/completions',
  authenticate,
  validate(paginationQuerySchema, 'query', 'query'),
  listUserChallengeCompletions,
);
