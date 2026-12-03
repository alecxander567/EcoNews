import { z } from 'zod';

export const sendFriendRequestSchema = z
  .object({
    receiverId: z.string().uuid('A valid user id is required.'),
  })
  .strict();

export const friendRequestIdParamsSchema = z.object({
  requestId: z.string().uuid('A valid friend request id is required.'),
});

export const userIdParamsSchema = z.object({
  userId: z.string().uuid('A valid user id is required.'),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export type SendFriendRequestInput = z.infer<typeof sendFriendRequestSchema>;
export type FriendRequestIdParamsInput = z.infer<typeof friendRequestIdParamsSchema>;
export type UserIdParamsInput = z.infer<typeof userIdParamsSchema>;
export type PaginationQueryInput = z.infer<typeof paginationQuerySchema>;
