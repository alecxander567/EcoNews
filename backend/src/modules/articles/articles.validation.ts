import { z } from 'zod';

export const articleQuerySchema = z.object({
  category: z.string().trim().min(1).optional(),
  search: z.string().trim().min(1).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export const createArticleSchema = z.object({
  title: z.string().trim().min(3).max(180),
  summary: z.string().trim().min(10).max(400),
  content: z.string().trim().min(20),
  category: z.string().trim().min(2).max(60),
  author: z.string().trim().min(2).max(80),
  imageUrl: z.string().trim().optional(),
  readMinutes: z.coerce.number().int().positive().max(240).default(5),
});

export type ArticleQueryInput = z.infer<typeof articleQuerySchema>;
export type CreateArticleInput = z.infer<typeof createArticleSchema>;
