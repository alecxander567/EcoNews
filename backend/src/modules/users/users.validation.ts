import { z } from 'zod';

export const userIdParamsSchema = z.object({
  userId: z.string().uuid('A valid user id is required.'),
});

export const userSearchQuerySchema = z.object({
  search: z
    .string()
    .trim()
    .min(2, 'Enter at least two characters to search.')
    .max(80, 'Search is limited to 80 characters.'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type UserSearchQueryInput = z.infer<typeof userSearchQuerySchema>;

export const updateProfileSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(1, 'Display name is required.')
      .max(80, 'Display name is limited to 80 characters.')
      .optional(),
    bio: z.string().trim().max(500, 'Bio is limited to 500 characters.').optional().nullable(),
    location: z
      .string()
      .trim()
      .max(160, 'Location is limited to 160 characters.')
      .optional()
      .nullable(),
    websiteUrl: z
      .string()
      .trim()
      .max(500, 'Website URL is limited to 500 characters.')
      .optional()
      .nullable(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, 'At least one profile field must be provided.');

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
