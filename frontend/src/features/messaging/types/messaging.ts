import type { Paginated } from "../../news/types/article";

export type ConversationType = "DIRECT" | "COMMUNITY" | "GROUP";
export type MessageType = "TEXT" | "IMAGE" | "FILE" | "SYSTEM";

export interface MessageParticipant {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  lastReadAt: string | null;
}

export interface MessageAttachment {
  id: string;
  fileUrl: string;
  mediaType: string;
  fileSize: string | null;
}

export interface MessageSender {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string | null;
  sender: MessageSender | null;
  content: string | null;
  messageType: MessageType;
  clientMessageId: string | null;
  createdAt: string;
  editedAt: string | null;
  deletedAt: string | null;
  attachments: MessageAttachment[];
}

export interface MessageSummary {
  id: string;
  senderId: string | null;
  content: string | null;
  messageType: MessageType;
  createdAt: string;
}

export interface Conversation {
  id: string;
  type: ConversationType;
  createdAt: string;
  community: { id: string; name: string; slug: string } | null;
  participants: MessageParticipant[];
  lastMessage: MessageSummary | null;
  unreadCount: number;
}

export interface ConversationReadState {
  conversationId: string;
  userId: string;
  lastReadAt: string;
  readMessageIds: string[];
}

export interface UnreadMessageCount {
  count: number;
}

export interface SendMessageInput {
  content: string;
  clientMessageId: string;
  attachments?: {
    fileUrl: string;
    mediaType: string;
    fileSize?: number;
  }[];
}

export type ConnectionState = "connecting" | "connected" | "disconnected";

export interface PaginatedConversations extends Paginated<Conversation> {}
export interface PaginatedMessages extends Paginated<ChatMessage> {}
