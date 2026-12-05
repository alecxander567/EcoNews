import { timingSafeEqual } from 'node:crypto';

import type { RequestHandler } from 'express';

import { env } from '../../config/env';
import { HttpError } from '../../shared/errors/http-error';

const HEADER = 'x-ingestion-token';

function tokenMatches(presented: string, expected: string): boolean {
  const presentedBuffer = Buffer.from(presented);
  const expectedBuffer = Buffer.from(expected);

  if (presentedBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return timingSafeEqual(presentedBuffer, expectedBuffer);
}

/**
 * The manual ingestion trigger and source-health listing are operational
 * endpoints, not user features. They require a shared secret until platform
 * roles land in Phase 10.
 */
export const requireIngestionToken: RequestHandler = (req, _res, next) => {
  const expected = env.INGESTION_TRIGGER_TOKEN;

  if (!expected) {
    next(new HttpError(403, 'The ingestion API is disabled.', 'INGESTION_API_DISABLED'));
    return;
  }

  const header = req.header(HEADER);

  if (!header || !tokenMatches(header, expected)) {
    next(new HttpError(401, 'A valid ingestion token is required.', 'INGESTION_TOKEN_INVALID'));
    return;
  }

  next();
};
