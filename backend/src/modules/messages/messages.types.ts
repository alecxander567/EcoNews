import type { ConversationType, MessageType } from '@prisma/client';

export interface MessageParticipantDto {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  lastReadAt: string | null;
}

export interface MessageAttachmentDto {
  id: string;
  fileUrl: string;
  mediaType: string;
  fileSize: string | null;
}

export interface MessageSenderDto {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface ChatMessageDto {
  id: string;
  conversationId: string;
  senderId: string | null;
  sender: MessageSenderDto | null;
  content: string | null;
  messageType: MessageType;
  clientMessageId: string | null;
  createdAt: string;
  editedAt: string | null;
  deletedAt: string | null;
  attachments: MessageAttachmentDto[];
}

export interface MessageSummaryDto {
  id: string;
  senderId: string | null;
  content: string | null;
  messageType: MessageType;
  createdAt: string;
}

export interface ConversationCommunityDto {
  id: string;
  name: string;
  slug: string;
}

export interface ConversationDto {
  id: string;
  type: ConversationType;
  createdAt: string;
  community: ConversationCommunityDto | null;
  participants: MessageParticipantDto[];
  lastMessage: MessageSummaryDto | null;
  unreadCount: number;
}

export interface ConversationHeaderRecord {
  id: string;
  conversationType: ConversationType;
  communityId: string | null;
  directKey: string | null;
  createdBy: string | null;
}

export interface ConversationMemberRecord {
  conversationId: string;
  userId: string;
  lastReadAt: Date | null;
}

export interface ConversationReadStateDto {
  conversationId: string;
  userId: string;
  lastReadAt: string;
  readMessageIds: string[];
}

export interface UnreadMessageCountDto {
  count: number;
}

export interface PaginatedConversations {
  items: ConversationDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedChatMessages {
  items: ChatMessageDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface MessageParticipantListDto {
  items: MessageParticipantDto[];
}
