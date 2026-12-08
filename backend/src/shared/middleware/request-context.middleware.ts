import { randomUUID } from 'node:crypto';

import type { RequestHandler, Response } from 'express';

import { logger } from '../../infrastructure/logging/logger';
import { beginHttpRequest, recordHttpRequest } from '../../infrastructure/metrics/metrics';

export const REQUEST_ID_HEADER = 'x-request-id';

const MAX_REQUEST_ID_LENGTH = 128;
// Accept only an opaque token; never echo arbitrary client text into headers or logs.
const SAFE_REQUEST_ID = /^[A-Za-z0-9._:-]+$/;

function resolveRequestId(supplied: string | undefined): string {
  const value = supplied?.trim();

  if (value && value.length <= MAX_REQUEST_ID_LENGTH && SAFE_REQUEST_ID.test(value)) {
    return value;
  }

  return randomUUID();
}

export function getRequestId(res: Response): string {
  return typeof res.locals.requestId === 'string' ? res.locals.requestId : 'unknown';
}

/**
 * Assigns every request a correlation id (honoring a safe client/proxy value),
 * echoes it in the response, and records latency and status metrics once the
 * response finishes. The id is available to the error handler through
 * `res.locals.requestId`.
 */
export const requestContext: RequestHandler = (req, res, next) => {
  const requestId = resolveRequestId(req.header(REQUEST_ID_HEADER));

  res.locals.requestId = requestId;
  res.setHeader(REQUEST_ID_HEADER, requestId);

  const startedAt = process.hrtime.bigint();
  beginHttpRequest();

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;

    recordHttpRequest(req.method, res.statusCode, durationMs);

    logger.debug('HTTP request', {
      requestId,
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      durationMs: Math.round(durationMs * 100) / 100,
    });
  });

  next();
};
