import { Prisma } from '@prisma/client';

import { HttpError } from '../../shared/errors/http-error';
import { communitiesRepository } from '../communities/communities.repository';
import { friendsRepository } from '../friends/friends.repository';
import { notificationsService } from '../notifications/notifications.service';
import { usersRepository } from '../users/users.repository';
import { messagesRepository } from './messages.repository';
import type {
  ChatMessageDto,
  ConversationDto,
  ConversationHeaderRecord,
  ConversationReadStateDto,
  MessageParticipantDto,
  PaginatedChatMessages,
  PaginatedConversations,
  UnreadMessageCountDto,
} from './messages.types';
import type {
  ConversationQueryInput,
  CreateDirectConversationInput,
  MarkConversationReadInput,
  MessageQueryInput,
  SendMessageInput,
} from './messages.validation';

function notFound(message: string, code: string): HttpError {
  return new HttpError(404, message, code);
}

function forbidden(message: string, code: string): HttpError {
  return new HttpError(403, message, code);
}

function badRequest(message: string, code: string): HttpError {
  return new HttpError(400, message, code);
}

/** Stable direct-conversation key from the sorted participant pair. */
function directKeyFor(userIdA: string, userIdB: string): string {
  return userIdA < userIdB ? `${userIdA}:${userIdB}` : `${userIdB}:${userIdA}`;
}

async function ensureParticipantExists(participantId: string): Promise<void> {
  const participant = await usersRepository.findIdentityById(participantId);

  if (!participant || participant.accountStatus !== 'ACTIVE') {
    throw notFound('User not found.', 'USER_NOT_FOUND');
  }
}

async function requireAccess(
  conversationId: string,
  userId: string,
): Promise<ConversationHeaderRecord> {
  const conversation = await messagesRepository.findConversationHeader(conversationId);

  if (!conversation) {
    throw notFound('Conversation not found.', 'CONVERSATION_NOT_FOUND');
  }

  if (conversation.conversationType === 'COMMUNITY') {
    if (!conversation.communityId) {
      throw notFound('Conversation not found.', 'CONVERSATION_NOT_FOUND');
    }

    const membership = await communitiesRepository.findMembership(conversation.communityId, userId);

    if (!membership) {
      throw forbidden('You must join this community first.', 'COMMUNITY_NOT_MEMBER');
    }

    if (membership.status === 'BANNED') {
      throw forbidden('You are banned from this community.', 'MEMBERSHIP_BANNED');
    }

    if (membership.status !== 'ACTIVE') {
      throw forbidden('You must join this community first.', 'COMMUNITY_NOT_MEMBER');
    }

    return conversation;
  }

  const member = await messagesRepository.findMember(conversationId, userId);

  if (!member) {
    throw forbidden('You are not a participant in this conversation.', 'CONVERSATION_FORBIDDEN');
  }

  return conversation;
}

/** Community conversations keep their member rows in step with membership writes. */
async function syncMembership(
  conversation: ConversationHeaderRecord,
  userId: string,
): Promise<void> {
  if (conversation.conversationType === 'COMMUNITY') {
    await messagesRepository.ensureMember(conversation.id, userId);
  }
}

async function loadConversation(conversationId: string, userId: string): Promise<ConversationDto> {
  const conversation = await messagesRepository.findConversationDto(conversationId, userId);

  if (!conversation) {
    throw notFound('Conversation not found.', 'CONVERSATION_NOT_FOUND');
  }

  return conversation;
}

async function notifyMessageRecipients(
  conversationId: string,
  senderId: string,
  messageId: string,
): Promise<void> {
  const participantIds = await messagesRepository.findParticipantIds(conversationId);

  await Promise.all(
    participantIds
      .filter((participantId) => participantId !== senderId)
      .map((participantId) =>
        notificationsService.notify({
          userId: participantId,
          type: 'NEW_MESSAGE',
          actorId: senderId,
          referenceType: 'CONVERSATION',
          referenceId: conversationId,
          dedupeKey: `message:${messageId}:${participantId}`,
        }),
      ),
  );
}

export const messagesService = {
  async startDirectConversation(
    userId: string,
    input: CreateDirectConversationInput,
  ): Promise<ConversationDto> {
    const { participantId } = input;

    if (userId === participantId) {
      throw badRequest('You cannot start a conversation with yourself.', 'SELF_CONVERSATION');
    }

    await ensureParticipantExists(participantId);

    if (await friendsRepository.findBlockBetween(userId, participantId)) {
      throw forbidden('You cannot message this user.', 'CONVERSATION_BLOCKED');
    }

    if (!(await friendsRepository.areFriends(userId, participantId))) {
      throw forbidden('You can only start a direct conversation with a friend.', 'NOT_FRIENDS');
    }

    const directKey = directKeyFor(userId, participantId);
    const existingId = await messagesRepository.findDirectConversationId(directKey);

    if (existingId) {
      return loadConversation(existingId, userId);
    }

    try {
      return await messagesRepository.createDirectConversation(userId, participantId, directKey);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const racedId = await messagesRepository.findDirectConversationId(directKey);

        if (racedId) {
          return loadConversation(racedId, userId);
        }
      }
      throw error;
    }
  },

  async openCommunityConversation(communityId: string, userId: string): Promise<ConversationDto> {
    const community = await communitiesRepository.findById(communityId, userId);

    if (!community) {
      throw notFound('Community not found.', 'COMMUNITY_NOT_FOUND');
    }

    if (community.viewer.status === 'BANNED') {
      throw forbidden('You are banned from this community.', 'MEMBERSHIP_BANNED');
    }

    if (community.viewer.status !== 'ACTIVE') {
      throw forbidden('You must join this community first.', 'COMMUNITY_NOT_MEMBER');
    }

    const existingId = await messagesRepository.findCommunityConversationId(communityId);

    if (existingId) {
      await messagesRepository.ensureMember(existingId, userId);
      return loadConversation(existingId, userId);
    }

    const memberIds = await messagesRepository.findActiveCommunityMemberIds(communityId);

    if (!memberIds.includes(userId)) {
      memberIds.push(userId);
    }

    try {
      return await messagesRepository.createCommunityConversation(communityId, userId, memberIds);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const racedId = await messagesRepository.findCommunityConversationId(communityId);

        if (racedId) {
          await messagesRepository.ensureMember(racedId, userId);
          return loadConversation(racedId, userId);
        }
      }
      throw error;
    }
  },

  listConversations(
    userId: string,
    query: ConversationQueryInput,
  ): Promise<PaginatedConversations> {
    return messagesRepository.findConversationPage(userId, query.page, query.limit);
  },

  async getUnreadCount(userId: string): Promise<UnreadMessageCountDto> {
    return { count: await messagesRepository.countUnreadTotal(userId) };
  },

  async getConversation(conversationId: string, userId: string): Promise<ConversationDto> {
    const conversation = await requireAccess(conversationId, userId);
    await syncMembership(conversation, userId);

    return loadConversation(conversationId, userId);
  },

  async listParticipants(conversationId: string, userId: string): Promise<MessageParticipantDto[]> {
    return (await this.getConversation(conversationId, userId)).participants;
  },

  async listMessages(
    conversationId: string,
    userId: string,
    query: MessageQueryInput,
  ): Promise<PaginatedChatMessages> {
    await requireAccess(conversationId, userId);

    return messagesRepository.findMessagesPage(conversationId, query.page, query.limit);
  },

  async sendMessage(
    conversationId: string,
    userId: string,
    input: SendMessageInput,
  ): Promise<ChatMessageDto> {
    const conversation = await requireAccess(conversationId, userId);
    await syncMembership(conversation, userId);

    const existing = await messagesRepository.findMessageByClientId(
      conversationId,
      userId,
      input.clientMessageId,
    );

    // A retried send (network retry, socket reconnect, or duplicated event)
    // returns the original message instead of creating a second row.
    if (existing) {
      return existing;
    }

    try {
      const message = await messagesRepository.createMessage({
        conversationId,
        senderId: userId,
        content: input.content,
        clientMessageId: input.clientMessageId,
        attachments: input.attachments,
      });

      await notifyMessageRecipients(conversationId, userId, message.id);

      return message;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const raced = await messagesRepository.findMessageByClientId(
          conversationId,
          userId,
          input.clientMessageId,
        );

        if (raced) {
          return raced;
        }
      }
      throw error;
    }
  },

  async markRead(
    conversationId: string,
    userId: string,
    input: MarkConversationReadInput,
  ): Promise<ConversationReadStateDto> {
    const conversation = await requireAccess(conversationId, userId);
    await syncMembership(conversation, userId);

    if (input.messageId) {
      const message = await messagesRepository.findMessageInConversation(
        conversationId,
        input.messageId,
      );

      if (!message) {
        throw notFound('Message not found in this conversation.', 'MESSAGE_NOT_FOUND');
      }
    }

    const result = await messagesRepository.markRead(conversationId, userId, input.messageId);

    if (!result) {
      throw notFound('Conversation not found.', 'CONVERSATION_NOT_FOUND');
    }

    return {
      conversationId,
      userId,
      lastReadAt: result.lastReadAt.toISOString(),
      readMessageIds: result.readMessageIds,
    };
  },

  /** Used by the socket gateway after its own authentication step. */
  assertConversationAccess(conversationId: string, userId: string): Promise<ConversationDto> {
    return messagesService.getConversation(conversationId, userId);
  },
};
