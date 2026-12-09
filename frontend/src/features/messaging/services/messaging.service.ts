import { request } from "../../../lib/api/client";
import type {
  ChatMessage,
  Conversation,
  ConversationReadState,
  MessageParticipant,
  PaginatedConversations,
  PaginatedMessages,
  SendMessageInput,
  UnreadMessageCount,
} from "../types/messaging";

/** API calls for messaging. No UI, cache, or socket logic lives here. */
export const messagingService = {
  listConversations(
    query: { page?: number; limit?: number } = {},
  ): Promise<PaginatedConversations> {
    return request<PaginatedConversations>("/conversations", {
      query: { ...query },
    });
  },

  unreadCount(signal?: AbortSignal): Promise<UnreadMessageCount> {
    return request<UnreadMessageCount>("/conversations/unread-count", {
      signal,
    });
  },

  getConversation(conversationId: string): Promise<Conversation> {
    return request<Conversation>(
      `/conversations/${encodeURIComponent(conversationId)}`,
    );
  },

  listParticipants(
    conversationId: string,
  ): Promise<{ items: MessageParticipant[] }> {
    return request<{ items: MessageParticipant[] }>(
      `/conversations/${encodeURIComponent(conversationId)}/participants`,
    );
  },

  listMessages(
    conversationId: string,
    query: { page?: number; limit?: number } = {},
    signal?: AbortSignal,
  ): Promise<PaginatedMessages> {
    return request<PaginatedMessages>(
      `/conversations/${encodeURIComponent(conversationId)}/messages`,
      { query: { ...query }, signal },
    );
  },

  sendMessage(
    conversationId: string,
    input: SendMessageInput,
  ): Promise<ChatMessage> {
    return request<ChatMessage>(
      `/conversations/${encodeURIComponent(conversationId)}/messages`,
      { method: "POST", body: input },
    );
  },

  markRead(
    conversationId: string,
    messageId?: string,
  ): Promise<ConversationReadState> {
    return request<ConversationReadState>(
      `/conversations/${encodeURIComponent(conversationId)}/read`,
      { method: "POST", body: messageId ? { messageId } : {} },
    );
  },

  startDirectConversation(participantId: string): Promise<Conversation> {
    return request<Conversation>("/conversations/direct", {
      method: "POST",
      body: { participantId },
    });
  },

  openCommunityConversation(communityId: string): Promise<Conversation> {
    return request<Conversation>(
      `/conversations/communities/${encodeURIComponent(communityId)}`,
      { method: "POST" },
    );
  },
};
