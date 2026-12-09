import type { Response } from 'express';

import { asyncHandler } from '../../shared/utils/async-handler';
import { sendSuccess } from '../../shared/utils/response';
import type { AuthenticatedContext } from '../auth/auth.types';
import { challengesService } from './challenges.service';
import type {
  CompleteChallengeInput,
  DailyChallengeIdParamsInput,
  GenerateDailyChallengeInput,
  PaginationQueryInput,
} from './challenges.validation';

function authenticatedUserId(res: Response): string {
  return (res.locals.auth as AuthenticatedContext).userId;
}

function body<T>(res: Response): T {
  return res.locals.body as T;
}

function query<T>(res: Response): T {
  return res.locals.query as T;
}

export const listDailyChallenges = asyncHandler(async (_req, res) => {
  const input = query<PaginationQueryInput>(res);
  sendSuccess(res, await challengesService.listDailyChallenges(input));
});

export const generateDailyChallenge = asyncHandler(async (_req, res) => {
  const input = body<GenerateDailyChallengeInput>(res);
  sendSuccess(res, await challengesService.generateDailySelection(input.date ?? undefined), 201);
});

export const completeChallenge = asyncHandler(async (_req, res) => {
  const { dailyChallengeId } = res.locals.params as DailyChallengeIdParamsInput;
  const userId = authenticatedUserId(res);
  const input = body<CompleteChallengeInput>(res);

  sendSuccess(
    res,
    await challengesService.completeChallenge(dailyChallengeId, userId, input.proofUrl ?? null),
  );
});

export const revokeChallengeCompletion = asyncHandler(async (_req, res) => {
  const { dailyChallengeId } = res.locals.params as DailyChallengeIdParamsInput;
  const userId = authenticatedUserId(res);

  await challengesService.revokeChallengeCompletion(dailyChallengeId, userId);
  sendSuccess(res, { revoked: true });
});

export const listBadges = asyncHandler(async (_req, res) => {
  const userId = authenticatedUserId(res);
  sendSuccess(res, await challengesService.listBadges(userId));
});

export const getGamificationProfile = asyncHandler(async (_req, res) => {
  const userId = authenticatedUserId(res);
  sendSuccess(res, await challengesService.getGamificationProfile(userId));
});

export const listUserChallengeCompletions = asyncHandler(async (_req, res) => {
  const userId = authenticatedUserId(res);
  const input = query<PaginationQueryInput>(res);
  sendSuccess(
    res,
    await challengesService.listUserChallengeCompletions(userId, input.page, input.limit),
  );
});
