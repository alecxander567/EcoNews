import { z } from 'zod';

const uuid = (label: string) => z.string().uuid(`A valid ${label} id is required.`);

const clientMessageIdSchema = z
  .string()
  .trim()
  .min(8, 'A client message id must be at least 8 characters.')
  .max(80);

const attachmentSchema = z.object({
  fileUrl: z.string().trim().url('A valid file URL is required.').max(2000),
  mediaType: z.string().trim().min(1).max(80),
  fileSize: z.number().int().nonnegative().max(50_000_000).optional(),
});

export const createDirectConversationSchema = z
  .object({
    participantId: uuid('participant'),
  })
  .strict();

export const conversationIdParamsSchema = z.object({
  conversationId: uuid('conversation'),
});

export const conversationCommunityParamsSchema = z.object({
  communityId: uuid('community'),
});

export const conversationQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(50).default(20),
});

export const messageQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(30),
});

export const sendMessageSchema = z
  .object({
    content: z.string().trim().min(1).max(4000),
    clientMessageId: clientMessageIdSchema,
    attachments: z.array(attachmentSchema).max(5).default([]),
  })
  .strict();

export const markConversationReadSchema = z
  .object({
    messageId: uuid('message').optional(),
  })
  .strict();

export const socketSendMessageSchema = z
  .object({
    conversationId: uuid('conversation'),
    content: z.string().trim().min(1).max(4000),
    clientMessageId: clientMessageIdSchema,
    attachments: z.array(attachmentSchema).max(5).default([]),
  })
  .strict();

export const socketJoinConversationSchema = z
  .object({
    conversationId: uuid('conversation'),
  })
  .strict();

export const socketTypingSchema = z
  .object({
    conversationId: uuid('conversation'),
    isTyping: z.boolean(),
  })
  .strict();

export const socketReadSchema = z
  .object({
    conversationId: uuid('conversation'),
    messageId: uuid('message').optional(),
  })
  .strict();

export type CreateDirectConversationInput = z.infer<typeof createDirectConversationSchema>;
export type ConversationIdParamsInput = z.infer<typeof conversationIdParamsSchema>;
export type ConversationCommunityParamsInput = z.infer<typeof conversationCommunityParamsSchema>;
export type ConversationQueryInput = z.infer<typeof conversationQuerySchema>;
export type MessageQueryInput = z.infer<typeof messageQuerySchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
export type SocketSendMessageInput = z.infer<typeof socketSendMessageSchema>;
export type MarkConversationReadInput = z.infer<typeof markConversationReadSchema>;
