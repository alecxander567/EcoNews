import { z } from 'zod';

const uuid = (label: string) => z.string().uuid(`A valid ${label} id is required.`);

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(140)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase words separated by hyphens.');

const attachmentSchema = z.object({
  fileUrl: z.string().trim().url('A valid file URL is required.').max(2000),
  mediaType: z.string().trim().min(1).max(80),
  position: z.number().int().min(0).max(1000).optional(),
});

export const createCommunitySchema = z
  .object({
    name: z.string().trim().min(3).max(120),
    slug: slugSchema.optional(),
    description: z.string().trim().min(1).max(2000).optional(),
    iconUrl: z.string().trim().url('A valid icon URL is required.').max(500).optional(),
    coverUrl: z.string().trim().url('A valid cover URL is required.').max(500).optional(),
    requiresPostApproval: z.boolean().default(false),
  })
  .strict();

export const communityQuerySchema = z.object({
  search: z.string().trim().min(1).max(100).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(50).default(20),
});

export const communityIdParamsSchema = z.object({
  communityId: uuid('community'),
});

export const communityMemberParamsSchema = communityIdParamsSchema.extend({
  userId: uuid('member'),
});

export const communityPostParamsSchema = communityIdParamsSchema.extend({
  postId: uuid('post'),
});

export const communityCommentParamsSchema = communityPostParamsSchema.extend({
  commentId: uuid('comment'),
});

export const communityInvitationParamsSchema = z.object({
  invitationId: uuid('invitation'),
});

export const inviteToCommunitySchema = z
  .object({
    inviteeId: uuid('invitee'),
  })
  .strict();

export const createCommunityPostSchema = z
  .object({
    title: z.string().trim().min(1).max(240).optional(),
    sourceUrl: z
      .string()
      .trim()
      .max(2048)
      .url('Enter a valid source link.')
      .refine((value) => /^https?:\/\//i.test(value), 'Only HTTP or HTTPS links are accepted.')
      .optional(),
    // Stored for display only; the server never fetches this URL.
    imageUrl: z
      .string()
      .trim()
      .max(2048)
      .url('Image URL must be a valid URL.')
      .refine((value) => /^https?:\/\//i.test(value), 'Only HTTP or HTTPS links are accepted.')
      .optional(),
    content: z.string().trim().min(1).max(10_000),
    attachments: z.array(attachmentSchema).max(10).default([]),
  })
  .strict();

export const updateCommunityPostSchema = z
  .object({
    title: z.string().trim().min(1).max(240).optional(),
    content: z.string().trim().min(1).max(10_000).optional(),
  })
  .strict()
  .refine((value) => value.title !== undefined || value.content !== undefined, {
    message: 'Provide a title or content to update.',
  });

export const communityPostVoteSchema = z
  .object({
    vote: z.enum(['UPVOTE', 'DOWNVOTE']),
  })
  .strict();

export const createCommunityCommentSchema = z
  .object({
    content: z.string().trim().min(1).max(2000),
    parentCommentId: z.string().uuid('A valid comment id is required.').optional(),
  })
  .strict();

export const updateCommunityCommentSchema = z
  .object({
    content: z.string().trim().min(1).max(2000),
  })
  .strict();

export const updateMemberRoleSchema = z
  .object({
    role: z.enum(['ADMIN', 'MODERATOR', 'MEMBER']),
  })
  .strict();

export const updateMemberStatusSchema = z
  .object({
    status: z.enum(['ACTIVE', 'BANNED']),
  })
  .strict();

export const rejectCommunityPostSchema = z
  .object({
    reason: z.string().trim().min(1).max(500).optional(),
  })
  .strict();

export type CreateCommunityInput = z.infer<typeof createCommunitySchema>;
export type CommunityQueryInput = z.infer<typeof communityQuerySchema>;
export type CommunityIdParamsInput = z.infer<typeof communityIdParamsSchema>;
export type CommunityMemberParamsInput = z.infer<typeof communityMemberParamsSchema>;
export type CommunityPostParamsInput = z.infer<typeof communityPostParamsSchema>;
export type CommunityCommentParamsInput = z.infer<typeof communityCommentParamsSchema>;
export type CommunityInvitationParamsInput = z.infer<typeof communityInvitationParamsSchema>;
export type InviteToCommunityInput = z.infer<typeof inviteToCommunitySchema>;
export type CreateCommunityPostInput = z.infer<typeof createCommunityPostSchema>;
export type UpdateCommunityPostInput = z.infer<typeof updateCommunityPostSchema>;
export type CommunityPostVoteInput = z.infer<typeof communityPostVoteSchema>;
export type CreateCommunityCommentInput = z.infer<typeof createCommunityCommentSchema>;
export type UpdateCommunityCommentInput = z.infer<typeof updateCommunityCommentSchema>;
export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>;
export type UpdateMemberStatusInput = z.infer<typeof updateMemberStatusSchema>;
export type RejectCommunityPostInput = z.infer<typeof rejectCommunityPostSchema>;
