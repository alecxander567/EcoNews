import type { ChatMessageDto, ConversationReadStateDto } from '../modules/messages/messages.types';

export interface SocketAckResponse {
  ok: boolean;
  code?: string;
  error?: string;
}

export interface SocketSendAckResponse extends SocketAckResponse {
  message?: ChatMessageDto;
}

export interface SocketReadAckResponse extends SocketAckResponse {
  readState?: ConversationReadStateDto;
}

export interface MessageAttachmentPayload {
  fileUrl: string;
  mediaType: string;
  fileSize?: number;
}

export interface ClientToServerEvents {
  'conversation:join': (
    payload: { conversationId: string },
    ack?: (response: SocketAckResponse) => void,
  ) => void;
  'conversation:leave': (
    payload: { conversationId: string },
    ack?: (response: SocketAckResponse) => void,
  ) => void;
  'message:send': (
    payload: {
      conversationId: string;
      content: string;
      clientMessageId: string;
      attachments?: MessageAttachmentPayload[];
    },
    ack?: (response: SocketSendAckResponse) => void,
  ) => void;
  'conversation:typing': (payload: { conversationId: string; isTyping: boolean }) => void;
  'conversation:read': (
    payload: { conversationId: string; messageId?: string },
    ack?: (response: SocketReadAckResponse) => void,
  ) => void;
}

export interface ServerToClientEvents {
  'message:created': (message: ChatMessageDto) => void;
  'typing:update': (payload: { conversationId: string; userId: string; isTyping: boolean }) => void;
  'presence:update': (payload: { conversationId: string; onlineUserIds: string[] }) => void;
  'conversation:read': (payload: {
    conversationId: string;
    userId: string;
    lastReadAt: string;
  }) => void;
}

export interface InterServerEvents {}

export interface MessagingSocketData {
  userId: string;
}

export type MessagingServer = import('socket.io').Server<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  MessagingSocketData
>;

export type MessagingSocket = import('socket.io').Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  MessagingSocketData
>;
