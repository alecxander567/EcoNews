import { HttpError } from '../../shared/errors/http-error';
import { toUserResponse } from './users.mapper';
import { usersRepository } from './users.repository';
import type { UserResponse } from './users.types';

export const usersService = {
  /**
   * Resolves the authenticated user from server-side state. The middleware and
   * the current-user endpoint share this so account status is always enforced.
   */
  async getAuthenticatedUser(userId: string): Promise<UserResponse> {
    const user = await usersRepository.findIdentityById(userId);

    if (!user) {
      throw new HttpError(401, 'Authentication required.', 'UNAUTHENTICATED');
    }

    if (user.accountStatus !== 'ACTIVE') {
      throw new HttpError(403, 'This account is not active.', 'ACCOUNT_INACTIVE');
    }

    return toUserResponse(user);
  },

  getCurrentUser(user: UserResponse): UserResponse {
    return user;
  },
};
