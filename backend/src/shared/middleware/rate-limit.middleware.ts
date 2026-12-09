import type { Request, RequestHandler, Response } from 'express';

import { env } from '../../config/env';
import { HttpError } from '../errors/http-error';

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateLimitBucket>();

function bucketKey(req: Request): string {
  return `${req.ip ?? req.socket.remoteAddress ?? 'unknown'}:${req.baseUrl}${req.path}`;
}

function pruneExpired(now: number): void {
  if (buckets.size < 10_000) {
    return;
  }
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) {
      buckets.delete(key);
    }
  }
}

function applyRateLimitHeaders(
  res: Response,
  bucket: RateLimitBucket,
  options: { windowMs: number; max: number },
): void {
  res.setHeader('RateLimit-Limit', String(options.max));
  res.setHeader('RateLimit-Remaining', String(Math.max(0, options.max - bucket.count)));
  res.setHeader('RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));
}

/**
 * Small in-memory fixed-window limiter for sensitive endpoints.
 * This is intentionally instance-local; a shared store is required when the
 * API scales beyond one process.
 */
export function createRateLimiter(options: { windowMs: number; max: number }): RequestHandler {
  if (env.NODE_ENV === 'test') {
    return (_req, _res, next) => next();
  }

  return (req, res, next) => {
    const now = Date.now();
    pruneExpired(now);

    const key = bucketKey(req);
    const bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      const fresh = { count: 1, resetAt: now + options.windowMs };
      buckets.set(key, fresh);
      applyRateLimitHeaders(res, fresh, options);
      next();
      return;
    }

    if (bucket.count >= options.max) {
      applyRateLimitHeaders(res, bucket, options);
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))));
      next(new HttpError(429, 'Too many attempts. Please try again later.', 'RATE_LIMITED'));
      return;
    }

    bucket.count += 1;
    applyRateLimitHeaders(res, bucket, options);
    next();
  };
}

/**
 * Broad abuse protection applied to every versioned API route except health
 * probes. Dedicated limiters below stay in place for sensitive writes.
 */
export const globalRateLimiter = createRateLimiter({
  windowMs: env.GLOBAL_RATE_LIMIT_WINDOW_MS,
  max: env.GLOBAL_RATE_LIMIT_MAX,
});

export const authRateLimiter = createRateLimiter({
  windowMs: env.AUTH_RATE_LIMIT_WINDOW_MS,
  max: env.AUTH_RATE_LIMIT_MAX,
});

/** Covers votes, bookmarks, and comment writes. */
export const articleWriteRateLimiter = createRateLimiter({
  windowMs: env.ARTICLE_WRITE_RATE_LIMIT_WINDOW_MS,
  max: env.ARTICLE_WRITE_RATE_LIMIT_MAX,
});

export const articleSubmissionRateLimiter = createRateLimiter({
  windowMs: env.ARTICLE_SUBMISSION_RATE_LIMIT_WINDOW_MS,
  max: env.ARTICLE_SUBMISSION_RATE_LIMIT_MAX,
});

/** Covers link-preview fetches; separate from submissions so previews never exhaust them. */
export const articlePreviewRateLimiter = createRateLimiter({
  windowMs: env.ARTICLE_PREVIEW_RATE_LIMIT_WINDOW_MS,
  max: env.ARTICLE_PREVIEW_RATE_LIMIT_MAX,
});

/** Covers profile edits and avatar uploads. */
export const profileWriteRateLimiter = createRateLimiter({
  windowMs: env.PROFILE_WRITE_RATE_LIMIT_WINDOW_MS,
  max: env.PROFILE_WRITE_RATE_LIMIT_MAX,
});

/** Covers friend-request and friendship writes. */
export const friendWriteRateLimiter = createRateLimiter({
  windowMs: env.FRIEND_WRITE_RATE_LIMIT_WINDOW_MS,
  max: env.FRIEND_WRITE_RATE_LIMIT_MAX,
});

/** Covers community membership, post, vote, comment, and moderation writes. */
export const communityWriteRateLimiter = createRateLimiter({
  windowMs: env.COMMUNITY_WRITE_RATE_LIMIT_WINDOW_MS,
  max: env.COMMUNITY_WRITE_RATE_LIMIT_MAX,
});

/** Covers conversation creation, message sends, and read receipts. */
export const messageWriteRateLimiter = createRateLimiter({
  windowMs: env.MESSAGE_WRITE_RATE_LIMIT_WINDOW_MS,
  max: env.MESSAGE_WRITE_RATE_LIMIT_MAX,
});

/** Covers daily-challenge generation and completion writes. */
export const challengeWriteRateLimiter = createRateLimiter({
  windowMs: env.CHALLENGE_WRITE_RATE_LIMIT_WINDOW_MS,
  max: env.CHALLENGE_WRITE_RATE_LIMIT_MAX,
});

/** Covers notification read-state changes and push-token registration. */
export const notificationWriteRateLimiter = createRateLimiter({
  windowMs: env.NOTIFICATION_WRITE_RATE_LIMIT_WINDOW_MS,
  max: env.NOTIFICATION_WRITE_RATE_LIMIT_MAX,
});

/** Covers content-report submissions. */
export const reportWriteRateLimiter = createRateLimiter({
  windowMs: env.REPORT_WRITE_RATE_LIMIT_WINDOW_MS,
  max: env.REPORT_WRITE_RATE_LIMIT_MAX,
});

/** Covers report review and platform-role administration writes. */
export const adminWriteRateLimiter = createRateLimiter({
  windowMs: env.ADMIN_WRITE_RATE_LIMIT_WINDOW_MS,
  max: env.ADMIN_WRITE_RATE_LIMIT_MAX,
});
