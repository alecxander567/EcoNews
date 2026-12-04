import { z } from 'zod';

function isCalendarDate(value: string): boolean {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

const challengeDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be a YYYY-MM-DD date.')
  .refine(isCalendarDate, 'Date must be a real calendar date.');

export const completeChallengeSchema = z
  .object({
    proofUrl: z
      .string()
      .trim()
      .max(2048)
      .url('Proof URL must be a valid URL.')
      .refine((value) => /^https?:\/\//i.test(value), 'Only HTTP or HTTPS links are accepted.')
      .optional()
      .nullable(),
  })
  .strict();

export const generateDailyChallengeSchema = z
  .object({
    date: challengeDateSchema.optional(),
  })
  .strict();

export const dailyChallengeIdParamsSchema = z.object({
  dailyChallengeId: z.string().uuid('A valid daily challenge id is required.'),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  date: challengeDateSchema.optional(),
});

export type CompleteChallengeInput = z.infer<typeof completeChallengeSchema>;
export type GenerateDailyChallengeInput = z.infer<typeof generateDailyChallengeSchema>;
export type DailyChallengeIdParamsInput = z.infer<typeof dailyChallengeIdParamsSchema>;
export type PaginationQueryInput = z.infer<typeof paginationQuerySchema>;
