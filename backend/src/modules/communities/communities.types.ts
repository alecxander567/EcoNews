import type {
  CommunityInvitationStatus,
  CommunityPostStatus,
  CommunityRole,
  MembershipStatus,
  VoteType,
} from '@prisma/client';

export interface CommunityMemberSummary {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface CommunityViewerState {
  role: CommunityRole | null;
  status: MembershipStatus | null;
}

export interface CommunityDto {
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

export interface CommunityMemberDto extends CommunityMemberSummary {
  role: CommunityRole;
  status: MembershipStatus;
  joinedAt: string;
}

export interface CommunityMembershipRecord {
  role: CommunityRole;
  status: MembershipStatus;
}

export interface CommunityPostAttachmentDto {
  id: string;
  fileUrl: string;
  mediaType: string;
  position: number;
}

export interface CommunityPostStatsDto {
  upvotes: number;
  downvotes: number;
  score: number;
  commentCount: number;
}

export interface CommunityPostViewerState {
  vote: VoteType | null;
}

export interface CommunityPostDto {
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
  attachments: CommunityPostAttachmentDto[];
  stats: CommunityPostStatsDto;
  viewer: CommunityPostViewerState;
}

export interface CommunityInvitationCommunityDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  memberCount: number;
}

export interface CommunityInvitationDto {
  id: string;
  communityId: string;
  status: CommunityInvitationStatus;
  createdAt: string;
  respondedAt: string | null;
  inviter: CommunityMemberSummary;
  invitee: CommunityMemberSummary;
  community: CommunityInvitationCommunityDto;
}

export interface PaginatedCommunityInvitations {
  items: CommunityInvitationDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface CommunityPostCommentDto {
  id: string;
  postId: string;
  parentCommentId: string | null;
  parentAuthor: CommunityMemberSummary | null;
  content: string;
  createdAt: string;
  author: CommunityMemberSummary | null;
}

export interface PaginatedCommunities {
  items: CommunityDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedCommunityMembers {
  items: CommunityMemberDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedCommunityPosts {
  items: CommunityPostDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedCommunityPostComments {
  items: CommunityPostCommentDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
