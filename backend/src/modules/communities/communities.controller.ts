import type { Request, Response } from 'express';

import { HttpError } from '../../shared/errors/http-error';
import { asyncHandler } from '../../shared/utils/async-handler';
import { sendSuccess } from '../../shared/utils/response';
import type { AuthenticatedContext } from '../auth/auth.types';
import { communitiesService } from './communities.service';
import type {
  CommunityCommentParamsInput,
  CommunityIdParamsInput,
  CommunityInvitationParamsInput,
  InviteToCommunityInput,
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

function authenticatedUserId(res: Response): string {
  return (res.locals.auth as AuthenticatedContext).userId;
}

function body<T>(res: Response): T {
  return res.locals.body as T;
}

function params<T>(res: Response): T {
  return res.locals.params as T;
}

function query<T>(res: Response): T {
  return res.locals.query as T;
}

export const createCommunity = asyncHandler(async (_req, res) => {
  const input = body<CreateCommunityInput>(res);
  const userId = authenticatedUserId(res);

  sendSuccess(res, await communitiesService.createCommunity(userId, input), 201);
});

export const listCommunities = asyncHandler(async (_req, res) => {
  const userId = authenticatedUserId(res);
  const input = query<CommunityQueryInput>(res);

  sendSuccess(res, await communitiesService.listCommunities(userId, input));
});

export const getCommunity = asyncHandler(async (_req, res) => {
  const { communityId } = params<CommunityIdParamsInput>(res);
  const userId = authenticatedUserId(res);

  sendSuccess(res, await communitiesService.getCommunity(communityId, userId));
});

export const joinCommunity = asyncHandler(async (_req, res) => {
  const { communityId } = params<CommunityIdParamsInput>(res);
  const userId = authenticatedUserId(res);

  sendSuccess(res, await communitiesService.joinCommunity(communityId, userId));
});

export const uploadCommunityCover = asyncHandler(async (req: Request, res) => {
  const { communityId } = params<CommunityIdParamsInput>(res);
  const userId = authenticatedUserId(res);
  const file = req.file;

  if (!file) {
    throw new HttpError(400, 'Choose an image to upload.', 'IMAGE_REQUIRED');
  }

  sendSuccess(
    res,
    await communitiesService.uploadCover(communityId, userId, {
      buffer: file.buffer,
      mimeType: file.mimetype,
      filename: file.originalname,
    }),
  );
});

export const listJoinRequests = asyncHandler(async (_req, res) => {
  const { communityId } = params<CommunityIdParamsInput>(res);
  const userId = authenticatedUserId(res);
  const { page, limit } = query<{ page: number; limit: number }>(res);

  sendSuccess(res, await communitiesService.listJoinRequests(communityId, userId, page, limit));
});

export const approveJoinRequest = asyncHandler(async (_req, res) => {
  const { communityId, userId: memberId } = params<CommunityMemberParamsInput>(res);
  const actorId = authenticatedUserId(res);

  sendSuccess(res, await communitiesService.approveJoinRequest(communityId, actorId, memberId));
});

export const rejectJoinRequest = asyncHandler(async (_req, res) => {
  const { communityId, userId: memberId } = params<CommunityMemberParamsInput>(res);
  const actorId = authenticatedUserId(res);

  await communitiesService.rejectJoinRequest(communityId, actorId, memberId);
  res.status(204).send();
});

export const listCommunityMembers = asyncHandler(async (_req, res) => {
  const { communityId } = params<CommunityIdParamsInput>(res);
  const userId = authenticatedUserId(res);
  const { page, limit } = query<{ page: number; limit: number }>(res);

  sendSuccess(res, await communitiesService.listMembers(communityId, userId, page, limit));
});

export const updateMemberRole = asyncHandler(async (_req, res) => {
  const { communityId, userId: targetUserId } = params<CommunityMemberParamsInput>(res);
  const actorId = authenticatedUserId(res);
  const input = body<UpdateMemberRoleInput>(res);

  sendSuccess(
    res,
    await communitiesService.updateMemberRole(communityId, actorId, targetUserId, input),
  );
});

export const updateMemberStatus = asyncHandler(async (_req, res) => {
  const { communityId, userId: targetUserId } = params<CommunityMemberParamsInput>(res);
  const actorId = authenticatedUserId(res);
  const input = body<UpdateMemberStatusInput>(res);

  sendSuccess(
    res,
    await communitiesService.setMemberStatus(communityId, actorId, targetUserId, input),
  );
});

export const createCommunityPost = asyncHandler(async (_req, res) => {
  const { communityId } = params<CommunityIdParamsInput>(res);
  const userId = authenticatedUserId(res);
  const input = body<CreateCommunityPostInput>(res);

  sendSuccess(res, await communitiesService.createPost(communityId, userId, input), 201);
});

export const listCommunityPosts = asyncHandler(async (_req, res) => {
  const { communityId } = params<CommunityIdParamsInput>(res);
  const userId = authenticatedUserId(res);
  const { page, limit } = query<{ page: number; limit: number }>(res);

  sendSuccess(res, await communitiesService.listPosts(communityId, userId, page, limit));
});

export const listPendingCommunityPosts = asyncHandler(async (_req, res) => {
  const { communityId } = params<CommunityIdParamsInput>(res);
  const userId = authenticatedUserId(res);
  const { page, limit } = query<{ page: number; limit: number }>(res);

  sendSuccess(res, await communitiesService.listPendingPosts(communityId, userId, page, limit));
});

export const getCommunityPost = asyncHandler(async (_req, res) => {
  const { communityId, postId } = params<CommunityPostParamsInput>(res);
  const userId = authenticatedUserId(res);

  sendSuccess(res, await communitiesService.getPost(communityId, userId, postId));
});

export const updateCommunityPost = asyncHandler(async (_req, res) => {
  const { communityId, postId } = params<CommunityPostParamsInput>(res);
  const userId = authenticatedUserId(res);
  const input = body<UpdateCommunityPostInput>(res);

  sendSuccess(res, await communitiesService.updatePost(communityId, userId, postId, input));
});

export const deleteCommunityPost = asyncHandler(async (_req, res) => {
  const { communityId, postId } = params<CommunityPostParamsInput>(res);
  const userId = authenticatedUserId(res);

  await communitiesService.deletePost(communityId, userId, postId);
  sendSuccess(res, { removed: true });
});

export const approveCommunityPost = asyncHandler(async (_req, res) => {
  const { communityId, postId } = params<CommunityPostParamsInput>(res);
  const userId = authenticatedUserId(res);

  sendSuccess(res, await communitiesService.approvePost(communityId, userId, postId));
});

export const rejectCommunityPost = asyncHandler(async (_req, res) => {
  const { communityId, postId } = params<CommunityPostParamsInput>(res);
  const userId = authenticatedUserId(res);
  const input = body<RejectCommunityPostInput>(res);

  sendSuccess(res, await communitiesService.rejectPost(communityId, userId, postId, input));
});

export const voteOnCommunityPost = asyncHandler(async (_req, res) => {
  const { communityId, postId } = params<CommunityPostParamsInput>(res);
  const userId = authenticatedUserId(res);
  const input = body<{ vote: 'UPVOTE' | 'DOWNVOTE' }>(res);

  sendSuccess(res, await communitiesService.vote(communityId, userId, postId, input.vote));
});

export const removeCommunityPostVote = asyncHandler(async (_req, res) => {
  const { communityId, postId } = params<CommunityPostParamsInput>(res);
  const userId = authenticatedUserId(res);

  sendSuccess(res, await communitiesService.removeVote(communityId, userId, postId));
});

export const listCommunityPostComments = asyncHandler(async (_req, res) => {
  const { communityId, postId } = params<CommunityPostParamsInput>(res);
  const userId = authenticatedUserId(res);
  const { page, limit } = query<{ page: number; limit: number }>(res);

  sendSuccess(res, await communitiesService.listComments(communityId, userId, postId, page, limit));
});

export const createCommunityPostComment = asyncHandler(async (_req, res) => {
  const { communityId, postId } = params<CommunityPostParamsInput>(res);
  const userId = authenticatedUserId(res);
  const input = body<CreateCommunityCommentInput>(res);

  sendSuccess(res, await communitiesService.createComment(communityId, userId, postId, input), 201);
});

export const updateCommunityPostComment = asyncHandler(async (_req, res) => {
  const { communityId, postId, commentId } = params<CommunityCommentParamsInput>(res);
  const userId = authenticatedUserId(res);
  const input = body<UpdateCommunityCommentInput>(res);

  sendSuccess(
    res,
    await communitiesService.updateComment(communityId, userId, postId, commentId, input),
  );
});

export const deleteCommunityPostComment = asyncHandler(async (_req, res) => {
  const { communityId, postId, commentId } = params<CommunityCommentParamsInput>(res);
  const userId = authenticatedUserId(res);

  await communitiesService.deleteComment(communityId, userId, postId, commentId);
  res.status(204).send();
});

export const inviteToCommunity = asyncHandler(async (_req, res) => {
  const { communityId } = params<CommunityIdParamsInput>(res);
  const inviterId = authenticatedUserId(res);
  const { inviteeId } = body<InviteToCommunityInput>(res);

  sendSuccess(
    res,
    await communitiesService.inviteToCommunity(communityId, inviterId, inviteeId),
    201,
  );
});

export const listReceivedInvitations = asyncHandler(async (_req, res) => {
  const userId = authenticatedUserId(res);
  const { page, limit } = query<{ page: number; limit: number }>(res);

  sendSuccess(res, await communitiesService.listReceivedInvitations(userId, page, limit));
});

export const listCommunityInvitations = asyncHandler(async (_req, res) => {
  const { communityId } = params<CommunityIdParamsInput>(res);
  const userId = authenticatedUserId(res);
  const { page, limit } = query<{ page: number; limit: number }>(res);

  sendSuccess(
    res,
    await communitiesService.listCommunityInvitations(communityId, userId, page, limit),
  );
});

export const acceptCommunityInvitation = asyncHandler(async (_req, res) => {
  const { invitationId } = params<CommunityInvitationParamsInput>(res);
  const userId = authenticatedUserId(res);

  sendSuccess(res, await communitiesService.acceptInvitation(invitationId, userId));
});

export const declineCommunityInvitation = asyncHandler(async (_req, res) => {
  const { invitationId } = params<CommunityInvitationParamsInput>(res);
  const userId = authenticatedUserId(res);

  sendSuccess(res, await communitiesService.declineInvitation(invitationId, userId));
});

export const cancelCommunityInvitation = asyncHandler(async (_req, res) => {
  const { invitationId } = params<CommunityInvitationParamsInput>(res);
  const userId = authenticatedUserId(res);

  await communitiesService.cancelInvitation(invitationId, userId);
  res.status(204).send();
});
