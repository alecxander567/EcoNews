import type { Prisma } from '@prisma/client';

import { prisma } from '../../infrastructure/database/prisma';
import type {
  ChatMessageDto,
  ConversationDto,
  ConversationHeaderRecord,
  ConversationMemberRecord,
  MessageAttachmentDto,
  MessageParticipantDto,
  PaginatedChatMessages,
  PaginatedConversations,
} from './messages.types';

interface ProfileSummarySource {
  id: string;
  profile: {
    username: string;
    displayName: string;
    avatarUrl: string | null;
  } | null;
}

const messageInclude = {
  sender: { include: { profile: true } },
  attachments: true,
} as const;

type MessageRecord = Prisma.MessageGetPayload<{ include: typeof messageInclude }>;

const conversationInclude = {
  community: { select: { id: true, name: true, slug: true } },
  members: {
    include: { user: { include: { profile: true } } },
    orderBy: { joinedAt: 'asc' },
  },
  messages: {
    take: 1,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    include: messageInclude,
  },
} satisfies Prisma.ConversationInclude;

type ConversationRecord = Prisma.ConversationGetPayload<{
  include: typeof conversationInclude;
}>;

interface CreateMessageRecord {
  conversationId: string;
  senderId: string;
  content: string;
  clientMessageId: string;
  attachments: {
    fileUrl: string;
    mediaType: string;
    fileSize?: number;
  }[];
}

function toParticipant(member: ConversationRecord['members'][number]): MessageParticipantDto {
  return {
    userId: member.user.id,
    username: member.user.profile?.username ?? '',
    displayName: member.user.profile?.displayName ?? '',
    avatarUrl: member.user.profile?.avatarUrl ?? null,
    lastReadAt: member.lastReadAt?.toISOString() ?? null,
  };
}

function toSender(user: ProfileSummarySource | null) {
  if (!user) {
    return null;
  }

  return {
    userId: user.id,
    username: user.profile?.username ?? '',
    displayName: user.profile?.displayName ?? '',
    avatarUrl: user.profile?.avatarUrl ?? null,
  };
}

function toAttachment(attachment: MessageRecord['attachments'][number]): MessageAttachmentDto {
  return {
    id: attachment.id,
    fileUrl: attachment.fileUrl,
    mediaType: attachment.mediaType,
    fileSize: attachment.fileSize?.toString() ?? null,
  };
}

function toMessageDto(record: MessageRecord): ChatMessageDto {
  return {
    id: record.id,
    conversationId: record.conversationId,
    senderId: record.senderId,
    sender: toSender(record.sender),
    content: record.content,
    messageType: record.messageType,
    clientMessageId: record.clientMessageId,
    createdAt: record.createdAt.toISOString(),
    editedAt: record.editedAt?.toISOString() ?? null,
    deletedAt: record.deletedAt?.toISOString() ?? null,
    attachments: record.attachments.map(toAttachment),
  };
}

function toConversationDto(
  record: ConversationRecord,
  viewerId: string,
  unreadCount: number,
): ConversationDto {
  const latest = record.messages[0] ?? null;

  return {
    id: record.id,
    type: record.conversationType,
    createdAt: record.createdAt.toISOString(),
    community: record.community,
    participants: record.members.map(toParticipant),
    lastMessage: latest
      ? {
          id: latest.id,
          senderId: latest.senderId,
          content: latest.content,
          messageType: latest.messageType,
          createdAt: latest.createdAt.toISOString(),
        }
      : null,
    unreadCount,
  };
}

function viewerLastReadAt(record: ConversationRecord, viewerId: string): Date {
  const member = record.members.find((entry) => entry.userId === viewerId);
  return member?.lastReadAt ?? new Date(0);
}

/**
 * Conversations a user can open: direct/group chats they are a member of, plus
 * community chats they can see through an active community membership.
 */
function visibleConversationWhere(userId: string): Prisma.ConversationWhereInput {
  return {
    OR: [
      { members: { some: { userId } } },
      {
        conversationType: 'COMMUNITY',
        community: { members: { some: { userId, status: 'ACTIVE' } } },
      },
    ],
  };
}

function pageMeta(total: number, page: number, limit: number) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export const messagesRepository = {
  findConversationHeader(conversationId: string): Promise<ConversationHeaderRecord | null> {
    return prisma.conversation.findUnique({
      where: { id: conversationId },
      select: {
        id: true,
        conversationType: true,
        communityId: true,
        directKey: true,
        createdBy: true,
      },
    });
  },

  findDirectConversationId(directKey: string): Promise<string | null> {
    return prisma.conversation
      .findUnique({ where: { directKey }, select: { id: true } })
      .then((record) => record?.id ?? null);
  },

  findCommunityConversationId(communityId: string): Promise<string | null> {
    return prisma.conversation
      .findUnique({ where: { communityId }, select: { id: true } })
      .then((record) => record?.id ?? null);
  },

  async createDirectConversation(
    creatorId: string,
    participantId: string,
    directKey: string,
  ): Promise<ConversationDto> {
    return prisma.$transaction(async (transaction) => {
      const conversation = await transaction.conversation.create({
        data: {
          conversationType: 'DIRECT',
          directKey,
          createdBy: creatorId,
        },
      });

      await transaction.conversationMember.createMany({
        data: [
          { conversationId: conversation.id, userId: creatorId },
          { conversationId: conversation.id, userId: participantId },
        ],
      });

      const record = await transaction.conversation.findUniqueOrThrow({
        where: { id: conversation.id },
        include: conversationInclude,
      });

      return toConversationDto(record, creatorId, 0);
    });
  },

  async createCommunityConversation(
    communityId: string,
    creatorId: string,
    memberIds: string[],
  ): Promise<ConversationDto> {
    return prisma.$transaction(async (transaction) => {
      const conversation = await transaction.conversation.create({
        data: {
          conversationType: 'COMMUNITY',
          communityId,
          createdBy: creatorId,
        },
      });

      await transaction.conversationMember.createMany({
        data: memberIds.map((userId) => ({ conversationId: conversation.id, userId })),
      });

      const record = await transaction.conversation.findUniqueOrThrow({
        where: { id: conversation.id },
        include: conversationInclude,
      });

      return toConversationDto(record, creatorId, 0);
    });
  },

  async findConversationDto(
    conversationId: string,
    viewerId: string,
  ): Promise<ConversationDto | null> {
    const record = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: conversationInclude,
    });

    if (!record) {
      return null;
    }

    const unreadCount = await messagesRepository.countUnread(
      conversationId,
      viewerId,
      viewerLastReadAt(record, viewerId),
    );

    return toConversationDto(record, viewerId, unreadCount);
  },

  async findConversationPage(
    userId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedConversations> {
    // A community conversation is visible to whoever is an active community
    // member at read time, even when their conversation_members row is stale.
    const where = visibleConversationWhere(userId);

    const [records, total] = await prisma.$transaction([
      prisma.conversation.findMany({
        where,
        include: conversationInclude,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.conversation.count({ where }),
    ]);

    const items = await Promise.all(
      records.map(async (record) =>
        toConversationDto(
          record,
          userId,
          await messagesRepository.countUnread(record.id, userId, viewerLastReadAt(record, userId)),
        ),
      ),
    );

    return { items, ...pageMeta(total, page, limit) };
  },

  countUnread(conversationId: string, userId: string, since: Date): Promise<number> {
    return prisma.message.count({
      where: {
        conversationId,
        deletedAt: null,
        createdAt: { gt: since },
        OR: [{ senderId: { not: userId } }, { senderId: null }],
      },
    });
  },

  /** Total unread messages across every conversation the viewer can open. */
  async countUnreadTotal(userId: string): Promise<number> {
    const conversations = await prisma.conversation.findMany({
      where: visibleConversationWhere(userId),
      select: {
        id: true,
        members: {
          where: { userId },
          select: { lastReadAt: true },
        },
      },
    });

    const counts = await Promise.all(
      conversations.map((conversation) =>
        messagesRepository.countUnread(
          conversation.id,
          userId,
          conversation.members[0]?.lastReadAt ?? new Date(0),
        ),
      ),
    );

    return counts.reduce((total, count) => total + count, 0);
  },

  findParticipantIds(conversationId: string): Promise<string[]> {
    return prisma.conversationMember
      .findMany({
        where: { conversationId },
        select: { userId: true },
        orderBy: { joinedAt: 'asc' },
      })
      .then((members) => members.map((member) => member.userId));
  },

  findMember(conversationId: string, userId: string): Promise<ConversationMemberRecord | null> {
    return prisma.conversationMember.findUnique({
      where: { conversationId_userId: { conversationId, userId } },
      select: { conversationId: true, userId: true, lastReadAt: true },
    });
  },

  async ensureMember(conversationId: string, userId: string): Promise<void> {
    await prisma.conversationMember.upsert({
      where: { conversationId_userId: { conversationId, userId } },
      create: { conversationId, userId },
      update: {},
    });
  },

  findActiveCommunityMemberIds(communityId: string): Promise<string[]> {
    return prisma.communityMember
      .findMany({
        where: { communityId, status: 'ACTIVE' },
        select: { userId: true },
        orderBy: { joinedAt: 'asc' },
      })
      .then((members) => members.map((member) => member.userId));
  },

  async findMessagesPage(
    conversationId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedChatMessages> {
    const where = { conversationId, deletedAt: null };

    const [items, total] = await prisma.$transaction([
      prisma.message.findMany({
        where,
        include: messageInclude,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.message.count({ where }),
    ]);

    return { items: items.map(toMessageDto), ...pageMeta(total, page, limit) };
  },

  findMessageByClientId(
    conversationId: string,
    senderId: string,
    clientMessageId: string,
  ): Promise<ChatMessageDto | null> {
    return prisma.message
      .findUnique({
        where: {
          conversationId_senderId_clientMessageId: {
            conversationId,
            senderId,
            clientMessageId,
          },
        },
        include: messageInclude,
      })
      .then((record) => (record ? toMessageDto(record) : null));
  },

  async createMessage(input: CreateMessageRecord): Promise<ChatMessageDto> {
    const record = await prisma.message.create({
      data: {
        conversationId: input.conversationId,
        senderId: input.senderId,
        content: input.content,
        clientMessageId: input.clientMessageId,
        messageType: 'TEXT',
        attachments: {
          create: input.attachments.map((attachment) => ({
            fileUrl: attachment.fileUrl,
            mediaType: attachment.mediaType,
            fileSize: attachment.fileSize !== undefined ? BigInt(attachment.fileSize) : null,
          })),
        },
      },
      include: messageInclude,
    });

    return toMessageDto(record);
  },

  /**
   * Advances the member's read cursor and writes one receipt per message from
   * another sender. The cursor never moves backwards, so out-of-order read
   * events stay harmless.
   */
  async markRead(
    conversationId: string,
    userId: string,
    messageId?: string,
  ): Promise<{ lastReadAt: Date; readMessageIds: string[] } | null> {
    return prisma.$transaction(async (transaction) => {
      const member = await transaction.conversationMember.findUnique({
        where: { conversationId_userId: { conversationId, userId } },
        select: { lastReadAt: true },
      });

      if (!member) {
        return null;
      }

      let cutoff = new Date();

      if (messageId) {
        const message = await transaction.message.findFirst({
          where: { id: messageId, conversationId },
          select: { createdAt: true },
        });

        if (!message) {
          return null;
        }

        cutoff = message.createdAt;
      }

      const effective =
        member.lastReadAt && member.lastReadAt > cutoff ? member.lastReadAt : cutoff;

      await transaction.conversationMember.update({
        where: { conversationId_userId: { conversationId, userId } },
        data: { lastReadAt: effective },
      });

      const unread = await transaction.message.findMany({
        where: {
          conversationId,
          deletedAt: null,
          createdAt: { lte: cutoff },
          OR: [{ senderId: { not: userId } }, { senderId: null }],
        },
        select: { id: true },
      });

      if (unread.length > 0) {
        await transaction.messageReadReceipt.createMany({
          data: unread.map((message) => ({
            messageId: message.id,
            userId,
            readAt: cutoff,
          })),
          skipDuplicates: true,
        });
      }

      return { lastReadAt: effective, readMessageIds: unread.map((message) => message.id) };
    });
  },

  findMessageInConversation(
    conversationId: string,
    messageId: string,
  ): Promise<{ id: string; createdAt: Date } | null> {
    return prisma.message.findFirst({
      where: { id: messageId, conversationId, deletedAt: null },
      select: { id: true, createdAt: true },
    });
  },
};
