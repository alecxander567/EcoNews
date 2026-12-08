# Socket.IO event contracts

The Socket.IO gateway carries realtime messaging delivery. It is a delivery
mechanism, not the source of truth: every message is persisted before it is
broadcast, and REST remains available for the same operations.

Contracts are defined in `backend/src/sockets/messaging.events.ts`.

## Connection

```ts
const socket = io(API_ORIGIN, {
  auth: { token: accessToken }, // same access token as REST
  transports: ["websocket"],
});
```

- Authentication runs in a handshake middleware. A missing, invalid, or expired
  token rejects the connection with `Error('UNAUTHORIZED')`.
- Each connection is bound to one authenticated `userId` (`socket.data.userId`).
- Conversations are joined explicitly; authorization is re-checked against the
  database on every join and send.

## Client → server

All handlers accept an optional acknowledgement callback. Ack shape:

```ts
interface SocketAckResponse {
  ok: boolean;
  code?: string; // stable error code, same vocabulary as REST (e.g. FORBIDDEN)
  error?: string; // human-readable message
}
```

Send and read acks extend it with the persisted result.

| Event                 | Payload                                                      | Ack                  |
| --------------------- | ------------------------------------------------------------ | -------------------- |
| `conversation:join`   | `{ conversationId }`                                         | `SocketAckResponse`  |
| `conversation:leave`  | `{ conversationId }`                                         | `SocketAckResponse`  |
| `message:send`        | `{ conversationId, content, clientMessageId, attachments? }` | `{ ok, message? }`   |
| `conversation:typing` | `{ conversationId, isTyping }`                               | none                 |
| `conversation:read`   | `{ conversationId, messageId? }`                             | `{ ok, readState? }` |

Notes:

- `content` is 1–4000 characters. `clientMessageId` is required and makes retries
  idempotent.
- `attachments` are `{ fileUrl, mediaType, fileSize? }` descriptors; media
  storage is external.
- Joining is required before typing events are accepted. Sending to a
  conversation implicitly authorizes and joins it first.
- Failures use `VALIDATION_ERROR`, the REST authorization codes
  (`UNAUTHENTICATED`, `FORBIDDEN`, …), or `INTERNAL_ERROR`.

## Server → client

| Event               | Payload                                  | Meaning                                        |
| ------------------- | ---------------------------------------- | ---------------------------------------------- |
| `message:created`   | `ChatMessageDto`                         | A persisted message was broadcast to the room. |
| `typing:update`     | `{ conversationId, userId, isTyping }`   | Ephemeral typing state; not persisted.         |
| `presence:update`   | `{ conversationId, onlineUserIds }`      | Who currently has a socket in the room.        |
| `conversation:read` | `{ conversationId, userId, lastReadAt }` | A participant advanced their read cursor.      |

`ChatMessageDto` matches the REST message DTO (id, conversation, sender,
content, attachments, timestamps, client message id).

## Rooms and presence

- `conversation:<id>` holds sockets that joined a conversation.
- `user:<userId>` holds all sockets for one user (for direct delivery).
- Presence is process-local and disposable. With multiple instances, a
  Socket.IO adapter (for example Redis) is required to share rooms and presence.

## Semantics and ordering guarantees

1. The server validates the payload, authorizes the conversation, persists the
   message, then emits `message:created` and acks the sender.
2. A sender may receive `message:created` before its ack; clients should
   de-duplicate by message id/client message id.
3. Read receipts are monotonic: the stored read cursor never moves backwards.
4. Typing and presence are best effort and may be dropped; they are never
   treated as durable state.
5. Disconnecting removes the socket from presence but never deletes messages or
   read state.
