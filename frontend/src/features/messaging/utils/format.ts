import type { Conversation, MessageParticipant } from "../types/messaging";

export function otherParticipants(
  conversation: Conversation,
  viewerId: string,
): MessageParticipant[] {
  return conversation.participants.filter(
    (participant) => participant.userId !== viewerId,
  );
}

export function conversationTitle(
  conversation: Conversation,
  viewerId: string,
): string {
  if (conversation.type === "COMMUNITY" && conversation.community) {
    return conversation.community.name;
  }

  const others = otherParticipants(conversation, viewerId);
  const first = others[0];

  if (!first) {
    return "Conversation";
  }

  return first.displayName || first.username || "EcoNews member";
}

export function conversationSubtitle(conversation: Conversation): string {
  if (conversation.type === "COMMUNITY") {
    return "Community chat";
  }

  return "Direct message";
}

export function messagePreview(conversation: Conversation): string {
  const last = conversation.lastMessage;

  if (!last) {
    return "No messages yet";
  }

  return last.content?.trim() || "Attachment";
}

export function formatTime(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatConversationTime(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();

  if (sameDay) {
    return formatTime(value);
  }

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

/** Unique, retry-stable identifier so a duplicated send never duplicates a message. */
export function createClientMessageId(): string {
  return [
    Date.now().toString(36),
    Math.random().toString(36).slice(2, 12),
    Math.random().toString(36).slice(2, 8),
  ].join("-");
}

export function participantNames(participants: MessageParticipant[]): string {
  const names = participants
    .map((participant) => participant.displayName || participant.username)
    .filter(Boolean);

  if (names.length <= 1) {
    return names[0] ?? "Someone";
  }

  return `${names.slice(0, 2).join(", ")}${names.length > 2 ? "…" : ""}`;
}
