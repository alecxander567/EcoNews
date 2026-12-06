import type { RequestHandler, Response } from 'express';
import type { PlatformRole } from '@prisma/client';

import { asyncHandler } from '../../shared/utils/async-handler';
import { HttpError } from '../../shared/errors/http-error';
import { usersService } from '../users/users.service';
import type { UserResponse } from '../users/users.types';
import type { AuthenticatedContext } from './auth.types';
import { verifyAccessToken } from './auth.security';

const PLATFORM_ROLE_RANK: Record<PlatformRole, number> = {
  USER: 0,
  MODERATOR: 1,
  ADMIN: 2,
  SUPER_ADMIN: 3,
};

/** True when the caller holds the required platform role or a stronger one. */
export function hasPlatformRole(roles: PlatformRole[], required: PlatformRole): boolean {
  return roles.some((role) => PLATFORM_ROLE_RANK[role] >= PLATFORM_ROLE_RANK[required]);
}

/**
 * Enforces a minimum platform role. Platform roles are a separate authorization
 * domain from community roles, and the live role rows are resolved on every request.
 */
export function requirePlatformRole(required: PlatformRole): RequestHandler {
  return (_req, res, next) => {
    const auth = res.locals.auth as AuthenticatedContext | undefined;

    if (!auth) {
      next(new HttpError(401, 'Authentication required.', 'UNAUTHENTICATED'));
      return;
    }

    if (!hasPlatformRole(auth.roles, required)) {
      next(new HttpError(403, 'You do not have permission to do that.', 'FORBIDDEN'));
      return;
    }

    next();
  };
}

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
