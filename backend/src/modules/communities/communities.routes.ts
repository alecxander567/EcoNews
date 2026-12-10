import { Router } from 'express';

import { authenticate } from '../auth/auth.middleware';
import { createImageUploadMiddleware } from '../../shared/middleware/image-upload.middleware';
import { communityWriteRateLimiter } from '../../shared/middleware/rate-limit.middleware';
import { validate } from '../../shared/middleware/validate.middleware';
import {
  acceptCommunityInvitation,
  approveCommunityPost,
  approveJoinRequest,
  cancelCommunityInvitation,
  createCommunity,
  createCommunityPost,
  createCommunityPostComment,
  declineCommunityInvitation,
  deleteCommunityPost,
  deleteCommunityPostComment,
  getCommunity,
  getCommunityPost,
  inviteToCommunity,
  joinCommunity,
  listCommunities,
  listCommunityMembers,
  listJoinRequests,
  listReceivedInvitations,
  listCommunityInvitations,
  listCommunityPostComments,
  listCommunityPosts,
  listPendingCommunityPosts,
  rejectCommunityPost,
  rejectJoinRequest,
  removeCommunityPostVote,
  updateCommunityPost,
  updateCommunityPostComment,
  updateMemberRole,
  updateMemberStatus,
  uploadCommunityCover,
  voteOnCommunityPost,
} from './communities.controller';
import {
  communityCommentParamsSchema,
  communityIdParamsSchema,
  communityInvitationParamsSchema,
  communityMemberParamsSchema,
  communityPostParamsSchema,
  communityPostVoteSchema,
  communityQuerySchema,
  createCommunityCommentSchema,
  createCommunityPostSchema,
  createCommunitySchema,
  inviteToCommunitySchema,
  rejectCommunityPostSchema,
  updateCommunityCommentSchema,
  updateCommunityPostSchema,
  updateMemberRoleSchema,
  updateMemberStatusSchema,
} from './communities.validation';

const paginationQuerySchema = communityQuerySchema.pick({ page: true, limit: true });

export const communitiesRouter = Router();

communitiesRouter.post(
  '',
  authenticate,
  communityWriteRateLimiter,
  validate(createCommunitySchema, 'body', 'body'),
  createCommunity,
);

communitiesRouter.get(
  '',
  authenticate,
  validate(communityQuerySchema, 'query', 'query'),
  listCommunities,
);

communitiesRouter.get(
  '/invitations/received',
  authenticate,
  validate(paginationQuerySchema, 'query', 'query'),
  listReceivedInvitations,
);

communitiesRouter.post(
  '/invitations/:invitationId/accept',
  authenticate,
  communityWriteRateLimiter,
  validate(communityInvitationParamsSchema, 'params', 'params'),
  acceptCommunityInvitation,
);

communitiesRouter.post(
  '/invitations/:invitationId/decline',
  authenticate,
  communityWriteRateLimiter,
  validate(communityInvitationParamsSchema, 'params', 'params'),
  declineCommunityInvitation,
);

communitiesRouter.delete(
  '/invitations/:invitationId',
  authenticate,
  communityWriteRateLimiter,
  validate(communityInvitationParamsSchema, 'params', 'params'),
  cancelCommunityInvitation,
);

communitiesRouter.post(
  '/:communityId/invitations',
  authenticate,
  communityWriteRateLimiter,
  validate(communityIdParamsSchema, 'params', 'params'),
  validate(inviteToCommunitySchema, 'body', 'body'),
  inviteToCommunity,
);

communitiesRouter.get(
  '/:communityId/invitations',
  authenticate,
  validate(communityIdParamsSchema, 'params', 'params'),
  validate(paginationQuerySchema, 'query', 'query'),
  listCommunityInvitations,
);

communitiesRouter.get(
  '/:communityId',
  authenticate,
  validate(communityIdParamsSchema, 'params', 'params'),
  getCommunity,
);

communitiesRouter.post(
  '/:communityId/join',
  authenticate,
  communityWriteRateLimiter,
  validate(communityIdParamsSchema, 'params', 'params'),
  joinCommunity,
);

communitiesRouter.post(
  '/:communityId/cover',
  authenticate,
  communityWriteRateLimiter,
  validate(communityIdParamsSchema, 'params', 'params'),
  createImageUploadMiddleware('cover'),
  uploadCommunityCover,
);

communitiesRouter.get(
  '/:communityId/join-requests',
  authenticate,
  validate(communityIdParamsSchema, 'params', 'params'),
  validate(paginationQuerySchema, 'query', 'query'),
  listJoinRequests,
);

communitiesRouter.post(
  '/:communityId/join-requests/:userId/approve',
  authenticate,
  communityWriteRateLimiter,
  validate(communityMemberParamsSchema, 'params', 'params'),
  approveJoinRequest,
);

communitiesRouter.post(
  '/:communityId/join-requests/:userId/reject',
  authenticate,
  communityWriteRateLimiter,
  validate(communityMemberParamsSchema, 'params', 'params'),
  rejectJoinRequest,
);

communitiesRouter.get(
  '/:communityId/members',
  authenticate,
  validate(communityIdParamsSchema, 'params', 'params'),
  validate(paginationQuerySchema, 'query', 'query'),
  listCommunityMembers,
);

communitiesRouter.patch(
  '/:communityId/members/:userId/role',
  authenticate,
  communityWriteRateLimiter,
  validate(communityMemberParamsSchema, 'params', 'params'),
  validate(updateMemberRoleSchema, 'body', 'body'),
  updateMemberRole,
);

communitiesRouter.patch(
  '/:communityId/members/:userId/status',
  authenticate,
  communityWriteRateLimiter,
  validate(communityMemberParamsSchema, 'params', 'params'),
  validate(updateMemberStatusSchema, 'body', 'body'),
  updateMemberStatus,
);

communitiesRouter.post(
  '/:communityId/posts',
  authenticate,
  communityWriteRateLimiter,
  validate(communityIdParamsSchema, 'params', 'params'),
  validate(createCommunityPostSchema, 'body', 'body'),
  createCommunityPost,
);

communitiesRouter.get(
  '/:communityId/posts',
  authenticate,
  validate(communityIdParamsSchema, 'params', 'params'),
  validate(paginationQuerySchema, 'query', 'query'),
  listCommunityPosts,
);

communitiesRouter.get(
  '/:communityId/posts/pending',
  authenticate,
  validate(communityIdParamsSchema, 'params', 'params'),
  validate(paginationQuerySchema, 'query', 'query'),
  listPendingCommunityPosts,
);

communitiesRouter.get(
  '/:communityId/posts/:postId',
  authenticate,
  validate(communityPostParamsSchema, 'params', 'params'),
  getCommunityPost,
);

communitiesRouter.patch(
  '/:communityId/posts/:postId',
  authenticate,
  communityWriteRateLimiter,
  validate(communityPostParamsSchema, 'params', 'params'),
  validate(updateCommunityPostSchema, 'body', 'body'),
  updateCommunityPost,
);

communitiesRouter.delete(
  '/:communityId/posts/:postId',
  authenticate,
  communityWriteRateLimiter,
  validate(communityPostParamsSchema, 'params', 'params'),
  deleteCommunityPost,
);

communitiesRouter.post(
  '/:communityId/posts/:postId/approve',
  authenticate,
  communityWriteRateLimiter,
  validate(communityPostParamsSchema, 'params', 'params'),
  approveCommunityPost,
);

communitiesRouter.post(
  '/:communityId/posts/:postId/reject',
  authenticate,
  communityWriteRateLimiter,
  validate(communityPostParamsSchema, 'params', 'params'),
  validate(rejectCommunityPostSchema, 'body', 'body'),
  rejectCommunityPost,
);

communitiesRouter.post(
  '/:communityId/posts/:postId/vote',
  authenticate,
  communityWriteRateLimiter,
  validate(communityPostParamsSchema, 'params', 'params'),
  validate(communityPostVoteSchema, 'body', 'body'),
  voteOnCommunityPost,
);

communitiesRouter.delete(
  '/:communityId/posts/:postId/vote',
  authenticate,
  communityWriteRateLimiter,
  validate(communityPostParamsSchema, 'params', 'params'),
  removeCommunityPostVote,
);

communitiesRouter.get(
  '/:communityId/posts/:postId/comments',
  authenticate,
  validate(communityPostParamsSchema, 'params', 'params'),
  validate(paginationQuerySchema, 'query', 'query'),
  listCommunityPostComments,
);

communitiesRouter.post(
  '/:communityId/posts/:postId/comments',
  authenticate,
  communityWriteRateLimiter,
  validate(communityPostParamsSchema, 'params', 'params'),
  validate(createCommunityCommentSchema, 'body', 'body'),
  createCommunityPostComment,
);

communitiesRouter.patch(
  '/:communityId/posts/:postId/comments/:commentId',
  authenticate,
  communityWriteRateLimiter,
  validate(communityCommentParamsSchema, 'params', 'params'),
  validate(updateCommunityCommentSchema, 'body', 'body'),
  updateCommunityPostComment,
);

communitiesRouter.delete(
  '/:communityId/posts/:postId/comments/:commentId',
  authenticate,
  communityWriteRateLimiter,
  validate(communityCommentParamsSchema, 'params', 'params'),
  deleteCommunityPostComment,
);
