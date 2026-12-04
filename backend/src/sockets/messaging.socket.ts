import { HttpError } from '../shared/errors/http-error';
import { messagesService } from '../modules/messages/messages.service';
import {
  socketJoinConversationSchema,
  socketReadSchema,
  socketSendMessageSchema,
  socketTypingSchema,
} from '../modules/messages/messages.validation';
import type { MessagingServer, MessagingSocket, SocketAckResponse } from './messaging.events';

const CONVERSATION_ROOM_PREFIX = 'conversation:';

/**
 * Presence is process-local and disposable: it describes which sockets are
 * currently in a conversation room, never the durable conversation state.
 */
const presence = new Map<string, Map<string, Set<string>>>();

function roomFor(conversationId: string): string {
  return `${CONVERSATION_ROOM_PREFIX}${conversationId}`;
}

function addPresence(conversationId: string, userId: string, socketId: string): void {
  const members = presence.get(conversationId) ?? new Map<string, Set<string>>();
  const sockets = members.get(userId) ?? new Set<string>();

  sockets.add(socketId);
  members.set(userId, sockets);
  presence.set(conversationId, members);
}

function removePresence(conversationId: string, userId: string, socketId: string): void {
  const members = presence.get(conversationId);

  if (!members) {
    return;
  }

  const sockets = members.get(userId);

  sockets?.delete(socketId);

  if (sockets && sockets.size === 0) {
    members.delete(userId);
  }

  if (members.size === 0) {
    presence.delete(conversationId);
  }
}

function onlineUserIds(conversationId: string): string[] {
  return [...(presence.get(conversationId)?.keys() ?? [])];
}

function acknowledge<T extends SocketAckResponse>(
  ack: ((response: T) => void) | undefined,
  response: T,
): void {
  if (typeof ack === 'function') {
    ack(response);
  }
}

function failure(error: unknown): SocketAckResponse {
  if (error instanceof HttpError) {
    return { ok: false, code: error.code, error: error.message };
  }

  return { ok: false, code: 'INTERNAL_ERROR', error: 'Unexpected server error.' };
}

function broadcastPresence(io: MessagingServer, conversationId: string): void {
  io.to(roomFor(conversationId)).emit('presence:update', {
    conversationId,
    onlineUserIds: onlineUserIds(conversationId),
  });
}

export function registerMessagingHandlers(io: MessagingServer, socket: MessagingSocket): void {
  const userId = socket.data.userId;
  const joinedConversations = new Set<string>();

  void socket.join(`user:${userId}`);

  socket.on('conversation:join', async (payload, ack) => {
    const parsed = socketJoinConversationSchema.safeParse(payload);

    if (!parsed.success) {
      acknowledge(ack, { ok: false, code: 'VALIDATION_ERROR', error: 'Invalid conversation.' });
      return;
    }

    const { conversationId } = parsed.data;

    try {
      // Authorization always comes from the database, never from the client.
      await messagesService.assertConversationAccess(conversationId, userId);

      await socket.join(roomFor(conversationId));
      joinedConversations.add(conversationId);
      addPresence(conversationId, userId, socket.id);
      broadcastPresence(io, conversationId);
      acknowledge(ack, { ok: true });
    } catch (error) {
      acknowledge(ack, failure(error));
    }
  });

  socket.on('conversation:leave', async (payload, ack) => {
    const parsed = socketJoinConversationSchema.safeParse(payload);

    if (!parsed.success) {
      acknowledge(ack, { ok: false, code: 'VALIDATION_ERROR', error: 'Invalid conversation.' });
      return;
    }

    const { conversationId } = parsed.data;

    await socket.leave(roomFor(conversationId));
    joinedConversations.delete(conversationId);
    removePresence(conversationId, userId, socket.id);
    broadcastPresence(io, conversationId);
    acknowledge(ack, { ok: true });
  });

  socket.on('message:send', async (payload, ack) => {
    const parsed = socketSendMessageSchema.safeParse(payload);

    if (!parsed.success) {
      acknowledge(ack, {
        ok: false,
        code: 'VALIDATION_ERROR',
        error: 'Enter a message of up to 4000 characters.',
      });
      return;
    }

    const { conversationId, content, clientMessageId, attachments } = parsed.data;

    try {
      // Authorize before joining the room. A rejected send must not leave the
      // socket subscribed to future broadcasts.
      await messagesService.assertConversationAccess(conversationId, userId);

      if (!joinedConversations.has(conversationId)) {
        await socket.join(roomFor(conversationId));
        joinedConversations.add(conversationId);
        addPresence(conversationId, userId, socket.id);
        broadcastPresence(io, conversationId);
      }

      // Persistence happens first. A broadcast therefore never announces a
      // message that the database rejected, and a retry is idempotent.
      const message = await messagesService.sendMessage(conversationId, userId, {
        content,
        clientMessageId,
        attachments,
      });

      io.to(roomFor(conversationId)).emit('message:created', message);
      acknowledge(ack, { ok: true, message });
    } catch (error) {
      acknowledge(ack, { ...failure(error) });
    }
  });

  socket.on('conversation:typing', (payload) => {
    const parsed = socketTypingSchema.safeParse(payload);

    if (!parsed.success) {
      return;
    }

    const { conversationId, isTyping } = parsed.data;

    // Typing is not persisted and is only accepted for a conversation this
    // socket was already authorized to join.
    if (!joinedConversations.has(conversationId)) {
      return;
    }

    socket.to(roomFor(conversationId)).emit('typing:update', {
      conversationId,
      userId,
      isTyping,
    });
  });

  socket.on('conversation:read', async (payload, ack) => {
    const parsed = socketReadSchema.safeParse(payload);

    if (!parsed.success) {
      acknowledge(ack, { ok: false, code: 'VALIDATION_ERROR', error: 'Invalid read event.' });
      return;
    }

    const { conversationId, messageId } = parsed.data;

    try {
      const readState = await messagesService.markRead(conversationId, userId, { messageId });

      io.to(roomFor(conversationId)).emit('conversation:read', {
        conversationId,
        userId,
        lastReadAt: readState.lastReadAt,
      });
      acknowledge(ack, { ok: true, readState });
    } catch (error) {
      acknowledge(ack, failure(error));
    }
  });

  socket.on('disconnect', () => {
    for (const conversationId of joinedConversations) {
      removePresence(conversationId, userId, socket.id);
      broadcastPresence(io, conversationId);
    }

    joinedConversations.clear();
  });
}
