import { HttpError } from '../../shared/errors/http-error';
import { Prisma } from '@prisma/client';
import { friendsRepository } from './friends.repository';
import { notificationsService } from '../notifications/notifications.service';
import { usersRepository } from '../users/users.repository';
import type { FriendRequestDto, PaginatedFriendRequests, PaginatedFriends } from './friends.types';
import type { PaginationQueryInput, SendFriendRequestInput } from './friends.validation';

function notFound(message: string, code: string): HttpError {
  return new HttpError(404, message, code);
}

function forbidden(message: string, code: string): HttpError {
  return new HttpError(403, message, code);
}

function conflict(message: string, code: string): HttpError {
  return new HttpError(409, message, code);
}

async function ensureUserExists(userId: string): Promise<void> {
  const user = await usersRepository.findIdentityById(userId);

  if (!user || user.accountStatus !== 'ACTIVE') {
    throw notFound('User not found.', 'USER_NOT_FOUND');
  }
}

export const friendsService = {
  async sendFriendRequest(
    senderId: string,
    input: SendFriendRequestInput,
  ): Promise<FriendRequestDto> {
    const { receiverId } = input;

    if (senderId === receiverId) {
      throw forbidden('You cannot send a friend request to yourself.', 'FRIEND_REQUEST_SELF');
    }

    await ensureUserExists(receiverId);

    const blocked = await friendsRepository.findBlockBetween(senderId, receiverId);
    if (blocked) {
      throw forbidden('You cannot send a friend request to this user.', 'FRIEND_REQUEST_BLOCKED');
    }

    const existing = await friendsRepository.findPendingRequestBetween(senderId, receiverId);
    if (existing) {
      throw conflict(
        'A friend request already exists between you and this user.',
        'FRIEND_REQUEST_ALREADY_EXISTS',
      );
    }

    const alreadyFriends = await friendsRepository.areFriends(senderId, receiverId);
    if (alreadyFriends) {
      throw conflict('You are already friends with this user.', 'ALREADY_FRIENDS');
    }

    try {
      const request = await friendsRepository.createFriendRequest(senderId, receiverId);

      await notificationsService.notify({
        userId: receiverId,
        type: 'FRIEND_REQUEST',
        actorId: senderId,
        referenceType: 'FRIEND_REQUEST',
        referenceId: request.id,
        dedupeKey: `friend_request:${request.id}`,
      });

      return request;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw conflict(
          'A friend request already exists between you and this user.',
          'FRIEND_REQUEST_ALREADY_EXISTS',
        );
      }
      throw error;
    }
  },

  async acceptFriendRequest(requestId: string, userId: string): Promise<FriendRequestDto> {
    const request = await friendsRepository.findRequestById(requestId);

    if (!request) {
      throw notFound('Friend request not found.', 'FRIEND_REQUEST_NOT_FOUND');
    }

    if (request.receiverId !== userId) {
      throw forbidden(
        'Only the recipient can accept this friend request.',
        'FRIEND_REQUEST_FORBIDDEN',
      );
    }

    const responded = await friendsRepository.acceptFriendRequest(requestId);
    if (!responded) {
      throw notFound(
        'Friend request not found or already responded to.',
        'FRIEND_REQUEST_NOT_FOUND',
      );
    }

    await notificationsService.notify({
      userId: responded.senderId,
      type: 'FRIEND_ACCEPTED',
      actorId: userId,
      referenceType: 'USER',
      referenceId: userId,
      dedupeKey: `friend_accepted:${requestId}`,
    });

    return responded;
  },

  async declineFriendRequest(requestId: string, userId: string): Promise<FriendRequestDto> {
    const request = await friendsRepository.findRequestById(requestId);

    if (!request) {
      throw notFound('Friend request not found.', 'FRIEND_REQUEST_NOT_FOUND');
    }

    if (request.receiverId !== userId) {
      throw forbidden(
        'Only the recipient can decline this friend request.',
        'FRIEND_REQUEST_FORBIDDEN',
      );
    }

    const responded = await friendsRepository.respondToFriendRequest(requestId, 'DECLINED');
    if (!responded) {
      throw notFound(
        'Friend request not found or already responded to.',
        'FRIEND_REQUEST_NOT_FOUND',
      );
    }

    return responded;
  },

  async cancelFriendRequest(requestId: string, userId: string): Promise<void> {
    const request = await friendsRepository.findRequestById(requestId);

    if (!request) {
      throw notFound('Friend request not found.', 'FRIEND_REQUEST_NOT_FOUND');
    }

    if (request.senderId !== userId) {
      throw forbidden(
        'Only the sender can cancel this friend request.',
        'FRIEND_REQUEST_FORBIDDEN',
      );
    }

    const deleted = await friendsRepository.deleteFriendRequest(requestId);
    if (!deleted) {
      throw notFound(
        'Friend request not found or already responded to.',
        'FRIEND_REQUEST_NOT_FOUND',
      );
    }
  },

  async listReceivedFriendRequests(
    userId: string,
    query: PaginationQueryInput,
  ): Promise<PaginatedFriendRequests> {
    return friendsRepository.findRequestsReceivedByUser(userId, query.page, query.limit);
  },

  async listSentFriendRequests(
    userId: string,
    query: PaginationQueryInput,
  ): Promise<PaginatedFriendRequests> {
    return friendsRepository.findRequestsSentByUser(userId, query.page, query.limit);
  },

  async listFriends(userId: string, query: PaginationQueryInput): Promise<PaginatedFriends> {
    return friendsRepository.findFriendshipsByUser(userId, query.page, query.limit);
  },

  async removeFriend(userId: string, friendId: string): Promise<void> {
    if (userId === friendId) {
      throw forbidden('Invalid friend id.', 'INVALID_FRIEND_ID');
    }

    const areFriends = await friendsRepository.areFriends(userId, friendId);
    if (!areFriends) {
      throw notFound('You are not friends with this user.', 'NOT_FRIENDS');
    }

    await friendsRepository.deleteFriendship(userId, friendId);
  },

  async checkFriendshipStatus(
    userId: string,
    otherUserId: string,
  ): Promise<{ areFriends: boolean; pendingRequest: FriendRequestDto | null }> {
    if (userId === otherUserId) {
      return { areFriends: false, pendingRequest: null };
    }

    const [areFriends, pendingRequest] = await Promise.all([
      friendsRepository.areFriends(userId, otherUserId),
      friendsRepository.findPendingRequestBetween(userId, otherUserId),
    ]);

    return { areFriends, pendingRequest };
  },
};
