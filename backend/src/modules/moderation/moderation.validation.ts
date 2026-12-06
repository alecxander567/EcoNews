import { z } from 'zod';

import { REPORT_REASONS, REPORT_TARGET_TYPES } from './moderation.types';

export const createReportSchema = z
  .object({
    targetType: z.enum(REPORT_TARGET_TYPES),
    targetId: z.string().uuid('A valid target id is required.'),
    reason: z.enum(REPORT_REASONS),
    description: z.string().trim().min(1).max(1_000).optional(),
  })
  .strict();

export const reportQueueQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z.enum(['PENDING', 'RESOLVED', 'DISMISSED']).optional(),
  targetType: z.enum(REPORT_TARGET_TYPES).optional(),
});

export const reportIdParamsSchema = z.object({
  reportId: z.string().uuid('A valid report id is required.'),
});

export const reviewReportSchema = z.preprocess(
  (value) => value ?? {},
  z
    .object({
      note: z.string().trim().min(1).max(1_000).optional(),
    })
    .strict(),
);

export const userIdParamsSchema = z.object({
  userId: z.string().uuid('A valid user id is required.'),
});

export const updateUserRolesSchema = z
  .object({
    roles: z
      .array(z.enum(['USER', 'MODERATOR', 'ADMIN', 'SUPER_ADMIN']))
      .min(1, 'At least one platform role is required.')
      .max(4)
      .refine((roles) => new Set(roles).size === roles.length, {
        message: 'Platform roles must be unique.',
      }),
  })
  .strict();

export const adminLogQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  action: z.string().trim().min(1).max(120).optional(),
  targetType: z.string().trim().min(1).max(60).optional(),
});

export type CreateReportInput = z.infer<typeof createReportSchema>;
export type ReportQueueQueryInput = z.infer<typeof reportQueueQuerySchema>;
export type ReportIdParamsInput = z.infer<typeof reportIdParamsSchema>;
export type ReviewReportInput = z.infer<typeof reviewReportSchema>;
export type UserIdParamsInput = z.infer<typeof userIdParamsSchema>;
export type UpdateUserRolesInput = z.infer<typeof updateUserRolesSchema>;
export type AdminLogQueryInput = z.infer<typeof adminLogQuerySchema>;
