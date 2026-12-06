import { z } from 'zod';

import { categorySlugSchema } from './articles.validation';

export const articleIdParamsSchema = z.object({
  id: z.string().uuid('A valid article id is required.'),
});

export const commentParamsSchema = z.object({
  id: z.string().uuid('A valid article id is required.'),
  commentId: z.string().uuid('A valid comment id is required.'),
});

export const voteSchema = z.object({
  vote: z.enum(['UPVOTE', 'DOWNVOTE']),
});

const commentContent = z
  .string()
  .trim()
  .min(1, 'Write a comment before posting.')
  .max(2000, 'Comments are limited to 2000 characters.');

export const createCommentSchema = z.object({
  content: commentContent,
  parentCommentId: z.string().uuid('A valid parent comment id is required.').optional(),
});

export const updateCommentSchema = z.object({
  content: commentContent,
});

export const createSubmissionSchema = z.object({
  sourceUrl: z
    .string()
    .trim()
    .min(1, 'An article URL is required.')
    .max(2048, 'Article URLs are limited to 2048 characters.'),
  proposedTitle: z.string().trim().min(1).max(500).optional(),
  summary: z.string().trim().min(1).max(2000).optional(),
  // Stored for display only; the server never fetches this URL.
  imageUrl: z
    .string()
    .trim()
    .max(2048)
    .url('Image URL must be a valid URL.')
    .refine((value) => /^https?:\/\//i.test(value), 'Only HTTP or HTTPS links are accepted.')
    .optional(),
  categorySlug: categorySlugSchema.optional(),
});

export type ArticleIdParamsInput = z.infer<typeof articleIdParamsSchema>;
export type CommentParamsInput = z.infer<typeof commentParamsSchema>;
export type VoteInput = z.infer<typeof voteSchema>;
export type CreateCommentInput = z.infer<typeof createCommentSchema>;
export type UpdateCommentInput = z.infer<typeof updateCommentSchema>;
export type CreateSubmissionInput = z.infer<typeof createSubmissionSchema>;
