import type { Response } from 'express';

import { asyncHandler } from '../../shared/utils/async-handler';
import { HttpError } from '../../shared/errors/http-error';
import { usersService } from '../users/users.service';
import type { UserResponse } from '../users/users.types';
import type { AuthenticatedContext } from './auth.types';
import { verifyAccessToken } from './auth.security';

async function resolveAuthenticatedUser(authorization: string) {
  const payload = verifyAccessToken(authorization.slice('Bearer '.length).trim());

  if (!payload) {
    throw new HttpError(401, 'Access token is invalid or expired.', 'INVALID_ACCESS_TOKEN');
  }

  return usersService.getAuthenticatedUser(payload.userId);
}

function setAuthenticatedContext(res: Response, user: UserResponse) {
  res.locals.auth = {
    userId: user.id,
    roles: user.roles,
  } satisfies AuthenticatedContext;
  res.locals.authUser = user satisfies UserResponse;
}

/** Derives the authenticated user from a verified access token and live account state. */
export const authenticate = asyncHandler(async (req, res, next) => {
  const header = req.header('authorization');

  if (!header || !header.startsWith('Bearer ')) {
    throw new HttpError(401, 'Authentication required.', 'UNAUTHENTICATED');
  }

  setAuthenticatedContext(res, await resolveAuthenticatedUser(header));
  next();
});

/**
 * Populates the authenticated context when a bearer token is present while
 * leaving public endpoints accessible to anonymous callers. A malformed or
 * expired supplied token is still rejected so clients refresh deterministically.
 */
export const optionalAuthenticate = asyncHandler(async (req, res, next) => {
  const header = req.header('authorization');

  if (!header) {
    next();
    return;
  }

  if (!header.startsWith('Bearer ')) {
    throw new HttpError(401, 'Access token is invalid or expired.', 'INVALID_ACCESS_TOKEN');
  }

  setAuthenticatedContext(res, await resolveAuthenticatedUser(header));
  next();
});
