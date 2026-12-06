import type { NotificationType } from '@prisma/client';

import { env } from '../../config/env';
import { getPushProvider } from '../../infrastructure/push';
import type { PushDeliveryResult, PushMessage } from '../../infrastructure/push/push.types';
import { logger } from '../../infrastructure/logging/logger';
import { HttpError } from '../../shared/errors/http-error';
import { notificationsRepository } from './notifications.repository';
import type {
  EmitNotificationInput,
  EmitNotificationResult,
  MarkAllNotificationsReadResult,
  NotificationDto,
  PaginatedNotifications,
  PushDeliverySummary,
  PushTokenDto,
  UnreadNotificationCount,
} from './notifications.types';
import type {
  NotificationListQueryInput,
  RegisterPushTokenInput,
} from './notifications.validation';

interface PushContent {
  title: string;
  body: string;
}

function actorLabel(displayName: string | null): string {
  return displayName?.trim() || 'Someone';
}

/**
 * Push payload copy is intentionally generic. It never includes message,
 * comment, or post content and is safe to log or inspect in provider tooling.
 */
function pushContent(type: NotificationType, actorDisplayName: string | null): PushContent {
  const actor = actorLabel(actorDisplayName);

  switch (type) {
    case 'FRIEND_REQUEST':
      return { title: 'New friend request', body: `${actor} sent you a friend request.` };
    case 'FRIEND_ACCEPTED':
      return { title: 'Friend request accepted', body: `${actor} accepted your friend request.` };
    case 'ARTICLE_COMMENT':
      return { title: 'New article comment', body: `${actor} commented on an article.` };
    case 'COMMUNITY_INVITATION':
      return { title: 'Community invitation', body: `${actor} invited you to a community.` };
    case 'COMMUNITY_JOIN_APPROVED':
      return {
        title: 'Join request approved',
        body: 'Your request to join a community was approved.',
      };
    case 'COMMUNITY_POST_CREATED':
      return { title: 'New community post', body: `${actor} posted in a community you follow.` };
    case 'COMMUNITY_POST_APPROVED':
      return { title: 'Post approved', body: 'Your community post was approved.' };
    case 'COMMUNITY_POST_REJECTED':
      return { title: 'Post needs changes', body: 'Your community post was not approved.' };
    case 'NEW_MESSAGE':
      return { title: 'New message', body: `${actor} sent you a message.` };
    case 'CHALLENGE_AVAILABLE':
      return { title: 'New daily challenges', body: "Today's environmental challenges are ready." };
    case 'CHALLENGE_COMPLETED':
      return { title: 'Challenge complete', body: 'You completed a daily challenge.' };
    case 'BADGE_EARNED':
      return { title: 'Badge earned', body: 'You earned a new EcoNews badge.' };
    case 'ARTICLE_VOTE':
      return { title: 'New article vote', body: `${actor} voted on an article.` };
    case 'ARTICLE_UPVOTE':
      return { title: 'New article upvote', body: `${actor} upvoted your article.` };
    case 'ARTICLE_DOWNVOTE':
      return { title: 'New article downvote', body: `${actor} downvoted your article.` };
    case 'COMMUNITY_POST_UPVOTE':
      return { title: 'New post upvote', body: `${actor} upvoted your community post.` };
    case 'COMMUNITY_POST_DOWNVOTE':
      return { title: 'New post downvote', body: `${actor} downvoted your community post.` };
    case 'COMMUNITY_POST_COMMENT':
      return { title: 'New comment', body: `${actor} commented on a community post.` };
    case 'COMMUNITY_JOIN_REQUEST':
      return { title: 'New join request', body: `${actor} asked to join your community.` };
    case 'ARTICLE_SUBMISSION_APPROVED':
      return { title: 'Story approved', body: 'Your submitted story is now published.' };
    case 'ARTICLE_SUBMISSION_REJECTED':
      return { title: 'Story not approved', body: 'Your submitted story was not published.' };
    case 'ARTICLE_SUBMISSION_PENDING':
      return { title: 'New story submission', body: `${actor} submitted a story for review.` };
    case 'SYSTEM':
    default:
      return { title: 'EcoNews', body: 'You have a new notification.' };
  }
}

function notificationData(
  notificationId: string,
  type: NotificationType,
  referenceType: string | null,
  referenceId: string | null,
): Record<string, string> {
  const data: Record<string, string> = { notificationId, type };

  if (referenceType) {
    data.referenceType = referenceType;
  }

  if (referenceId) {
    data.referenceId = referenceId;
  }

  return data;
}

const NOTIFICATION_BATCH_SIZE = 500;

function chunk<T>(items: T[], size: number): T[][] {
  const batches: T[][] = [];

  for (let index = 0; index < items.length; index += size) {
    batches.push(items.slice(index, index + size));
  }

  return batches;
}

async function runPushDelivery(notificationId: string): Promise<void> {
  try {
    await notificationsService.deliverPush(notificationId);
  } catch {
    // Push is a best-effort delivery mechanism; the inbox row is the source of truth.
    logger.warn('Push delivery failed', { notificationId });
  }
}

export const notificationsService = {
  async emit(input: EmitNotificationInput): Promise<EmitNotificationResult> {
    const notification = await notificationsRepository.createNotification({
      userId: input.userId,
      type: input.type,
      actorId: input.actorId ?? null,
      referenceType: input.referenceType ?? null,
      referenceId: input.referenceId ?? null,
      dedupeKey: input.dedupeKey ?? null,
    });

    return { notificationId: notification.id, created: notification.created };
  },

  /**
   * Domain-safe entry point: a notification failure never fails the business
   * operation that triggered it. The caller awaits the inbox write so tests and
   * request handlers observe a consistent state, while push dispatch stays out
   * of the request path.
   */
  async notify(input: EmitNotificationInput): Promise<void> {
    try {
      const result = await notificationsService.emit(input);

      if (result.created && result.notificationId) {
        void runPushDelivery(result.notificationId);
      }
    } catch (error) {
      logger.error('Notification emission failed', {
        type: input.type,
        referenceType: input.referenceType ?? null,
        errorName: error instanceof Error ? error.name : 'UnknownError',
      });
    }
  },

  /**
   * Fan-out entry point for events with many recipients. Inbox writes are
   * batched, and push delivery stays best-effort like the single-recipient path.
   */
  async notifyMany(inputs: EmitNotificationInput[]): Promise<void> {
    if (inputs.length === 0) {
      return;
    }

    try {
      const records = inputs.map((input) => ({
        userId: input.userId,
        type: input.type,
        actorId: input.actorId ?? null,
        referenceType: input.referenceType ?? null,
        referenceId: input.referenceId ?? null,
        dedupeKey: input.dedupeKey ?? null,
      }));

      for (const batch of chunk(records, NOTIFICATION_BATCH_SIZE)) {
        const notificationIds = await notificationsRepository.createManyNotifications(batch);

        for (const notificationId of notificationIds) {
          void runPushDelivery(notificationId);
        }
      }
    } catch (error) {
      logger.error('Bulk notification emission failed', {
        type: inputs[0]?.type ?? null,
        recipients: inputs.length,
        errorName: error instanceof Error ? error.name : 'UnknownError',
      });
    }
  },

  async listInbox(
    userId: string,
    query: NotificationListQueryInput,
  ): Promise<PaginatedNotifications> {
    return notificationsRepository.findInbox(
      userId,
      query.page,
      query.limit,
      query.unreadOnly === true,
    );
  },

  async getUnreadCount(userId: string): Promise<UnreadNotificationCount> {
    return { count: await notificationsRepository.countUnread(userId) };
  },

  async markRead(notificationId: string, userId: string): Promise<NotificationDto> {
    const marked = await notificationsRepository.markRead(notificationId, userId);

    if (!marked) {
      throw new HttpError(404, 'Notification not found.', 'NOTIFICATION_NOT_FOUND');
    }

    const notification = await notificationsRepository.findForUser(notificationId, userId);

    if (!notification) {
      throw new HttpError(404, 'Notification not found.', 'NOTIFICATION_NOT_FOUND');
    }

    return notification;
  },

  markAllRead(userId: string): Promise<MarkAllNotificationsReadResult> {
    return notificationsRepository.markAllRead(userId).then((marked) => ({ marked }));
  },

  registerPushToken(userId: string, input: RegisterPushTokenInput): Promise<PushTokenDto> {
    return notificationsRepository.registerPushToken({
      userId,
      token: input.token,
      platform: input.platform,
      deviceId: input.deviceId,
    });
  },

  async removePushToken(userId: string, token: string): Promise<{ removed: boolean }> {
    return {
      removed: await notificationsRepository.removePushToken(userId, token),
    };
  },

  /**
   * Best-effort push delivery with bounded retries and invalid-token cleanup.
   * Returns a summary instead of throwing so failure is observable and safe.
   */
  async deliverPush(notificationId: string): Promise<PushDeliverySummary> {
    const summary: PushDeliverySummary = {
      attempted: 0,
      delivered: 0,
      failed: 0,
      skipped: 0,
      invalidatedTokens: 0,
    };

    const target = await notificationsRepository.findPushTarget(notificationId);

    if (!target) {
      return summary;
    }

    const [pushContext, tokens] = await Promise.all([
      notificationsRepository.findPushContext(target.userId),
      notificationsRepository.findPushTokens(target.userId),
    ]);

    if (!pushContext.pushEnabled || tokens.length === 0) {
      return summary;
    }

    const provider = getPushProvider();
    const content = pushContent(target.type, target.actorDisplayName);
    const data = notificationData(target.id, target.type, target.referenceType, target.referenceId);
    const messages = tokens.map<PushMessage>((token) => ({
      token: token.token,
      title: content.title,
      body: content.body,
      data,
    }));

    summary.attempted = messages.length;

    if (!provider.isConfigured()) {
      summary.skipped = messages.length;
      return summary;
    }

    let pending = messages;

    for (
      let attempt = 1;
      attempt <= env.PUSH_DELIVERY_MAX_ATTEMPTS && pending.length > 0;
      attempt += 1
    ) {
      let results: PushDeliveryResult[];

      try {
        results = await provider.send(pending);
      } catch {
        summary.failed += pending.length;
        break;
      }

      const byToken = new Map(results.map((result) => [result.token, result]));
      const delivered: string[] = [];
      const invalid: string[] = [];
      const retry: PushMessage[] = [];

      for (const message of pending) {
        const result = byToken.get(message.token);

        if (!result || result.status === 'FAILED') {
          if (result?.invalidToken) {
            invalid.push(message.token);
          } else if (attempt < env.PUSH_DELIVERY_MAX_ATTEMPTS) {
            retry.push(message);
          } else {
            summary.failed += 1;
          }
          continue;
        }

        if (result.status === 'SKIPPED') {
          summary.skipped += 1;
          continue;
        }

        delivered.push(message.token);
      }

      if (delivered.length > 0) {
        summary.delivered += delivered.length;
        await notificationsRepository.touchPushTokens(delivered);
      }

      if (invalid.length > 0) {
        summary.invalidatedTokens += await notificationsRepository.deletePushTokens(invalid);
        summary.failed += invalid.length;
      }

      pending = retry;
    }

    return summary;
  },

  /**
   * Alerts every active platform moderator and administrator that a member
   * submitted a story. Recipient lookup failures never fail the submission.
   */
  async notifySubmissionPending(input: {
    submissionId: string;
    submitterId: string;
  }): Promise<void> {
    try {
      const staffIds = await notificationsRepository.findUserIdsByPlatformRoles([
        'MODERATOR',
        'ADMIN',
        'SUPER_ADMIN',
      ]);

      await notificationsService.notifyMany(
        staffIds.map((adminId) => ({
          userId: adminId,
          type: 'ARTICLE_SUBMISSION_PENDING' as const,
          actorId: input.submitterId,
          referenceType: 'ARTICLE_SUBMISSION',
          referenceId: input.submissionId,
          dedupeKey: `submission_pending:${input.submissionId}:${adminId}`,
        })),
      );
    } catch (error) {
      logger.error('Submission review notification failed', {
        submissionId: input.submissionId,
        errorName: error instanceof Error ? error.name : 'UnknownError',
      });
    }
  },

  /** Reusable entry point for a future badge award rule engine. */
  async notifyBadgeEarned(userId: string, badgeId: string): Promise<void> {
    await notificationsService.notify({
      userId,
      type: 'BADGE_EARNED',
      referenceType: 'BADGE',
      referenceId: badgeId,
      dedupeKey: `badge_earned:${userId}:${badgeId}`,
    });
  },
};
