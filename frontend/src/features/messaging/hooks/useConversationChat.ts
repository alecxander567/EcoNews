import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";

import { useAuthStore } from "../../../stores/auth.store";
import { createRealtimeSocket } from "../../../lib/realtime/socketClient";
import { messagingService } from "../services/messaging.service";
import type { ConnectionState } from "../types/messaging";
import { createClientMessageId } from "../utils/format";
import { messagingKeys } from "./useMessaging";

interface SocketAck {
  ok: boolean;
  code?: string;
  error?: string;
}

interface SendAck extends SocketAck {
  message?: { id: string };
}

function emitWithAck<T>(
  socket: Socket,
  event: string,
  payload: unknown,
  timeoutMs: number,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`Timed out waiting for ${event}.`)),
      timeoutMs,
    );

    socket.emit(event, payload, (response: T) => {
      clearTimeout(timer);
      resolve(response);
    });
  });
}

/**
 * The chat screen's orchestration layer. Socket events only invalidate
 * TanStack Query data; they are never treated as the source of truth. A send
 * that cannot use the socket falls back to REST with the same client message
 * id, so a retry remains idempotent.
 */
export function useConversationChat(conversationId: string) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const queryClient = useQueryClient();
  const socketRef = useRef<Socket | null>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [connection, setConnection] = useState<ConnectionState>("connecting");
  const [typingUserIds, setTypingUserIds] = useState<string[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const invalidateMessages = useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: messagingKeys.messages(conversationId),
    });
    void queryClient.invalidateQueries({
      queryKey: messagingKeys.detail(conversationId),
    });
    void queryClient.invalidateQueries({ queryKey: messagingKeys.list });
    void queryClient.invalidateQueries({ queryKey: messagingKeys.unread });
  }, [conversationId, queryClient]);

  useEffect(() => {
    if (!accessToken || !conversationId) {
      setConnection("disconnected");
      return;
    }

    const socket = createRealtimeSocket(accessToken);
    socketRef.current = socket;
    setConnection("connecting");

    const onConnect = () => {
      setConnection("connected");
      socket.emit("conversation:join", { conversationId }, () => undefined);
    };

    const onDisconnect = () => {
      setConnection("disconnected");
      setTypingUserIds([]);
    };

    const onMessage = () => {
      invalidateMessages();
    };

    const onTyping = (payload: {
      conversationId: string;
      userId: string;
      isTyping: boolean;
    }) => {
      if (payload.conversationId !== conversationId) {
        return;
      }

      setTypingUserIds((current) =>
        payload.isTyping
          ? [...new Set([...current, payload.userId])]
          : current.filter((userId) => userId !== payload.userId),
      );
    };

    const onRead = (payload: { conversationId: string }) => {
      if (payload.conversationId !== conversationId) {
        return;
      }

      void queryClient.invalidateQueries({
        queryKey: messagingKeys.detail(conversationId),
      });
      void queryClient.invalidateQueries({ queryKey: messagingKeys.list });
      void queryClient.invalidateQueries({ queryKey: messagingKeys.unread });
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onDisconnect);
    socket.on("message:created", onMessage);
    socket.on("typing:update", onTyping);
    socket.on("conversation:read", onRead);

    return () => {
      if (typingTimer.current) {
        clearTimeout(typingTimer.current);
        typingTimer.current = null;
      }
      if (socket.connected) {
        socket.emit("conversation:leave", { conversationId });
      }
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
      setTypingUserIds([]);
    };
  }, [accessToken, conversationId, invalidateMessages, queryClient]);

  const sendMessage = useCallback(
    async (content: string): Promise<boolean> => {
      const trimmed = content.trim();

      if (!trimmed) {
        return false;
      }

      const clientMessageId = createClientMessageId();
      const socket = socketRef.current;
      setIsSending(true);
      setSendError(null);

      try {
        if (socket?.connected) {
          try {
            const response = await emitWithAck<SendAck>(
              socket,
              "message:send",
              { conversationId, content: trimmed, clientMessageId },
              8000,
            );

            if (response.ok) {
              invalidateMessages();
              return true;
            }

            // A rejected event is a real failure, not a transport problem.
            setSendError(response.error ?? "The message could not be sent.");
            return false;
          } catch {
            // The socket dropped mid-send. Fall through to REST with the same
            // client id, so a persisted message is not duplicated.
          }
        }

        await messagingService.sendMessage(conversationId, {
          content: trimmed,
          clientMessageId,
        });
        invalidateMessages();
        return true;
      } catch {
        setSendError("Message not sent. Check your connection and try again.");
        return false;
      } finally {
        setIsSending(false);
      }
    },
    [conversationId, invalidateMessages],
  );

  const notifyTyping = useCallback(() => {
    const socket = socketRef.current;

    if (!socket?.connected) {
      return;
    }

    socket.emit("conversation:typing", { conversationId, isTyping: true });

    if (typingTimer.current) {
      clearTimeout(typingTimer.current);
    }

    typingTimer.current = setTimeout(() => {
      socket.emit("conversation:typing", {
        conversationId,
        isTyping: false,
      });
      typingTimer.current = null;
    }, 1500);
  }, [conversationId]);

  const markRead = useCallback(
    async (messageId?: string) => {
      const socket = socketRef.current;

      try {
        if (socket?.connected) {
          try {
            const response = await emitWithAck<SocketAck>(
              socket,
              "conversation:read",
              { conversationId, messageId },
              5000,
            );

            if (response.ok) {
              void queryClient.invalidateQueries({
                queryKey: messagingKeys.detail(conversationId),
              });
              void queryClient.invalidateQueries({
                queryKey: messagingKeys.list,
              });
              void queryClient.invalidateQueries({
                queryKey: messagingKeys.unread,
              });
              return;
            }
          } catch {
            // Fall back to the REST read endpoint below.
          }
        }

        await messagingService.markRead(conversationId, messageId);
        void queryClient.invalidateQueries({
          queryKey: messagingKeys.detail(conversationId),
        });
        void queryClient.invalidateQueries({ queryKey: messagingKeys.list });
        void queryClient.invalidateQueries({ queryKey: messagingKeys.unread });
      } catch {
        // A read receipt failing must never block reading the conversation.
      }
    },
    [conversationId, queryClient],
  );

  const retryConnection = useCallback(() => {
    const socket = socketRef.current;

    if (!socket) {
      return;
    }

    setConnection("connecting");
    socket.connect();
  }, []);

  return {
    connection,
    typingUserIds,
    isSending,
    sendError,
    sendMessage,
    notifyTyping,
    markRead,
    retryConnection,
  };
}
