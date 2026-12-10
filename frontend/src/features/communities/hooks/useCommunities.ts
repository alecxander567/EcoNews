import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { communitiesService } from "../services/communities.service";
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
} from "../types/communities";

const communitiesKey = ["communities"] as const;
const communityKey = (communityId: string) =>
  ["communities", communityId] as const;
const membersKey = (communityId: string) =>
  ["communities", communityId, "members"] as const;
const postsKey = (communityId: string) =>
  ["communities", communityId, "posts"] as const;
const postKey = (communityId: string, postId: string) =>
  ["communities", communityId, "posts", postId] as const;
const postCommentsKey = (communityId: string, postId: string) =>
  ["communities", communityId, "posts", postId, "comments"] as const;
const pendingKey = (communityId: string) =>
  ["communities", communityId, "pending"] as const;
const invitationsReceivedKey = ["community-invitations", "received"] as const;
const communityInvitationsKey = (communityId: string) =>
  ["communities", communityId, "invitations"] as const;
const joinRequestsKey = (communityId: string) =>
  ["communities", communityId, "join-requests"] as const;

/** Lists and searches communities, including the viewer's membership. */
export function useCommunities(search: string) {
  const trimmed = search.trim();

  return useQuery({
    queryKey: [...communitiesKey, trimmed],
    queryFn: () =>
      communitiesService.listCommunities({
        ...(trimmed ? { search: trimmed } : {}),
        page: 1,
        limit: 25,
      }),
  });
}

/** Loads one community and its viewer membership. */
export function useCommunity(communityId: string | null) {
  return useQuery({
    queryKey: communityKey(communityId ?? ""),
    queryFn: () => communitiesService.getCommunity(communityId!),
    enabled: !!communityId,
  });
}

/** Loads a community's member list. */
export function useCommunityMembers(communityId: string | null) {
  return useQuery({
    queryKey: membersKey(communityId ?? ""),
    queryFn: () =>
      communitiesService.listMembers(communityId!, { page: 1, limit: 50 }),
    enabled: !!communityId,
  });
}

/** Loads published community posts. */
export function useCommunityPosts(communityId: string | null) {
  return useQuery({
    queryKey: postsKey(communityId ?? ""),
    queryFn: () =>
      communitiesService.listPosts(communityId!, { page: 1, limit: 25 }),
    enabled: !!communityId,
  });
}

/** Loads one post, including pending/rejected detail for its author or moderators. */
export function useCommunityPost(
  communityId: string | null,
  postId: string | null,
) {
  return useQuery({
    queryKey: postKey(communityId ?? "", postId ?? ""),
    queryFn: () => communitiesService.getPost(communityId!, postId!),
    enabled: !!communityId && !!postId,
  });
}

/** Loads the paginated comment thread for one post. */
export function useCommunityPostComments(
  communityId: string | null,
  postId: string | null,
  limit = 20,
  enabled = true,
) {
  const query = useInfiniteQuery({
    queryKey: [...postCommentsKey(communityId ?? "", postId ?? ""), limit],
    queryFn: ({ pageParam, signal }) =>
      communitiesService.listPostComments(
        communityId!,
        postId!,
        { page: pageParam, limit },
        signal,
      ),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined,
    enabled: !!communityId && !!postId && enabled,
  });

  const comments = query.data?.pages.flatMap((page) => page.items) ?? [];

  return {
    ...query,
    comments,
    total: query.data?.pages[0]?.total ?? 0,
  };
}

/** Loads the pending approval queue for moderators only. */
export function useCommunityPendingPosts(
  communityId: string | null,
  enabled: boolean,
) {
  return useQuery({
    queryKey: pendingKey(communityId ?? ""),
    queryFn: () =>
      communitiesService.listPendingPosts(communityId!, { page: 1, limit: 25 }),
    enabled: !!communityId && enabled,
  });
}

/** Creates a community and refreshes the discovery list. */
export function useCreateCommunity() {
  const queryClient = useQueryClient();

  return useMutation<
    Awaited<ReturnType<typeof communitiesService.createCommunity>>,
    Error,
    CreateCommunityInput
  >({
    mutationFn: (input) => communitiesService.createCommunity(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: communitiesKey });
    },
  });
}

/** Joins a community and refreshes its detail and the discovery list. */
export function useJoinCommunity(communityId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => communitiesService.joinCommunity(communityId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: communityKey(communityId),
      });
      void queryClient.invalidateQueries({ queryKey: communitiesKey });
      void queryClient.invalidateQueries({ queryKey: membersKey(communityId) });
    },
  });
}

/** Uploads a new cover photo and refreshes the cached community. */
export function useUploadCommunityCover(communityId: string) {
  const queryClient = useQueryClient();

  return useMutation<Community, Error, CommunityImageAsset>({
    mutationFn: (asset) => communitiesService.uploadCover(communityId, asset),
    onSuccess: (community) => {
      queryClient.setQueryData(communityKey(communityId), community);
      void queryClient.invalidateQueries({ queryKey: communitiesKey });
    },
  });
}

function invalidatePosts(
  queryClient: ReturnType<typeof useQueryClient>,
  communityId: string,
) {
  void queryClient.invalidateQueries({ queryKey: postsKey(communityId) });
  void queryClient.invalidateQueries({ queryKey: pendingKey(communityId) });
  void queryClient.invalidateQueries({ queryKey: communityKey(communityId) });
}

/** Creates a post; returns the pending or published post. */
export function useCreateCommunityPost(communityId: string) {
  const queryClient = useQueryClient();

  return useMutation<CommunityPost, Error, CreateCommunityPostInput>({
    mutationFn: (input) => communitiesService.createPost(communityId, input),
    onSuccess: () => invalidatePosts(queryClient, communityId),
  });
}

/** Approves a pending post as a moderator. */
export function useApproveCommunityPost(communityId: string) {
  const queryClient = useQueryClient();

  return useMutation<CommunityPost, Error, { postId: string }>({
    mutationFn: ({ postId }) =>
      communitiesService.approvePost(communityId, postId),
    onSuccess: () => invalidatePosts(queryClient, communityId),
  });
}

/** Rejects a pending post as a moderator. */
export function useRejectCommunityPost(communityId: string) {
  const queryClient = useQueryClient();

  return useMutation<CommunityPost, Error, { postId: string; reason?: string }>(
    {
      mutationFn: ({ postId, reason }) =>
        communitiesService.rejectPost(communityId, postId, reason),
      onSuccess: () => invalidatePosts(queryClient, communityId),
    },
  );
}

/** Casts or replaces the viewer's vote on a published post. */
export function useCommunityJoinRequests(communityId: string) {
  return useQuery({
    queryKey: joinRequestsKey(communityId),
    queryFn: () =>
      communitiesService.listJoinRequests(communityId, {
        page: 1,
        limit: 50,
      }),
  });
}

/** Approves or rejects a pending join request as the community owner. */
export function useReviewCommunityJoinRequest(communityId: string) {
  const queryClient = useQueryClient();

  const invalidate = () => {
    void queryClient.invalidateQueries({
      queryKey: joinRequestsKey(communityId),
    });
    void queryClient.invalidateQueries({ queryKey: communityKey(communityId) });
    void queryClient.invalidateQueries({ queryKey: membersKey(communityId) });
  };

  const approve = useMutation<CommunityMember, Error, { userId: string }>({
    mutationFn: ({ userId }) =>
      communitiesService.approveJoinRequest(communityId, userId),
    onSuccess: invalidate,
  });

  const reject = useMutation<void, Error, { userId: string }>({
    mutationFn: ({ userId }) =>
      communitiesService.rejectJoinRequest(communityId, userId),
    onSuccess: invalidate,
  });

  return { approve, reject };
}

export function useReceivedCommunityInvitations() {
  return useQuery({
    queryKey: invitationsReceivedKey,
    queryFn: () =>
      communitiesService.listReceivedInvitations({ page: 1, limit: 20 }),
  });
}

/** Lists the pending invitations an owner or admin sent for one community. */
export function useCommunityInvitations(communityId: string | null) {
  return useQuery({
    queryKey: communityInvitationsKey(communityId ?? ""),
    queryFn: () =>
      communitiesService.listCommunityInvitations(communityId!, {
        page: 1,
        limit: 50,
      }),
    enabled: !!communityId,
  });
}

/** Cancels a pending invitation as its inviter. */
export function useCancelCommunityInvitation(communityId: string) {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { invitationId: string }>({
    mutationFn: ({ invitationId }) =>
      communitiesService.cancelInvitation(invitationId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: communityInvitationsKey(communityId),
      });
      void queryClient.invalidateQueries({ queryKey: membersKey(communityId) });
      void queryClient.invalidateQueries({
        queryKey: communityKey(communityId),
      });
    },
  });
}

/** Invites one of the authenticated user's friends to a community. */
export function useInviteToCommunity(communityId: string) {
  const queryClient = useQueryClient();

  return useMutation<CommunityInvitation, Error, { inviteeId: string }>({
    mutationFn: ({ inviteeId }) =>
      communitiesService.inviteToCommunity(communityId, inviteeId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: invitationsReceivedKey,
      });
      void queryClient.invalidateQueries({
        queryKey: communityInvitationsKey(communityId),
      });
    },
  });
}

/** Accepts or declines a community invitation sent to the current user. */
export function useRespondToCommunityInvitation() {
  const queryClient = useQueryClient();

  const invalidateInvitations = () => {
    void queryClient.invalidateQueries({ queryKey: invitationsReceivedKey });
  };

  const accept = useMutation<Community, Error, { invitationId: string }>({
    mutationFn: ({ invitationId }) =>
      communitiesService.acceptInvitation(invitationId),
    onSuccess: () => {
      invalidateInvitations();
      void queryClient.invalidateQueries({ queryKey: communitiesKey });
    },
  });

  const decline = useMutation<
    CommunityInvitation,
    Error,
    { invitationId: string }
  >({
    mutationFn: ({ invitationId }) =>
      communitiesService.declineInvitation(invitationId),
    onSuccess: invalidateInvitations,
  });

  return { accept, decline };
}

/** Removes a post as its author or as a moderator. */
export function useDeleteCommunityPost(communityId: string) {
  const queryClient = useQueryClient();

  return useMutation<{ removed: boolean }, Error, { postId: string }>({
    mutationFn: ({ postId }) =>
      communitiesService.deletePost(communityId, postId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: postsKey(communityId) });
      void queryClient.invalidateQueries({ queryKey: pendingKey(communityId) });
      void queryClient.invalidateQueries({
        queryKey: communityKey(communityId),
      });
    },
  });
}

export function useVoteCommunityPost(communityId: string) {
  const queryClient = useQueryClient();

  return useMutation<
    CommunityPostStats,
    Error,
    { postId: string; vote: CommunityVote }
  >({
    mutationFn: ({ postId, vote }) =>
      communitiesService.vote(communityId, postId, vote),
    onSuccess: (_stats, variables) => {
      invalidatePosts(queryClient, communityId);
      void queryClient.invalidateQueries({
        queryKey: postKey(communityId, variables.postId),
      });
    },
  });
}

function invalidatePostComments(
  queryClient: ReturnType<typeof useQueryClient>,
  communityId: string,
  postId: string,
) {
  void queryClient.invalidateQueries({
    queryKey: postCommentsKey(communityId, postId),
  });
  void queryClient.invalidateQueries({
    queryKey: postKey(communityId, postId),
  });
  void queryClient.invalidateQueries({ queryKey: postsKey(communityId) });
}

/** Adds a comment or reply as an active community member. */
export function useCreateCommunityPostComment(
  communityId: string,
  postId: string,
) {
  const queryClient = useQueryClient();

  return useMutation<
    CommunityPostComment,
    Error,
    { content: string; parentCommentId?: string }
  >({
    mutationFn: (input) =>
      communitiesService.createPostComment(communityId, postId, input),
    onSuccess: () => invalidatePostComments(queryClient, communityId, postId),
  });
}

/** Soft-deletes the viewer's own comment. */
export function useDeleteCommunityPostComment(
  communityId: string,
  postId: string,
) {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { commentId: string }>({
    mutationFn: ({ commentId }) =>
      communitiesService.deletePostComment(communityId, postId, commentId),
    onSuccess: () => invalidatePostComments(queryClient, communityId, postId),
  });
}

/** Edits the viewer's own comment. */
export function useUpdateCommunityPostComment(
  communityId: string,
  postId: string,
) {
  const queryClient = useQueryClient();

  return useMutation<
    CommunityPostComment,
    Error,
    { commentId: string; content: string }
  >({
    mutationFn: ({ commentId, content }) =>
      communitiesService.updatePostComment(
        communityId,
        postId,
        commentId,
        content,
      ),
    onSuccess: () => invalidatePostComments(queryClient, communityId, postId),
  });
}
