import { File } from "expo-file-system";

import { request } from "../../../lib/api/client";
import type {
  Community,
  CommunityImageAsset,
  CommunityInvitation,
  CommunityMember,
  CommunityPost,
  CommunityPostComment,
  CommunityPostStats,
  CommunityVote,
  CreateCommunityInput,
  CreateCommunityPostInput,
  PaginatedCommunities,
  PaginatedCommunityInvitations,
  PaginatedCommunityMembers,
  PaginatedCommunityPostComments,
  PaginatedCommunityPosts,
} from "../types/communities";

/** API calls for communities and community posts. No UI or cache logic lives here. */
export const communitiesService = {
  listCommunities(
    query: {
      search?: string;
      page?: number;
      limit?: number;
    } = {},
  ): Promise<PaginatedCommunities> {
    return request<PaginatedCommunities>("/communities", {
      query: { ...query },
    });
  },

  getCommunity(communityId: string): Promise<Community> {
    return request<Community>(
      `/communities/${encodeURIComponent(communityId)}`,
    );
  },

  createCommunity(input: CreateCommunityInput): Promise<Community> {
    return request<Community>("/communities", { method: "POST", body: input });
  },

  uploadCover(
    communityId: string,
    asset: CommunityImageAsset,
  ): Promise<Community> {
    const form = new FormData();
    // Expo's fetch only serializes strings, Blobs, and expo-file-system files;
    // React Native's `{ uri, name, type }` part is rejected.
    form.append("cover", new File(asset.uri));

    return request<Community>(
      `/communities/${encodeURIComponent(communityId)}/cover`,
      { method: "POST", form },
    );
  },

  joinCommunity(communityId: string): Promise<Community> {
    return request<Community>(
      `/communities/${encodeURIComponent(communityId)}/join`,
      { method: "POST" },
    );
  },

  listMembers(
    communityId: string,
    query: { page?: number; limit?: number } = {},
  ): Promise<PaginatedCommunityMembers> {
    return request<PaginatedCommunityMembers>(
      `/communities/${encodeURIComponent(communityId)}/members`,
      { query: { ...query } },
    );
  },

  listPosts(
    communityId: string,
    query: { page?: number; limit?: number } = {},
  ): Promise<PaginatedCommunityPosts> {
    return request<PaginatedCommunityPosts>(
      `/communities/${encodeURIComponent(communityId)}/posts`,
      { query: { ...query } },
    );
  },

  listPendingPosts(
    communityId: string,
    query: { page?: number; limit?: number } = {},
  ): Promise<PaginatedCommunityPosts> {
    return request<PaginatedCommunityPosts>(
      `/communities/${encodeURIComponent(communityId)}/posts/pending`,
      { query: { ...query } },
    );
  },

  getPost(communityId: string, postId: string): Promise<CommunityPost> {
    return request<CommunityPost>(
      `/communities/${encodeURIComponent(communityId)}/posts/${encodeURIComponent(
        postId,
      )}`,
    );
  },

  createPost(
    communityId: string,
    input: CreateCommunityPostInput,
  ): Promise<CommunityPost> {
    return request<CommunityPost>(
      `/communities/${encodeURIComponent(communityId)}/posts`,
      { method: "POST", body: input },
    );
  },

  approvePost(communityId: string, postId: string): Promise<CommunityPost> {
    return request<CommunityPost>(
      `/communities/${encodeURIComponent(communityId)}/posts/${encodeURIComponent(
        postId,
      )}/approve`,
      { method: "POST" },
    );
  },

  rejectPost(
    communityId: string,
    postId: string,
    reason?: string,
  ): Promise<CommunityPost> {
    return request<CommunityPost>(
      `/communities/${encodeURIComponent(communityId)}/posts/${encodeURIComponent(
        postId,
      )}/reject`,
      { method: "POST", body: reason ? { reason } : {} },
    );
  },

  vote(
    communityId: string,
    postId: string,
    vote: CommunityVote,
  ): Promise<CommunityPostStats> {
    return request<CommunityPostStats>(
      `/communities/${encodeURIComponent(communityId)}/posts/${encodeURIComponent(
        postId,
      )}/vote`,
      { method: "POST", body: { vote } },
    );
  },

  listJoinRequests(
    communityId: string,
    query: { page?: number; limit?: number } = {},
  ): Promise<PaginatedCommunityMembers> {
    return request<PaginatedCommunityMembers>(
      `/communities/${encodeURIComponent(communityId)}/join-requests`,
      { query: { ...query } },
    );
  },

  approveJoinRequest(
    communityId: string,
    userId: string,
  ): Promise<CommunityMember> {
    return request<CommunityMember>(
      `/communities/${encodeURIComponent(
        communityId,
      )}/join-requests/${encodeURIComponent(userId)}/approve`,
      { method: "POST" },
    );
  },

  rejectJoinRequest(communityId: string, userId: string): Promise<void> {
    return request<void>(
      `/communities/${encodeURIComponent(
        communityId,
      )}/join-requests/${encodeURIComponent(userId)}/reject`,
      { method: "POST" },
    );
  },

  deletePost(
    communityId: string,
    postId: string,
  ): Promise<{ removed: boolean }> {
    return request<{ removed: boolean }>(
      `/communities/${encodeURIComponent(communityId)}/posts/${encodeURIComponent(
        postId,
      )}`,
      { method: "DELETE" },
    );
  },

  inviteToCommunity(
    communityId: string,
    inviteeId: string,
  ): Promise<CommunityInvitation> {
    return request<CommunityInvitation>(
      `/communities/${encodeURIComponent(communityId)}/invitations`,
      { method: "POST", body: { inviteeId } },
    );
  },

  listReceivedInvitations(
    query: { page?: number; limit?: number } = {},
  ): Promise<PaginatedCommunityInvitations> {
    return request<PaginatedCommunityInvitations>(
      "/communities/invitations/received",
      { query: { ...query } },
    );
  },

  listCommunityInvitations(
    communityId: string,
    query: { page?: number; limit?: number } = {},
  ): Promise<PaginatedCommunityInvitations> {
    return request<PaginatedCommunityInvitations>(
      `/communities/${encodeURIComponent(communityId)}/invitations`,
      { query: { ...query } },
    );
  },

  cancelInvitation(invitationId: string): Promise<void> {
    return request<void>(
      `/communities/invitations/${encodeURIComponent(invitationId)}`,
      { method: "DELETE" },
    );
  },

  acceptInvitation(invitationId: string): Promise<Community> {
    return request<Community>(
      `/communities/invitations/${encodeURIComponent(invitationId)}/accept`,
      { method: "POST" },
    );
  },

  declineInvitation(invitationId: string): Promise<CommunityInvitation> {
    return request<CommunityInvitation>(
      `/communities/invitations/${encodeURIComponent(invitationId)}/decline`,
      { method: "POST" },
    );
  },

  removeVote(communityId: string, postId: string): Promise<CommunityPostStats> {
    return request<CommunityPostStats>(
      `/communities/${encodeURIComponent(communityId)}/posts/${encodeURIComponent(
        postId,
      )}/vote`,
      { method: "DELETE" },
    );
  },

  listPostComments(
    communityId: string,
    postId: string,
    query: { page?: number; limit?: number } = {},
    signal?: AbortSignal,
  ): Promise<PaginatedCommunityPostComments> {
    return request<PaginatedCommunityPostComments>(
      `/communities/${encodeURIComponent(communityId)}/posts/${encodeURIComponent(
        postId,
      )}/comments`,
      { query: { ...query }, signal },
    );
  },

  createPostComment(
    communityId: string,
    postId: string,
    input: { content: string; parentCommentId?: string },
  ): Promise<CommunityPostComment> {
    return request<CommunityPostComment>(
      `/communities/${encodeURIComponent(communityId)}/posts/${encodeURIComponent(
        postId,
      )}/comments`,
      { method: "POST", body: input },
    );
  },

  updatePostComment(
    communityId: string,
    postId: string,
    commentId: string,
    content: string,
  ): Promise<CommunityPostComment> {
    return request<CommunityPostComment>(
      `/communities/${encodeURIComponent(communityId)}/posts/${encodeURIComponent(
        postId,
      )}/comments/${encodeURIComponent(commentId)}`,
      { method: "PATCH", body: { content } },
    );
  },

  deletePostComment(
    communityId: string,
    postId: string,
    commentId: string,
  ): Promise<void> {
    return request<void>(
      `/communities/${encodeURIComponent(communityId)}/posts/${encodeURIComponent(
        postId,
      )}/comments/${encodeURIComponent(commentId)}`,
      { method: "DELETE" },
    );
  },
};
