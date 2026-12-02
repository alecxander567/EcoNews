import { asyncHandler } from '../../shared/utils/async-handler';
import { sendSuccess } from '../../shared/utils/response';
import { usersService } from './users.service';
import type { UserResponse } from './users.types';

export const getCurrentUser = asyncHandler(async (_req, res) => {
  const user = res.locals.authUser as UserResponse;
  sendSuccess(res, usersService.getCurrentUser(user));
});
