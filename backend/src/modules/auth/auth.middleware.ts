import { asyncHandler } from '../../shared/utils/async-handler';
import { HttpError } from '../../shared/errors/http-error';
import { usersService } from '../users/users.service';
import type { UserResponse } from '../users/users.types';
import type { AuthenticatedContext } from './auth.types';
import { verifyAccessToken } from './auth.security';

/** Derives the authenticated user from a verified access token and live account state. */
export const authenticate = asyncHandler(async (req, res, next) => {
  const header = req.header('authorization');

  if (!header || !header.startsWith('Bearer ')) {
    throw new HttpError(401, 'Authentication required.', 'UNAUTHENTICATED');
  }

  const payload = verifyAccessToken(header.slice('Bearer '.length).trim());

  if (!payload) {
    throw new HttpError(401, 'Access token is invalid or expired.', 'INVALID_ACCESS_TOKEN');
  }

  const user = await usersService.getAuthenticatedUser(payload.userId);

  res.locals.auth = {
    userId: user.id,
    roles: user.roles,
  } satisfies AuthenticatedContext;
  res.locals.authUser = user satisfies UserResponse;

  next();
});
