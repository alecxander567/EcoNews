import type { Response } from 'express';

import { asyncHandler } from '../../shared/utils/async-handler';
import { sendSuccess } from '../../shared/utils/response';
import type { AuthenticatedContext } from '../auth/auth.types';
import { moderationService } from './moderation.service';
import type {
  AdminLogQueryInput,
  CreateReportInput,
  ReportIdParamsInput,
  ReportQueueQueryInput,
  ReviewReportInput,
  UpdateUserRolesInput,
  UserIdParamsInput,
} from './moderation.validation';

function auth(res: Response): AuthenticatedContext {
  return res.locals.auth as AuthenticatedContext;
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

export const getAdminOverview = asyncHandler(async (_req, res) => {
  sendSuccess(res, await moderationService.getOverview());
});

export const createReport = asyncHandler(async (_req, res) => {
  const { userId } = auth(res);
  const input = body<CreateReportInput>(res);

  sendSuccess(res, await moderationService.createReport(userId, input), 201);
});

export const listReports = asyncHandler(async (_req, res) => {
  const input = query<ReportQueueQueryInput>(res);

  sendSuccess(res, await moderationService.listReports(input));
});

export const resolveReport = asyncHandler(async (_req, res) => {
  const { userId } = auth(res);
  const { reportId } = params<ReportIdParamsInput>(res);
  const { note } = body<ReviewReportInput>(res);

  sendSuccess(
    res,
    await moderationService.reviewReport({
      reportId,
      reviewerId: userId,
      status: 'RESOLVED',
      note,
    }),
  );
});

export const dismissReport = asyncHandler(async (_req, res) => {
  const { userId } = auth(res);
  const { reportId } = params<ReportIdParamsInput>(res);
  const { note } = body<ReviewReportInput>(res);

  sendSuccess(
    res,
    await moderationService.reviewReport({
      reportId,
      reviewerId: userId,
      status: 'DISMISSED',
      note,
    }),
  );
});

export const getUserRoles = asyncHandler(async (_req, res) => {
  const { userId } = params<UserIdParamsInput>(res);

  sendSuccess(res, await moderationService.getUserRoles(userId));
});

export const updateUserRoles = asyncHandler(async (_req, res) => {
  const { userId: actorId, roles: actorRoles } = auth(res);
  const { userId } = params<UserIdParamsInput>(res);
  const { roles } = body<UpdateUserRolesInput>(res);

  sendSuccess(
    res,
    await moderationService.updateUserRoles({ actorId, actorRoles, targetUserId: userId, roles }),
  );
});

export const listAdminLogs = asyncHandler(async (_req, res) => {
  const input = query<AdminLogQueryInput>(res);

  sendSuccess(res, await moderationService.listAdminLogs(input));
});
