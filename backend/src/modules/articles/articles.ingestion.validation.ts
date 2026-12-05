import { z } from 'zod';

export const urlPreviewSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1, 'A URL is required.')
    .max(2048, 'Article URLs are limited to 2048 characters.'),
});

export type UrlPreviewInput = z.infer<typeof urlPreviewSchema>;

export const ingestionRunSchema = z
  .object({
    sourceIds: z.array(z.string().uuid()).max(100).optional(),
  })
  .default({});

export type IngestionRunInput = z.infer<typeof ingestionRunSchema>;
