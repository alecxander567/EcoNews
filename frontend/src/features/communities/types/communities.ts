import type { Paginated } from "../../news/types/article";

export type CommunityRole = "OWNER" | "ADMIN" | "MODERATOR" | "MEMBER";
export type MembershipStatus = "PENDING" | "ACTIVE" | "BANNED";
export type CommunityPostStatus =
  "PENDING" | "PUBLISHED" | "REJECTED" | "REMOVED";
export type CommunityVote = "UPVOTE" | "DOWNVOTE";
export type CommunityInvitationStatus =
  "PENDING" | "ACCEPTED" | "DECLINED" | "CANCELLED";

export interface CommunityViewerState {
  role: CommunityRole | null;
  status: MembershipStatus | null;
}

export interface Community {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  iconUrl: string | null;
  coverUrl: string | null;
  requiresPostApproval: boolean;
  memberCount: number;
  createdAt: string;
  viewer: CommunityViewerState;
}

export interface CommunityMemberSummary {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface CommunityMember extends CommunityMemberSummary {
  role: CommunityRole;
  status: MembershipStatus;
  joinedAt: string;
}

export interface CommunityPostStats {
  upvotes: number;
  downvotes: number;
  score: number;
  commentCount: number;
}

export interface CommunityPost {
  id: string;
  communityId: string;
  title: string | null;
  sourceUrl: string | null;
  imageUrl: string | null;
  content: string;
  status: CommunityPostStatus;
  createdAt: string;
  updatedAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
  author: CommunityMemberSummary | null;
  attachments: {
    id: string;
    fileUrl: string;
    mediaType: string;
    position: number;
  }[];
  stats: CommunityPostStats;
  viewer: { vote: CommunityVote | null };
}

export interface CommunityPostComment {
  id: string;
  postId: string;
  parentCommentId: string | null;
  parentAuthor: CommunityMemberSummary | null;
  content: string;
  createdAt: string;
  author: CommunityMemberSummary | null;
}

export interface CommunityInvitation {
  id: string;
  communityId: string;
  status: CommunityInvitationStatus;
  createdAt: string;
  respondedAt: string | null;
  inviter: CommunityMemberSummary;
  invitee: CommunityMemberSummary;
  community: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    memberCount: number;
  };
}

export interface CreateCommunityInput {
  name: string;
  slug?: string;
  description?: string;
  requiresPostApproval?: boolean;
}

/** An image selected on the device, ready for a multipart upload. */
export interface CommunityImageAsset {
  uri: string;
}

export interface CreateCommunityPostInput {
  title?: string;
  sourceUrl?: string;
  imageUrl?: string;
  content: string;
}

export interface PaginatedCommunities extends Paginated<Community> {}
export interface PaginatedCommunityMembers extends Paginated<CommunityMember> {}
export interface PaginatedCommunityPosts extends Paginated<CommunityPost> {}
export interface PaginatedCommunityInvitations extends Paginated<CommunityInvitation> {}
export interface PaginatedCommunityPostComments extends Paginated<CommunityPostComment> {}
