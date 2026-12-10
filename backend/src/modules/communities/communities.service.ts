import { Prisma } from '@prisma/client';

import { assertSafeHttpUrl, UrlSafetyError } from '../../infrastructure/news/url-safety';
import { mediaStorage } from '../../infrastructure/media';
import { HttpError } from '../../shared/errors/http-error';
import { normalizeArticleUrl } from '../articles/articles.url';
import { friendsRepository } from '../friends/friends.repository';
import { notificationsService } from '../notifications/notifications.service';
import { usersRepository } from '../users/users.repository';
import { communitiesRepository } from './communities.repository';
import type {
  CommunityDto,
  CommunityInvitationDto,
  CommunityMemberDto,
  CommunityMembershipRecord,
  CommunityPostCommentDto,
  CommunityPostDto,
  CommunityPostStatsDto,
  PaginatedCommunities,
  PaginatedCommunityInvitations,
  PaginatedCommunityMembers,
  PaginatedCommunityPostComments,
  PaginatedCommunityPosts,
} from './communities.types';
import type {
  CommunityCommentParamsInput,
  CommunityMemberParamsInput,
  CommunityPostParamsInput,
  CommunityQueryInput,
  CreateCommunityCommentInput,
  CreateCommunityInput,
  CreateCommunityPostInput,
  RejectCommunityPostInput,
  UpdateCommunityCommentInput,
  UpdateCommunityPostInput,
  UpdateMemberRoleInput,
  UpdateMemberStatusInput,
} from './communities.validation';

function notFound(message: string, code: string): HttpError {
  return new HttpError(404, message, code);
}

function forbidden(message: string, code: string): HttpError {
  return new HttpError(403, message, code);
}

function assertSafeExternalUrl(
  rawUrl: string,
  code: 'UNSAFE_SOURCE_URL' | 'UNSAFE_IMAGE_URL',
): void {
  try {
    assertSafeHttpUrl(new URL(rawUrl));
  } catch (error) {
    if (error instanceof UrlSafetyError) {
      throw new HttpError(400, error.message, code);
    }
    throw error;
  }
}

function conflict(message: string, code: string): HttpError {
  return new HttpError(409, message, code);
}

function isModerator(role: CommunityMembershipRecord['role']): boolean {
  return role === 'OWNER' || role === 'ADMIN' || role === 'MODERATOR';
}

function isAdministrator(role: CommunityMembershipRecord['role']): boolean {
  return role === 'OWNER' || role === 'ADMIN';
}

/** Lowercase, hyphenated slug derived from a community name. */
function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 135);

  if (base.length >= 3) {
    return base;
  }

  return base ? `community-${base}` : 'community';
}

async function resolveSlug(name: string, requestedSlug?: string): Promise<string> {
  if (requestedSlug) {
    if (await communitiesRepository.existsSlug(requestedSlug)) {
      throw conflict('That community slug is already taken.', 'COMMUNITY_SLUG_TAKEN');
    }

    return requestedSlug;
  }

  const base = slugify(name);
  let candidate = base;

  for (let suffix = 2; suffix <= 20; suffix += 1) {
    if (!(await communitiesRepository.existsSlug(candidate))) {
      return candidate;
    }
    candidate = `${base.slice(0, 130)}-${suffix}`;
  }

  throw conflict('Could not generate a unique community slug.', 'COMMUNITY_SLUG_TAKEN');
}

async function ensureCommunity(communityId: string, viewerId: string): Promise<CommunityDto> {
  const community = await communitiesRepository.findById(communityId, viewerId);

  if (!community) {
    throw notFound('Community not found.', 'COMMUNITY_NOT_FOUND');
  }

  return community;
}

async function requireActiveMember(
  communityId: string,
  userId: string,
): Promise<CommunityMembershipRecord> {
  const membership = await communitiesRepository.findMembership(communityId, userId);

  if (!membership) {
    throw forbidden('You must join this community first.', 'COMMUNITY_NOT_MEMBER');
  }

  if (membership.status === 'BANNED') {
    throw forbidden('You are banned from this community.', 'MEMBERSHIP_BANNED');
  }

  if (membership.status !== 'ACTIVE') {
    throw forbidden('You must join this community first.', 'COMMUNITY_NOT_MEMBER');
  }

  return membership;
}

async function requireOwner(
  communityId: string,
  userId: string,
): Promise<CommunityMembershipRecord> {
  const membership = await requireActiveMember(communityId, userId);

  if (membership.role !== 'OWNER') {
    throw forbidden('Only the community owner can review join requests.', 'OWNER_ONLY');
  }

  return membership;
}

async function requireModerator(
  communityId: string,
  userId: string,
): Promise<CommunityMembershipRecord> {
  const membership = await requireActiveMember(communityId, userId);

  if (!isModerator(membership.role)) {
    throw forbidden(
      'You do not have permission to moderate this community.',
      'MODERATION_FORBIDDEN',
    );
  }

  return membership;
}

async function requireAdministrator(
  communityId: string,
  userId: string,
): Promise<CommunityMembershipRecord> {
  const membership = await requireActiveMember(communityId, userId);

  if (!isAdministrator(membership.role)) {
    throw forbidden('You do not have permission to manage this community.', 'MODERATION_FORBIDDEN');
  }

  return membership;
}

async function getPostHeader(communityId: string, postId: string) {
  const post = await communitiesRepository.findPostHeader(communityId, postId);

  if (!post || post.deletedAt) {
    throw notFound('Post not found.', 'POST_NOT_FOUND');
  }

  return post;
}

async function getPublishedPost(communityId: string, postId: string) {
  const post = await getPostHeader(communityId, postId);

  if (post.status !== 'PUBLISHED') {
    throw notFound('Post not found.', 'POST_NOT_FOUND');
  }

  return post;
}

/**
 * Fans a newly visible post out to the community. The dedupe key is identical
 * for the direct-publish and post-approval paths, so a post cannot notify the
 * same member twice.
 */
async function notifyPublishedPost(
  communityId: string,
  postId: string,
  authorId: string,
  excludedUserIds: string[] = [],
): Promise<void> {
  const recipientIds = await communitiesRepository.findActiveMemberIds(communityId, [
    authorId,
    ...excludedUserIds,
  ]);

  await notificationsService.notifyMany(
    recipientIds.map((userId) => ({
      userId,
      type: 'COMMUNITY_POST_CREATED' as const,
      actorId: authorId,
      referenceType: 'COMMUNITY',
      referenceId: communityId,
      dedupeKey: `community_post:${postId}:${userId}`,
    })),
  );
}

async function canModerate(communityId: string, userId: string): Promise<boolean> {
  const membership = await communitiesRepository.findMembership(communityId, userId);

  return Boolean(membership && membership.status === 'ACTIVE' && isModerator(membership.role));
}

export const communitiesService = {
  async createCommunity(userId: string, input: CreateCommunityInput): Promise<CommunityDto> {
    const slug = await resolveSlug(input.name, input.slug);

    try {
      return await communitiesRepository.createWithOwner(
        {
          name: input.name,
          slug,
          description: input.description,
          iconUrl: input.iconUrl,
          coverUrl: input.coverUrl,
          requiresPostApproval: input.requiresPostApproval,
        },
        userId,
      );
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw conflict('That community slug is already taken.', 'COMMUNITY_SLUG_TAKEN');
      }
      throw error;
    }
  },

  listCommunities(userId: string, query: CommunityQueryInput): Promise<PaginatedCommunities> {
    return communitiesRepository.findPage(userId, query.search, query.page, query.limit);
  },

  getCommunity(communityId: string, viewerId: string): Promise<CommunityDto> {
    return ensureCommunity(communityId, viewerId);
  },

  /**
   * Uploads a community cover through the media provider and stores the
   * returned CDN URL. Only owners and admins may change community branding.
   */
  async uploadCover(
    communityId: string,
    userId: string,
    file: { buffer: Buffer; mimeType: string; filename?: string },
  ): Promise<CommunityDto> {
    await requireAdministrator(communityId, userId);

    if (!mediaStorage.isConfigured()) {
      throw new HttpError(
        503,
        'Community cover upload is not available right now.',
        'MEDIA_NOT_CONFIGURED',
      );
    }

    const uploaded = await mediaStorage.uploadImage({
      buffer: file.buffer,
      mimeType: file.mimeType,
      filename: file.filename,
      folder: `econews/communities/${communityId}/cover`,
    });

    return communitiesRepository.updateCover(communityId, uploaded.url, userId);
  },

  async joinCommunity(communityId: string, userId: string): Promise<CommunityDto> {
    await ensureCommunity(communityId, userId);

    const ownerId = await communitiesRepository.findOwnerId(communityId);

    if (!ownerId) {
      throw notFound('Community not found.', 'COMMUNITY_NOT_FOUND');
    }

    const membership = await communitiesRepository.findMembership(communityId, userId);

    if (membership?.status === 'BANNED') {
      throw forbidden('You are banned from this community.', 'MEMBERSHIP_BANNED');
    }

    const areFriends = ownerId === userId || (await friendsRepository.areFriends(userId, ownerId));

    if (membership?.status === 'ACTIVE') {
      throw conflict('You are already a member of this community.', 'ALREADY_MEMBER');
    }

    if (membership?.status === 'PENDING') {
      if (areFriends) {
        await communitiesRepository.approveJoinRequest(communityId, userId);
      }

      return ensureCommunity(communityId, userId);
    }

    const status = areFriends ? 'ACTIVE' : 'PENDING';

    try {
      await communitiesRepository.join(communityId, userId, status);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw conflict('You are already a member of this community.', 'ALREADY_MEMBER');
      }
      throw error;
    }

    // Only the owner can review join requests, so only the owner needs to hear
    // about a new pending membership.
    if (status === 'PENDING') {
      await notificationsService.notify({
        userId: ownerId,
        type: 'COMMUNITY_JOIN_REQUEST',
        actorId: userId,
        referenceType: 'COMMUNITY',
        referenceId: communityId,
      });
    }

    return ensureCommunity(communityId, userId);
  },

  async listJoinRequests(
    communityId: string,
    viewerId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedCommunityMembers> {
    await requireOwner(communityId, viewerId);
    return communitiesRepository.findJoinRequestPage(communityId, page, limit);
  },

  async approveJoinRequest(
    communityId: string,
    actorId: string,
    memberId: string,
  ): Promise<CommunityMemberDto> {
    await requireOwner(communityId, actorId);

    const request = await communitiesRepository.findMember(communityId, memberId);

    if (!request || request.status !== 'PENDING') {
      throw notFound('Join request not found.', 'JOIN_REQUEST_NOT_FOUND');
    }

    if (!(await communitiesRepository.approveJoinRequest(communityId, memberId))) {
      throw conflict('This join request was already reviewed.', 'JOIN_REQUEST_REVIEWED');
    }

    await communitiesRepository.createModerationLog(
      communityId,
      actorId,
      'COMMUNITY_JOIN_APPROVED',
    );

    const member = await communitiesRepository.findMember(communityId, memberId);

    if (!member) {
      throw notFound('Join request not found.', 'JOIN_REQUEST_NOT_FOUND');
    }

    await notificationsService.notify({
      userId: memberId,
      type: 'COMMUNITY_JOIN_APPROVED',
      actorId,
      referenceType: 'COMMUNITY',
      referenceId: communityId,
      dedupeKey: `community_join_approved:${communityId}:${memberId}`,
    });

    return member;
  },

  async rejectJoinRequest(communityId: string, actorId: string, memberId: string): Promise<void> {
    await requireOwner(communityId, actorId);

    const request = await communitiesRepository.findMember(communityId, memberId);

    if (!request || request.status !== 'PENDING') {
      throw notFound('Join request not found.', 'JOIN_REQUEST_NOT_FOUND');
    }

    if (!(await communitiesRepository.deleteJoinRequest(communityId, memberId))) {
      throw conflict('This join request was already reviewed.', 'JOIN_REQUEST_REVIEWED');
    }

    await communitiesRepository.createModerationLog(
      communityId,
      actorId,
      'COMMUNITY_JOIN_REJECTED',
    );
  },

  async listMembers(
    communityId: string,
    viewerId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedCommunityMembers> {
    await ensureCommunity(communityId, viewerId);
    return communitiesRepository.findMemberPage(communityId, page, limit);
  },

  async updateMemberRole(
    communityId: string,
    actorId: string,
    targetUserId: string,
    input: UpdateMemberRoleInput,
  ): Promise<CommunityMemberDto> {
    const actor = await requireAdministrator(communityId, actorId);
    const target = await communitiesRepository.findMembership(communityId, targetUserId);

    if (!target) {
      throw notFound('Community member not found.', 'MEMBER_NOT_FOUND');
    }

    if (actorId === targetUserId) {
      throw forbidden('You cannot change your own role.', 'SELF_ROLE_CHANGE');
    }

    if (target.role === 'OWNER') {
      throw forbidden('The owner role cannot be changed.', 'OWNER_ROLE_IMMUTABLE');
    }

    if (actor.role === 'ADMIN' && target.role === 'ADMIN') {
      throw forbidden('Only the owner can change another admin.', 'MODERATION_FORBIDDEN');
    }

    await communitiesRepository.updateMemberRole(communityId, targetUserId, input.role);
    await communitiesRepository.createModerationLog(communityId, actorId, 'MEMBER_ROLE_UPDATED');

    return this.getUpdatedMember(communityId, targetUserId);
  },

  async setMemberStatus(
    communityId: string,
    actorId: string,
    targetUserId: string,
    input: UpdateMemberStatusInput,
  ): Promise<CommunityMemberDto> {
    await requireAdministrator(communityId, actorId);
    const target = await communitiesRepository.findMembership(communityId, targetUserId);

    if (!target) {
      throw notFound('Community member not found.', 'MEMBER_NOT_FOUND');
    }

    if (actorId === targetUserId) {
      throw forbidden('You cannot change your own membership status.', 'SELF_STATUS_CHANGE');
    }

    if (target.role === 'OWNER') {
      throw forbidden('The owner cannot be banned.', 'OWNER_STATUS_IMMUTABLE');
    }

    await communitiesRepository.updateMemberStatus(communityId, targetUserId, input.status);
    await communitiesRepository.createModerationLog(
      communityId,
      actorId,
      input.status === 'BANNED' ? 'MEMBER_BANNED' : 'MEMBER_UNBANNED',
    );

    return this.getUpdatedMember(communityId, targetUserId);
  },

  async getUpdatedMember(communityId: string, userId: string): Promise<CommunityMemberDto> {
    const member = await communitiesRepository.findMember(communityId, userId);

    if (!member) {
      throw notFound('Community member not found.', 'MEMBER_NOT_FOUND');
    }

    return member;
  },

  async createPost(
    communityId: string,
    authorId: string,
    input: CreateCommunityPostInput,
  ): Promise<CommunityPostDto> {
    const community = await ensureCommunity(communityId, authorId);
    const membership = await requireActiveMember(communityId, authorId);

    let normalizedSourceUrl: string | undefined;

    if (input.sourceUrl) {
      const normalized = normalizeArticleUrl(input.sourceUrl);

      if (!normalized || normalized.length > 2048) {
        throw new HttpError(400, 'Enter a valid HTTP or HTTPS link.', 'INVALID_SOURCE_URL');
      }

      assertSafeExternalUrl(normalized, 'UNSAFE_SOURCE_URL');
      normalizedSourceUrl = normalized;
    }

    if (input.imageUrl) {
      assertSafeExternalUrl(input.imageUrl, 'UNSAFE_IMAGE_URL');
    }

    // Only regular member posts are reviewed. Owners, admins, and moderators
    // publish immediately so they never need to approve their own post.
    const requiresReview = community.requiresPostApproval && membership.role === 'MEMBER';

    const post = await communitiesRepository.createPost({
      communityId,
      authorId,
      title: input.title,
      sourceUrl: normalizedSourceUrl,
      imageUrl: input.imageUrl,
      content: input.content,
      status: requiresReview ? 'PENDING' : 'PUBLISHED',
      attachments: input.attachments,
    });

    if (post.status === 'PUBLISHED') {
      await notifyPublishedPost(communityId, post.id, authorId);
    }

    return post;
  },

  async listPosts(
    communityId: string,
    viewerId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedCommunityPosts> {
    await ensureCommunity(communityId, viewerId);
    return communitiesRepository.findPostsPage(communityId, viewerId, 'PUBLISHED', page, limit);
  },

  async listPendingPosts(
    communityId: string,
    viewerId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedCommunityPosts> {
    await requireModerator(communityId, viewerId);
    return communitiesRepository.findPostsPage(communityId, viewerId, 'PENDING', page, limit);
  },

  async getPost(communityId: string, viewerId: string, postId: string): Promise<CommunityPostDto> {
    await ensureCommunity(communityId, viewerId);

    const header = await getPostHeader(communityId, postId);

    if (header.status !== 'PUBLISHED') {
      const isAuthor = header.authorId === viewerId;
      const moderator = await canModerate(communityId, viewerId);

      if (!isAuthor && !moderator) {
        throw notFound('Post not found.', 'POST_NOT_FOUND');
      }
    }

    const post = await communitiesRepository.findPostDto(communityId, postId, viewerId);

    if (!post) {
      throw notFound('Post not found.', 'POST_NOT_FOUND');
    }

    return post;
  },

  async updatePost(
    communityId: string,
    viewerId: string,
    postId: string,
    input: UpdateCommunityPostInput,
  ): Promise<CommunityPostDto> {
    await ensureCommunity(communityId, viewerId);
    const header = await getPostHeader(communityId, postId);

    if (header.authorId !== viewerId) {
      throw forbidden('Only the author can edit this post.', 'POST_FORBIDDEN');
    }

    await communitiesRepository.updatePostContent(postId, input);

    return this.getPost(communityId, viewerId, postId);
  },

  async deletePost(communityId: string, viewerId: string, postId: string): Promise<void> {
    await ensureCommunity(communityId, viewerId);
    const header = await getPostHeader(communityId, postId);
    const moderator = await canModerate(communityId, viewerId);

    if (header.authorId !== viewerId && !moderator) {
      throw forbidden('You cannot remove this post.', 'POST_FORBIDDEN');
    }

    await communitiesRepository.softDeletePost(postId);

    if (moderator && header.authorId !== viewerId) {
      await communitiesRepository.createModerationLog(
        communityId,
        viewerId,
        'COMMUNITY_POST_REMOVED',
        { postId },
      );
    }
  },

  async approvePost(
    communityId: string,
    actorId: string,
    postId: string,
  ): Promise<CommunityPostDto> {
    const community = await ensureCommunity(communityId, actorId);
    await requireModerator(communityId, actorId);

    if (!community.requiresPostApproval) {
      throw conflict('This community does not require post approval.', 'APPROVAL_NOT_REQUIRED');
    }

    const header = await getPostHeader(communityId, postId);

    if (header.authorId === actorId) {
      throw forbidden('You cannot approve your own post.', 'SELF_MODERATION');
    }

    if (header.status !== 'PENDING') {
      throw conflict('Only pending posts can be approved.', 'POST_NOT_PENDING');
    }

    await communitiesRepository.setPostStatus(postId, 'PUBLISHED', {
      reviewedById: actorId,
    });
    await communitiesRepository.createModerationLog(
      communityId,
      actorId,
      'COMMUNITY_POST_APPROVED',
      { postId },
    );

    if (header.authorId && header.authorId !== actorId) {
      await notificationsService.notify({
        userId: header.authorId,
        type: 'COMMUNITY_POST_APPROVED',
        actorId,
        referenceType: 'COMMUNITY',
        referenceId: communityId,
        dedupeKey: `community_post_approved:${postId}`,
      });
    }

    // The post now appears in the community feed, so members learn about it too.
    await notifyPublishedPost(communityId, postId, header.authorId ?? actorId, [actorId]);

    return this.getPost(communityId, actorId, postId);
  },

  async rejectPost(
    communityId: string,
    actorId: string,
    postId: string,
    input: RejectCommunityPostInput,
  ): Promise<CommunityPostDto> {
    const community = await ensureCommunity(communityId, actorId);
    await requireModerator(communityId, actorId);

    if (!community.requiresPostApproval) {
      throw conflict('This community does not require post approval.', 'APPROVAL_NOT_REQUIRED');
    }

    const header = await getPostHeader(communityId, postId);

    if (header.authorId === actorId) {
      throw forbidden('You cannot reject your own post.', 'SELF_MODERATION');
    }

    if (header.status !== 'PENDING') {
      throw conflict('Only pending posts can be rejected.', 'POST_NOT_PENDING');
    }

    await communitiesRepository.setPostStatus(postId, 'REJECTED', {
      reviewedById: actorId,
      rejectionReason: input.reason,
    });
    await communitiesRepository.createModerationLog(
      communityId,
      actorId,
      'COMMUNITY_POST_REJECTED',
      { postId, reason: input.reason },
    );

    if (header.authorId && header.authorId !== actorId) {
      await notificationsService.notify({
        userId: header.authorId,
        type: 'COMMUNITY_POST_REJECTED',
        actorId,
        referenceType: 'COMMUNITY',
        referenceId: communityId,
        dedupeKey: `community_post_rejected:${postId}`,
      });
    }

    return this.getPost(communityId, actorId, postId);
  },

  async vote(
    communityId: string,
    userId: string,
    postId: string,
    vote: 'UPVOTE' | 'DOWNVOTE',
  ): Promise<CommunityPostStatsDto> {
    const post = await getPublishedPost(communityId, postId);
    await requireActiveMember(communityId, userId);

    const stats = await communitiesRepository.upsertVote(postId, userId, vote);

    if (post.authorId && post.authorId !== userId) {
      await notificationsService.notify({
        userId: post.authorId,
        type: vote === 'UPVOTE' ? 'COMMUNITY_POST_UPVOTE' : 'COMMUNITY_POST_DOWNVOTE',
        actorId: userId,
        referenceType: 'COMMUNITY',
        referenceId: communityId,
        dedupeKey: `community_post_vote:${postId}:${userId}:${vote}`,
      });
    }

    return stats;
  },

  async removeVote(
    communityId: string,
    userId: string,
    postId: string,
  ): Promise<CommunityPostStatsDto> {
    await getPublishedPost(communityId, postId);
    await requireActiveMember(communityId, userId);

    return communitiesRepository.removeVote(postId, userId);
  },

  async listComments(
    communityId: string,
    viewerId: string,
    postId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedCommunityPostComments> {
    await ensureCommunity(communityId, viewerId);
    await getPublishedPost(communityId, postId);

    return communitiesRepository.findComments(postId, page, limit);
  },

  async createComment(
    communityId: string,
    userId: string,
    postId: string,
    input: CreateCommunityCommentInput,
  ): Promise<CommunityPostCommentDto> {
    const post = await getPublishedPost(communityId, postId);
    await requireActiveMember(communityId, userId);

    let parentAuthorId: string | null = null;

    if (input.parentCommentId) {
      const parent = await communitiesRepository.findComment(input.parentCommentId);

      if (!parent || parent.deletedAt || parent.postId !== postId) {
        throw new HttpError(
          400,
          'The parent comment does not belong to this post.',
          'INVALID_PARENT_COMMENT',
        );
      }

      parentAuthorId = parent.userId;
    }

    const comment = await communitiesRepository.createComment(
      postId,
      userId,
      input.content,
      input.parentCommentId,
    );

    const recipientIds = new Set(
      [post.authorId, parentAuthorId].filter(
        (recipientId): recipientId is string => Boolean(recipientId) && recipientId !== userId,
      ),
    );

    await notificationsService.notifyMany(
      [...recipientIds].map((recipientId) => ({
        userId: recipientId,
        type: 'COMMUNITY_POST_COMMENT' as const,
        actorId: userId,
        referenceType: 'COMMUNITY',
        referenceId: communityId,
        dedupeKey: `community_post_comment:${comment.id}:${recipientId}`,
      })),
    );

    return comment;
  },

  async updateComment(
    communityId: string,
    userId: string,
    postId: string,
    commentId: string,
    input: UpdateCommunityCommentInput,
  ): Promise<CommunityPostCommentDto> {
    await ensureCommunity(communityId, userId);
    await getPublishedPost(communityId, postId);

    const comment = await communitiesRepository.findComment(commentId);

    if (!comment || comment.deletedAt || comment.postId !== postId) {
      throw notFound('Comment not found.', 'COMMENT_NOT_FOUND');
    }

    if (comment.userId !== userId) {
      throw forbidden('You can only edit your own comments.', 'COMMENT_FORBIDDEN');
    }

    return communitiesRepository.updateComment(commentId, input.content);
  },

  async deleteComment(
    communityId: string,
    userId: string,
    postId: string,
    commentId: string,
  ): Promise<void> {
    await ensureCommunity(communityId, userId);

    const comment = await communitiesRepository.findComment(commentId);

    if (!comment || comment.deletedAt || comment.postId !== postId) {
      throw notFound('Comment not found.', 'COMMENT_NOT_FOUND');
    }

    if (comment.userId !== userId) {
      throw forbidden('You can only delete your own comments.', 'COMMENT_FORBIDDEN');
    }

    await communitiesRepository.softDeleteComment(commentId);
  },

  async inviteToCommunity(
    communityId: string,
    inviterId: string,
    inviteeId: string,
  ): Promise<CommunityInvitationDto> {
    await ensureCommunity(communityId, inviterId);
    const membership = await requireActiveMember(communityId, inviterId);

    if (!isAdministrator(membership.role)) {
      throw forbidden('Only owners and admins can invite members.', 'INVITE_FORBIDDEN');
    }

    if (inviterId === inviteeId) {
      throw forbidden('You cannot invite yourself.', 'INVITATION_SELF');
    }

    const invitee = await usersRepository.findIdentityById(inviteeId);

    if (!invitee || invitee.accountStatus !== 'ACTIVE') {
      throw notFound('User not found.', 'USER_NOT_FOUND');
    }

    const areFriends = await friendsRepository.areFriends(inviterId, inviteeId);

    if (!areFriends) {
      throw forbidden('You can only invite your friends.', 'INVITATION_NOT_FRIEND');
    }

    const existingMember = await communitiesRepository.findMembership(communityId, inviteeId);

    if (existingMember?.status === 'BANNED') {
      throw forbidden('This user is banned from this community.', 'MEMBERSHIP_BANNED');
    }

    if (existingMember) {
      throw conflict('This user is already a member.', 'ALREADY_MEMBER');
    }

    const pending = await communitiesRepository.findPendingInvitation(communityId, inviteeId);

    if (pending) {
      throw conflict('This user already has a pending invitation.', 'INVITATION_ALREADY_EXISTS');
    }

    const invitation = await communitiesRepository.createInvitation(
      communityId,
      inviterId,
      inviteeId,
    );

    await notificationsService.notify({
      userId: inviteeId,
      type: 'COMMUNITY_INVITATION',
      actorId: inviterId,
      referenceType: 'COMMUNITY',
      referenceId: communityId,
      dedupeKey: `community_invitation:${invitation.id}`,
    });

    return invitation;
  },

  async listReceivedInvitations(
    userId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedCommunityInvitations> {
    return communitiesRepository.findReceivedInvitations(userId, page, limit);
  },

  async listCommunityInvitations(
    communityId: string,
    viewerId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedCommunityInvitations> {
    await requireAdministrator(communityId, viewerId);
    return communitiesRepository.findInvitationPage(communityId, page, limit);
  },

  async acceptInvitation(invitationId: string, userId: string): Promise<CommunityDto> {
    const invitation = await communitiesRepository.findInvitationHeader(invitationId);

    if (!invitation) {
      throw notFound('Invitation not found.', 'INVITATION_NOT_FOUND');
    }

    if (invitation.inviteeId !== userId) {
      throw forbidden('This invitation is for another user.', 'INVITATION_FORBIDDEN');
    }

    if (invitation.status !== 'PENDING') {
      throw conflict('This invitation has already been answered.', 'INVITATION_NOT_PENDING');
    }

    const membership = await communitiesRepository.findMembership(invitation.communityId, userId);

    if (membership?.status === 'BANNED') {
      throw forbidden('You are banned from this community.', 'MEMBERSHIP_BANNED');
    }

    const joinedCommunityId = await communitiesRepository.acceptInvitation(invitationId);

    if (!joinedCommunityId) {
      throw conflict('This invitation has already been answered.', 'INVITATION_NOT_PENDING');
    }

    return ensureCommunity(joinedCommunityId, userId);
  },

  async declineInvitation(invitationId: string, userId: string): Promise<CommunityInvitationDto> {
    const invitation = await communitiesRepository.findInvitationHeader(invitationId);

    if (!invitation) {
      throw notFound('Invitation not found.', 'INVITATION_NOT_FOUND');
    }

    if (invitation.inviteeId !== userId) {
      throw forbidden('This invitation is for another user.', 'INVITATION_FORBIDDEN');
    }

    if (invitation.status !== 'PENDING') {
      throw conflict('This invitation has already been answered.', 'INVITATION_NOT_PENDING');
    }

    await communitiesRepository.respondToInvitation(invitationId, 'DECLINED');

    const declined = await communitiesRepository.findInvitationDto(invitationId);

    if (!declined) {
      throw notFound('Invitation not found.', 'INVITATION_NOT_FOUND');
    }

    return declined;
  },

  async cancelInvitation(invitationId: string, inviterId: string): Promise<void> {
    const invitation = await communitiesRepository.findInvitationHeader(invitationId);

    if (!invitation) {
      throw notFound('Invitation not found.', 'INVITATION_NOT_FOUND');
    }

    if (invitation.inviterId !== inviterId) {
      throw forbidden('Only the inviter can cancel this invitation.', 'INVITATION_FORBIDDEN');
    }

    if (invitation.status !== 'PENDING') {
      throw conflict('This invitation has already been answered.', 'INVITATION_NOT_PENDING');
    }

    await communitiesRepository.respondToInvitation(invitationId, 'CANCELLED', inviterId);
  },
};

export type CommunityRouteParams = CommunityMemberParamsInput & CommunityPostParamsInput;
export type CommunityCommentRouteParams = CommunityCommentParamsInput;
