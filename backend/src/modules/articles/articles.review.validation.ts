import { z } from 'zod';

import { categorySlugSchema } from './articles.validation';

const httpUrl = z
  .string()
  .trim()
  .max(2048)
  .url('Must be a valid URL.')
  .refine((value) => /^https?:\/\//i.test(value), 'Only HTTP or HTTPS links are accepted.');

export const submissionQueueQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED']).default('PENDING'),
});

export const submissionIdParamsSchema = z.object({
  submissionId: z.string().uuid('A valid submission id is required.'),
});

export const approveSubmissionSchema = z.preprocess(
  (value) => value ?? {},
  z
    .object({
      title: z.string().trim().min(1).max(500).optional(),
      summary: z.string().trim().min(1).max(2000).optional(),
      imageUrl: httpUrl.optional(),
      categorySlugs: z.array(categorySlugSchema).max(6).optional(),
    })
    .strict(),
);

export const rejectSubmissionSchema = z.preprocess(
  (value) => value ?? {},
  z
    .object({
      reason: z.string().trim().min(1).max(500).optional(),
    })
    .strict(),
);

export type SubmissionQueueQueryInput = z.infer<typeof submissionQueueQuerySchema>;
export type SubmissionIdParamsInput = z.infer<typeof submissionIdParamsSchema>;
export type ApproveSubmissionInput = z.infer<typeof approveSubmissionSchema>;
export type RejectSubmissionInput = z.infer<typeof rejectSubmissionSchema>;
