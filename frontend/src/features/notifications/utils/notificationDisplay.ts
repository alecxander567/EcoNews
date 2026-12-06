import type { Href } from "expo-router";

import type { NotificationType } from "../types/notifications";

interface NotificationCopySource {
  type: NotificationType;
  actor: { displayName: string; username: string } | null;
}

interface NotificationTargetSource {
  type?: string;
  referenceType?: string | null;
  referenceId?: string | null;
}

export type NotificationTarget = Href;

const titles: Record<NotificationType, string> = {
  FRIEND_REQUEST: "New friend request",
  FRIEND_ACCEPTED: "Friend request accepted",
  ARTICLE_VOTE: "New article vote",
  ARTICLE_COMMENT: "New comment",
  COMMUNITY_INVITATION: "Community invitation",
  COMMUNITY_JOIN_APPROVED: "Join request approved",
  COMMUNITY_POST_CREATED: "New community post",
  COMMUNITY_POST_APPROVED: "Post approved",
  COMMUNITY_POST_REJECTED: "Post needs changes",
  NEW_MESSAGE: "New message",
  CHALLENGE_AVAILABLE: "New challenges",
  CHALLENGE_COMPLETED: "Challenge complete",
  BADGE_EARNED: "Badge earned",
  ARTICLE_UPVOTE: "New upvote",
  ARTICLE_DOWNVOTE: "New downvote",
  COMMUNITY_POST_UPVOTE: "New upvote",
  COMMUNITY_POST_DOWNVOTE: "New downvote",
  COMMUNITY_POST_COMMENT: "New comment",
  COMMUNITY_JOIN_REQUEST: "New join request",
  ARTICLE_SUBMISSION_APPROVED: "Story approved",
  ARTICLE_SUBMISSION_REJECTED: "Story not approved",
  ARTICLE_SUBMISSION_PENDING: "New story submission",
  SYSTEM: "EcoNews",
};

function actorName(source: NotificationCopySource): string {
  const name = source.actor?.displayName?.trim();

  if (name) {
    return name;
  }

  const username = source.actor?.username?.trim();
  return username ? `@${username}` : "Someone";
}

export function notificationCopy(source: NotificationCopySource): {
  title: string;
  description: string;
} {
  const actor = actorName(source);

  switch (source.type) {
    case "FRIEND_REQUEST":
      return {
        title: titles.FRIEND_REQUEST,
        description: `${actor} sent you a friend request.`,
      };
    case "FRIEND_ACCEPTED":
      return {
        title: titles.FRIEND_ACCEPTED,
        description: `${actor} accepted your friend request.`,
      };
    case "ARTICLE_VOTE":
      return {
        title: titles.ARTICLE_VOTE,
        description: `${actor} voted on your article.`,
      };
    case "ARTICLE_COMMENT":
      return {
        title: titles.ARTICLE_COMMENT,
        description: `${actor} commented on an article.`,
      };
    case "ARTICLE_UPVOTE":
      return {
        title: titles.ARTICLE_UPVOTE,
        description: `${actor} upvoted your article.`,
      };
    case "ARTICLE_DOWNVOTE":
      return {
        title: titles.ARTICLE_DOWNVOTE,
        description: `${actor} downvoted your article.`,
      };
    case "COMMUNITY_POST_UPVOTE":
      return {
        title: titles.COMMUNITY_POST_UPVOTE,
        description: `${actor} upvoted your community post.`,
      };
    case "COMMUNITY_POST_DOWNVOTE":
      return {
        title: titles.COMMUNITY_POST_DOWNVOTE,
        description: `${actor} downvoted your community post.`,
      };
    case "COMMUNITY_POST_COMMENT":
      return {
        title: titles.COMMUNITY_POST_COMMENT,
        description: `${actor} commented on a community post.`,
      };
    case "COMMUNITY_JOIN_REQUEST":
      return {
        title: titles.COMMUNITY_JOIN_REQUEST,
        description: `${actor} asked to join your community.`,
      };
    case "COMMUNITY_INVITATION":
      return {
        title: titles.COMMUNITY_INVITATION,
        description: `${actor} invited you to a community.`,
      };
    case "COMMUNITY_JOIN_APPROVED":
      return {
        title: titles.COMMUNITY_JOIN_APPROVED,
        description: "Your request to join a community was approved.",
      };
    case "COMMUNITY_POST_CREATED":
      return {
        title: titles.COMMUNITY_POST_CREATED,
        description: `${actor} posted in a community you follow.`,
      };
    case "COMMUNITY_POST_APPROVED":
      return {
        title: titles.COMMUNITY_POST_APPROVED,
        description: "Your community post was approved.",
      };
    case "COMMUNITY_POST_REJECTED":
      return {
        title: titles.COMMUNITY_POST_REJECTED,
        description: "Your community post was not approved.",
      };
    case "NEW_MESSAGE":
      return {
        title: titles.NEW_MESSAGE,
        description: `${actor} sent you a message.`,
      };
    case "ARTICLE_SUBMISSION_APPROVED":
      return {
        title: titles.ARTICLE_SUBMISSION_APPROVED,
        description: "Your submitted story is now published.",
      };
    case "ARTICLE_SUBMISSION_REJECTED":
      return {
        title: titles.ARTICLE_SUBMISSION_REJECTED,
        description: "Your submitted story was not published.",
      };
    case "ARTICLE_SUBMISSION_PENDING":
      return {
        title: titles.ARTICLE_SUBMISSION_PENDING,
        description: `${actor} submitted a story for review.`,
      };
    case "CHALLENGE_AVAILABLE":
      return {
        title: titles.CHALLENGE_AVAILABLE,
        description: "Today's environmental challenges are ready.",
      };
    case "CHALLENGE_COMPLETED":
      return {
        title: titles.CHALLENGE_COMPLETED,
        description: "You completed a daily challenge.",
      };
    case "BADGE_EARNED":
      return {
        title: titles.BADGE_EARNED,
        description: "You earned a new EcoNews badge.",
      };
    case "SYSTEM":
    default:
      return {
        title: titles.SYSTEM,
        description: "You have a new notification.",
      };
  }
}

export function notificationTarget(
  source: NotificationTargetSource,
): NotificationTarget | null {
  const referenceType = source.referenceType ?? null;
  const referenceId = source.referenceId ?? null;

  switch (source.type) {
    case "FRIEND_REQUEST":
      return { pathname: "/friend-requests" };
    case "FRIEND_ACCEPTED":
      return { pathname: "/friends" };
    case "ARTICLE_VOTE":
    case "ARTICLE_UPVOTE":
    case "ARTICLE_DOWNVOTE":
    case "ARTICLE_COMMENT":
      return referenceId
        ? {
            pathname: "/article/[id]",
            params: { id: referenceId },
          }
        : null;
    case "COMMUNITY_INVITATION":
      // Received invitations are listed on community discovery, not on the
      // moderator-only invitations screen for the community that sent them.
      return { pathname: "/communities" };
    case "COMMUNITY_JOIN_APPROVED":
    case "COMMUNITY_JOIN_REQUEST":
    case "COMMUNITY_POST_CREATED":
    case "COMMUNITY_POST_APPROVED":
    case "COMMUNITY_POST_REJECTED":
    case "COMMUNITY_POST_COMMENT":
    case "COMMUNITY_POST_UPVOTE":
    case "COMMUNITY_POST_DOWNVOTE":
      return referenceId
        ? {
            pathname: "/communities/[communityId]",
            params: { communityId: referenceId },
          }
        : { pathname: "/communities" };
    case "NEW_MESSAGE":
      return referenceId
        ? {
            pathname: "/messages/[conversationId]",
            params: { conversationId: referenceId },
          }
        : { pathname: "/messages" };
    case "ARTICLE_SUBMISSION_PENDING":
      return { pathname: "/admin/submissions" };
    case "CHALLENGE_AVAILABLE":
    case "CHALLENGE_COMPLETED":
    case "BADGE_EARNED":
      return { pathname: "/challenges" };
    case "SYSTEM":
    default:
      // Reference types are a fallback for notifications created before a type
      // had a dedicated destination.
      if (referenceType === "ARTICLE" && referenceId) {
        return {
          pathname: "/article/[id]",
          params: { id: referenceId },
        };
      }
      return null;
  }
}

export function formatNotificationTime(
  createdAt: string,
  now = Date.now(),
): string {
  const created = new Date(createdAt).getTime();

  if (Number.isNaN(created)) {
    return "";
  }

  const seconds = Math.max(0, Math.floor((now - created) / 1000));

  if (seconds < 60) {
    return "Just now";
  }

  const minutes = Math.floor(seconds / 60);

  if (minutes < 60) {
    return `${minutes}m ago`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `${hours}h ago`;
  }

  const days = Math.floor(hours / 24);

  if (days < 7) {
    return `${days}d ago`;
  }

  return new Date(createdAt).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}
