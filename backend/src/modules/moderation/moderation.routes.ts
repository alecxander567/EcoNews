import { Router } from 'express';

import {
  adminWriteRateLimiter,
  reportWriteRateLimiter,
} from '../../shared/middleware/rate-limit.middleware';
import { validate } from '../../shared/middleware/validate.middleware';
import {
  approveAdminSubmission,
  listAdminSubmissions,
  rejectAdminSubmission,
} from '../articles/articles.review.controller';
import {
  approveSubmissionSchema,
  rejectSubmissionSchema,
  submissionIdParamsSchema,
  submissionQueueQuerySchema,
} from '../articles/articles.review.validation';
import { authenticate, requirePlatformRole } from '../auth/auth.middleware';
import {
  createReport,
  dismissReport,
  getAdminOverview,
  getUserRoles,
  listAdminLogs,
  listReports,
  resolveReport,
  updateUserRoles,
} from './moderation.controller';
import {
  adminLogQuerySchema,
  createReportSchema,
  reportIdParamsSchema,
  reportQueueQuerySchema,
  reviewReportSchema,
  updateUserRolesSchema,
  userIdParamsSchema,
} from './moderation.validation';

export const reportsRouter = Router();

reportsRouter.post(
  '',
  authenticate,
  reportWriteRateLimiter,
  validate(createReportSchema, 'body', 'body'),
  createReport,
);

export const adminRouter = Router();

adminRouter.use(authenticate);

adminRouter.get('/overview', requirePlatformRole('MODERATOR'), getAdminOverview);

adminRouter.get(
  '/submissions',
  requirePlatformRole('MODERATOR'),
  validate(submissionQueueQuerySchema, 'query', 'query'),
  listAdminSubmissions,
);

adminRouter.post(
  '/submissions/:submissionId/approve',
  requirePlatformRole('MODERATOR'),
  adminWriteRateLimiter,
  validate(submissionIdParamsSchema, 'params', 'params'),
  validate(approveSubmissionSchema, 'body', 'body'),
  approveAdminSubmission,
);

adminRouter.post(
  '/submissions/:submissionId/reject',
  requirePlatformRole('MODERATOR'),
  adminWriteRateLimiter,
  validate(submissionIdParamsSchema, 'params', 'params'),
  validate(rejectSubmissionSchema, 'body', 'body'),
  rejectAdminSubmission,
);

adminRouter.get(
  '/reports',
  requirePlatformRole('MODERATOR'),
  validate(reportQueueQuerySchema, 'query', 'query'),
  listReports,
);

adminRouter.post(
  '/reports/:reportId/resolve',
  requirePlatformRole('MODERATOR'),
  adminWriteRateLimiter,
  validate(reportIdParamsSchema, 'params', 'params'),
  validate(reviewReportSchema, 'body', 'body'),
  resolveReport,
);

adminRouter.post(
  '/reports/:reportId/dismiss',
  requirePlatformRole('MODERATOR'),
  adminWriteRateLimiter,
  validate(reportIdParamsSchema, 'params', 'params'),
  validate(reviewReportSchema, 'body', 'body'),
  dismissReport,
);

adminRouter.get(
  '/users/:userId/roles',
  requirePlatformRole('ADMIN'),
  validate(userIdParamsSchema, 'params', 'params'),
  getUserRoles,
);

adminRouter.put(
  '/users/:userId/roles',
  requirePlatformRole('ADMIN'),
  adminWriteRateLimiter,
  validate(userIdParamsSchema, 'params', 'params'),
  validate(updateUserRolesSchema, 'body', 'body'),
  updateUserRoles,
);

adminRouter.get(
  '/logs',
  requirePlatformRole('ADMIN'),
  validate(adminLogQuerySchema, 'query', 'query'),
  listAdminLogs,
);
