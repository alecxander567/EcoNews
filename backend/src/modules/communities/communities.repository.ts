import type {
  CommunityInvitationStatus,
  CommunityPostStatus,
  CommunityRole,
  MembershipStatus,
  Prisma,
  VoteType,
} from '@prisma/client';

import { prisma } from '../../infrastructure/database/prisma';
import type {
  CommunityDto,
  CommunityInvitationDto,
  CommunityMemberDto,
  CommunityMemberSummary,
  CommunityPostAttachmentDto,
  CommunityPostCommentDto,
  CommunityPostDto,
  CommunityPostStatsDto,
  PaginatedCommunities,
  PaginatedCommunityInvitations,
  PaginatedCommunityMembers,
  PaginatedCommunityPostComments,
  PaginatedCommunityPosts,
} from './communities.types';

interface ProfileSummarySource {
  id: string;
  profile: {
    username: string;
    displayName: string;
    avatarUrl: string | null;
  } | null;
}

interface CreateCommunityRecord {
  name: string;
  slug: string;
  description?: string;
  iconUrl?: string;
  coverUrl?: string;
  requiresPostApproval: boolean;
}

interface CreatePostRecord {
  communityId: string;
  authorId: string;
  title?: string;
  sourceUrl?: string;
  imageUrl?: string;
  content: string;
  status: CommunityPostStatus;
  attachments: {
    fileUrl: string;
    mediaType: string;
    position?: number;
  }[];
}

const communityInclude = (viewerId: string) =>
  ({
    members: {
      where: { userId: viewerId },
      select: { role: true, status: true },
    },
    _count: {
      select: { members: { where: { status: 'ACTIVE' } } },
    },
  }) as const;

type CommunityRecord = Prisma.CommunityGetPayload<{
  include: ReturnType<typeof communityInclude>;
}>;

const postInclude = (viewerId: string) =>
  ({
    author: { include: { profile: true } },
    attachments: { orderBy: { position: 'asc' } },
    votes: { where: { userId: viewerId }, select: { vote: true } },
  }) as const;

type PostRecord = Prisma.CommunityPostGetPayload<{
  include: ReturnType<typeof postInclude>;
}>;

const commentInclude = {
  user: { include: { profile: true } },
  parent: { include: { user: { include: { profile: true } } } },
} as const;

type CommentRecord = Prisma.CommunityPostCommentGetPayload<{
  include: typeof commentInclude;
}>;

const invitationInclude = {
  inviter: { include: { profile: true } },
  invitee: { include: { profile: true } },
  community: {
    include: {
      _count: { select: { members: { where: { status: 'ACTIVE' } } } },
    },
  },
} as const;

type InvitationRecord = Prisma.CommunityInvitationGetPayload<{
  include: typeof invitationInclude;
}>;

function toInvitationDto(record: InvitationRecord): CommunityInvitationDto {
  return {
    id: record.id,
    communityId: record.communityId,
    status: record.status,
    createdAt: record.createdAt.toISOString(),
    respondedAt: record.respondedAt?.toISOString() ?? null,
    inviter: toMemberSummary(record.inviter),
    invitee: toMemberSummary(record.invitee),
    community: {
      id: record.community.id,
      name: record.community.name,
      slug: record.community.slug,
      description: record.community.description,
      memberCount: record.community._count.members,
    },
  };
}

function toMemberSummary(user: ProfileSummarySource): CommunityMemberSummary {
  return {
    userId: user.id,
    username: user.profile?.username ?? '',
    displayName: user.profile?.displayName ?? '',
    avatarUrl: user.profile?.avatarUrl ?? null,
  };
}

function toCommunityDto(record: CommunityRecord): CommunityDto {
  const membership = record.members[0] ?? null;

  return {
    id: record.id,
    name: record.name,
    slug: record.slug,
    description: record.description,
    iconUrl: record.iconUrl,
    coverUrl: record.coverUrl,
    requiresPostApproval: record.requiresPostApproval,
    memberCount: record._count.members,
    createdAt: record.createdAt.toISOString(),
    viewer: {
      role: membership?.role ?? null,
      status: membership?.status ?? null,
    },
  };
}

function emptyStats(): CommunityPostStatsDto {
  return { upvotes: 0, downvotes: 0, score: 0, commentCount: 0 };
}

function toPostDto(record: PostRecord, stats: CommunityPostStatsDto): CommunityPostDto {
  const attachments: CommunityPostAttachmentDto[] = record.attachments.map((attachment) => ({
    id: attachment.id,
    fileUrl: attachment.fileUrl,
    mediaType: attachment.mediaType,
    position: attachment.position,
  }));

  return {
    id: record.id,
    communityId: record.communityId,
    title: record.title,
    sourceUrl: record.sourceUrl,
    imageUrl: record.imageUrl,
    content: record.content,
    status: record.status,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    reviewedAt: record.reviewedAt?.toISOString() ?? null,
    rejectionReason: record.rejectionReason,
    author: record.author ? toMemberSummary(record.author) : null,
    attachments,
    stats,
    viewer: { vote: record.votes[0]?.vote ?? null },
  };
}

function toCommentDto(record: CommentRecord): CommunityPostCommentDto {
  return {
    id: record.id,
    postId: record.postId,
    parentCommentId: record.parentCommentId,
    parentAuthor: record.parent?.user ? toMemberSummary(record.parent.user) : null,
    content: record.content,
    createdAt: record.createdAt.toISOString(),
    author: record.user ? toMemberSummary(record.user) : null,
  };
}

function pageMeta(total: number, page: number, limit: number) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

async function statsForPosts(postIds: string[]): Promise<Map<string, CommunityPostStatsDto>> {
  const stats = new Map<string, CommunityPostStatsDto>();

  for (const postId of postIds) {
    stats.set(postId, emptyStats());
  }

  if (postIds.length === 0) {
    return stats;
  }

  const [votes, comments] = await prisma.$transaction([
    prisma.communityPostVote.groupBy({
      by: ['postId', 'vote'],
      where: { postId: { in: postIds } },
      _count: { _all: true },
    }),
    prisma.communityPostComment.groupBy({
      by: ['postId'],
      where: { postId: { in: postIds }, deletedAt: null },
      _count: { _all: true },
    }),
  ]);

  for (const vote of votes) {
    const entry = stats.get(vote.postId);
    if (!entry) {
      continue;
    }
    if (vote.vote === 'UPVOTE') {
      entry.upvotes += vote._count._all;
    } else {
      entry.downvotes += vote._count._all;
    }
    entry.score = entry.upvotes - entry.downvotes;
  }

  for (const comment of comments) {
    const entry = stats.get(comment.postId);
    if (entry) {
      entry.commentCount = comment._count._all;
    }
  }

  return stats;
}

export const communitiesRepository = {
  findById(communityId: string, viewerId: string): Promise<CommunityDto | null> {
    return prisma.community
      .findUnique({
        where: { id: communityId },
        include: communityInclude(viewerId),
      })
      .then((record) => (record ? toCommunityDto(record) : null));
  },

  exists(communityId: string): Promise<boolean> {
    return prisma.community
      .findUnique({ where: { id: communityId }, select: { id: true } })
      .then(Boolean);
  },

  existsSlug(slug: string): Promise<boolean> {
    return prisma.community.findUnique({ where: { slug }, select: { id: true } }).then(Boolean);
  },

  async findPage(
    viewerId: string,
    search: string | undefined,
    page: number,
    limit: number,
  ): Promise<PaginatedCommunities> {
    const where: Prisma.CommunityWhereInput = search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {};

    const [items, total] = await prisma.$transaction([
      prisma.community.findMany({
        where,
        include: communityInclude(viewerId),
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.community.count({ where }),
    ]);

    return {
      items: items.map(toCommunityDto),
      ...pageMeta(total, page, limit),
    };
  },

  async createWithOwner(input: CreateCommunityRecord, ownerId: string): Promise<CommunityDto> {
    return prisma.$transaction(async (transaction) => {
      const community = await transaction.community.create({
        data: {
          name: input.name,
          slug: input.slug,
          description: input.description ?? null,
          iconUrl: input.iconUrl ?? null,
          coverUrl: input.coverUrl ?? null,
          requiresPostApproval: input.requiresPostApproval,
          createdBy: ownerId,
        },
      });

      await transaction.communityMember.create({
        data: {
          communityId: community.id,
          userId: ownerId,
          role: 'OWNER',
        },
      });

      const record = await transaction.community.findUniqueOrThrow({
        where: { id: community.id },
        include: communityInclude(ownerId),
      });

      return toCommunityDto(record);
    });
  },

  async updateCover(
    communityId: string,
    coverUrl: string,
    viewerId: string,
  ): Promise<CommunityDto> {
    const record = await prisma.community.update({
      where: { id: communityId },
      data: { coverUrl },
      include: communityInclude(viewerId),
    });

    return toCommunityDto(record);
  },

  findMembership(
    communityId: string,
    userId: string,
  ): Promise<{ role: CommunityRole; status: MembershipStatus } | null> {
    return prisma.communityMember.findUnique({
      where: { communityId_userId: { communityId, userId } },
      select: { role: true, status: true },
    });
  },

  findOwnerId(communityId: string): Promise<string | null> {
    return prisma.community
      .findUnique({ where: { id: communityId }, select: { createdBy: true } })
      .then((record) => record?.createdBy ?? null);
  },

  async join(communityId: string, userId: string, status: MembershipStatus): Promise<void> {
    await prisma.communityMember.create({
      data: { communityId, userId, role: 'MEMBER', status },
    });
  },

  /** Active member ids used to fan out community activity notifications. */
  findActiveMemberIds(communityId: string, excludedUserIds: string[] = []): Promise<string[]> {
    return prisma.communityMember
      .findMany({
        where: {
          communityId,
          status: 'ACTIVE',
          ...(excludedUserIds.length > 0 ? { userId: { notIn: excludedUserIds } } : {}),
        },
        select: { userId: true },
        orderBy: { userId: 'asc' },
      })
      .then((members) => members.map((member) => member.userId));
  },

  async findMember(communityId: string, userId: string): Promise<CommunityMemberDto | null> {
    const record = await prisma.communityMember.findUnique({
      where: { communityId_userId: { communityId, userId } },
      include: { user: { include: { profile: true } } },
    });

    if (!record) {
      return null;
    }

    return {
      ...toMemberSummary(record.user),
      role: record.role,
      status: record.status,
      joinedAt: record.joinedAt.toISOString(),
    };
  },

  async findJoinRequestPage(
    communityId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedCommunityMembers> {
    const where = { communityId, status: 'PENDING' as MembershipStatus };
    const [items, total] = await prisma.$transaction([
      prisma.communityMember.findMany({
        where,
        include: { user: { include: { profile: true } } },
        orderBy: [{ joinedAt: 'asc' }, { userId: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.communityMember.count({ where }),
    ]);

    const mapped: CommunityMemberDto[] = items.map((member) => ({
      ...toMemberSummary(member.user),
      role: member.role,
      status: member.status,
      joinedAt: member.joinedAt.toISOString(),
    }));

    return { items: mapped, ...pageMeta(total, page, limit) };
  },

  async approveJoinRequest(communityId: string, userId: string): Promise<boolean> {
    const result = await prisma.communityMember.updateMany({
      where: { communityId, userId, status: 'PENDING' },
      data: { status: 'ACTIVE' },
    });

    return result.count === 1;
  },

  async deleteJoinRequest(communityId: string, userId: string): Promise<boolean> {
    const result = await prisma.communityMember.deleteMany({
      where: { communityId, userId, status: 'PENDING' },
    });

    return result.count === 1;
  },

  async findMemberPage(
    communityId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedCommunityMembers> {
    const where = {
      communityId,
      status: { in: ['ACTIVE', 'BANNED'] as MembershipStatus[] },
    };
    const [items, total] = await prisma.$transaction([
      prisma.communityMember.findMany({
        where,
        include: { user: { include: { profile: true } } },
        orderBy: [{ joinedAt: 'asc' }, { userId: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.communityMember.count({ where }),
    ]);

    const mapped: CommunityMemberDto[] = items.map((member) => ({
      ...toMemberSummary(member.user),
      role: member.role,
      status: member.status,
      joinedAt: member.joinedAt.toISOString(),
    }));

    return { items: mapped, ...pageMeta(total, page, limit) };
  },

  async updateMemberRole(
    communityId: string,
    userId: string,
    role: CommunityRole,
  ): Promise<boolean> {
    const result = await prisma.communityMember.updateMany({
      where: { communityId, userId },
      data: { role },
    });

    return result.count === 1;
  },

  async updateMemberStatus(
    communityId: string,
    userId: string,
    status: MembershipStatus,
  ): Promise<boolean> {
    const result = await prisma.communityMember.updateMany({
      where: { communityId, userId },
      data: { status },
    });

    return result.count === 1;
  },

  async createModerationLog(
    communityId: string,
    moderatorId: string | null,
    action: string,
    options: { postId?: string; reason?: string } = {},
  ): Promise<void> {
    await prisma.communityModerationLog.create({
      data: {
        communityId,
        moderatorId,
        postId: options.postId ?? null,
        action,
        reason: options.reason ?? null,
      },
    });
  },

  async findPostDto(
    communityId: string,
    postId: string,
    viewerId: string,
  ): Promise<CommunityPostDto | null> {
    const record = await communitiesRepository.findPost(communityId, postId, viewerId);

    if (!record) {
      return null;
    }

    return toPostDto(record, await communitiesRepository.findPostStats(record.id));
  },

  findPostHeader(
    communityId: string,
    postId: string,
  ): Promise<{
    id: string;
    authorId: string | null;
    status: CommunityPostStatus;
    deletedAt: Date | null;
  } | null> {
    return prisma.communityPost.findFirst({
      where: { id: postId, communityId },
      select: { id: true, authorId: true, status: true, deletedAt: true },
    });
  },

  findPost(communityId: string, postId: string, viewerId: string): Promise<PostRecord | null> {
    return prisma.communityPost.findFirst({
      where: { id: postId, communityId },
      include: postInclude(viewerId),
    });
  },

  async findPostsPage(
    communityId: string,
    viewerId: string,
    status: CommunityPostStatus,
    page: number,
    limit: number,
  ): Promise<PaginatedCommunityPosts> {
    const where = { communityId, status, deletedAt: null };

    const [items, total] = await prisma.$transaction([
      prisma.communityPost.findMany({
        where,
        include: postInclude(viewerId),
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.communityPost.count({ where }),
    ]);

    const stats = await statsForPosts(items.map((item) => item.id));

    return {
      items: items.map((item) => toPostDto(item, stats.get(item.id) ?? emptyStats())),
      ...pageMeta(total, page, limit),
    };
  },

  async createPost(input: CreatePostRecord): Promise<CommunityPostDto> {
    const record = await prisma.communityPost.create({
      data: {
        communityId: input.communityId,
        authorId: input.authorId,
        title: input.title ?? null,
        sourceUrl: input.sourceUrl ?? null,
        imageUrl: input.imageUrl ?? null,
        content: input.content,
        status: input.status,
        attachments: {
          create: input.attachments.map((attachment, index) => ({
            fileUrl: attachment.fileUrl,
            mediaType: attachment.mediaType,
            position: attachment.position ?? index,
          })),
        },
      },
      include: postInclude(input.authorId),
    });

    return toPostDto(record, emptyStats());
  },

  async updatePostContent(
    postId: string,
    input: { title?: string; content?: string },
  ): Promise<void> {
    await prisma.communityPost.update({
      where: { id: postId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.content !== undefined ? { content: input.content } : {}),
      },
    });
  },

  async setPostStatus(
    postId: string,
    status: CommunityPostStatus,
    options: {
      reviewedById?: string;
      rejectionReason?: string;
    } = {},
  ): Promise<void> {
    await prisma.communityPost.update({
      where: { id: postId },
      data: {
        status,
        ...(options.reviewedById
          ? { reviewedById: options.reviewedById, reviewedAt: new Date() }
          : {}),
        rejectionReason: options.rejectionReason ?? null,
      },
    });
  },

  async softDeletePost(postId: string): Promise<void> {
    await prisma.communityPost.update({
      where: { id: postId },
      data: { status: 'REMOVED', deletedAt: new Date() },
    });
  },

  async findPostStats(postId: string): Promise<CommunityPostStatsDto> {
    const stats = await statsForPosts([postId]);
    return stats.get(postId) ?? emptyStats();
  },

  async upsertVote(postId: string, userId: string, vote: VoteType): Promise<CommunityPostStatsDto> {
    await prisma.communityPostVote.upsert({
      where: { postId_userId: { postId, userId } },
      create: { postId, userId, vote },
      update: { vote },
    });

    return communitiesRepository.findPostStats(postId);
  },

  async removeVote(postId: string, userId: string): Promise<CommunityPostStatsDto> {
    await prisma.communityPostVote.deleteMany({ where: { postId, userId } });
    return communitiesRepository.findPostStats(postId);
  },

  async findComments(
    postId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedCommunityPostComments> {
    const where = { postId, deletedAt: null };

    const [items, total] = await prisma.$transaction([
      prisma.communityPostComment.findMany({
        where,
        include: commentInclude,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.communityPostComment.count({ where }),
    ]);

    return {
      items: items.map(toCommentDto),
      ...pageMeta(total, page, limit),
    };
  },

  async findComment(commentId: string): Promise<{
    id: string;
    postId: string;
    userId: string | null;
    parentCommentId: string | null;
    deletedAt: Date | null;
  } | null> {
    return prisma.communityPostComment.findUnique({
      where: { id: commentId },
      select: {
        id: true,
        postId: true,
        userId: true,
        parentCommentId: true,
        deletedAt: true,
      },
    });
  },

  async createComment(
    postId: string,
    userId: string,
    content: string,
    parentCommentId?: string,
  ): Promise<CommunityPostCommentDto> {
    const record = await prisma.communityPostComment.create({
      data: { postId, userId, content, parentCommentId: parentCommentId ?? null },
      include: commentInclude,
    });

    return toCommentDto(record);
  },

  async updateComment(commentId: string, content: string): Promise<CommunityPostCommentDto> {
    const record = await prisma.communityPostComment.update({
      where: { id: commentId },
      data: { content },
      include: commentInclude,
    });

    return toCommentDto(record);
  },

  async softDeleteComment(commentId: string): Promise<void> {
    await prisma.communityPostComment.update({
      where: { id: commentId },
      data: { deletedAt: new Date() },
    });
  },

  async findPendingInvitation(
    communityId: string,
    inviteeId: string,
  ): Promise<{ id: string } | null> {
    return prisma.communityInvitation.findFirst({
      where: { communityId, inviteeId, status: 'PENDING' },
      select: { id: true },
    });
  },

  async createInvitation(
    communityId: string,
    inviterId: string,
    inviteeId: string,
  ): Promise<CommunityInvitationDto> {
    const record = await prisma.communityInvitation.create({
      data: { communityId, inviterId, inviteeId },
      include: invitationInclude,
    });

    return toInvitationDto(record);
  },

  findInvitationHeader(invitationId: string): Promise<{
    id: string;
    communityId: string;
    inviterId: string;
    inviteeId: string;
    status: CommunityInvitationStatus;
  } | null> {
    return prisma.communityInvitation.findUnique({
      where: { id: invitationId },
      select: {
        id: true,
        communityId: true,
        inviterId: true,
        inviteeId: true,
        status: true,
      },
    });
  },

  findInvitationDto(invitationId: string): Promise<CommunityInvitationDto | null> {
    return prisma.communityInvitation
      .findUnique({ where: { id: invitationId }, include: invitationInclude })
      .then((record) => (record ? toInvitationDto(record) : null));
  },

  async findInvitationPage(
    communityId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedCommunityInvitations> {
    const where = { communityId, status: 'PENDING' as CommunityInvitationStatus };

    const [items, total] = await prisma.$transaction([
      prisma.communityInvitation.findMany({
        where,
        include: invitationInclude,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.communityInvitation.count({ where }),
    ]);

    return {
      items: items.map(toInvitationDto),
      ...pageMeta(total, page, limit),
    };
  },

  async findReceivedInvitations(
    inviteeId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedCommunityInvitations> {
    const where = { inviteeId, status: 'PENDING' as CommunityInvitationStatus };

    const [items, total] = await prisma.$transaction([
      prisma.communityInvitation.findMany({
        where,
        include: invitationInclude,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.communityInvitation.count({ where }),
    ]);

    return {
      items: items.map(toInvitationDto),
      ...pageMeta(total, page, limit),
    };
  },

  /**
   * Claims a pending invitation and joins the membership in one transaction.
   * Returns the community id, or null when another request already claimed it.
   */
  async acceptInvitation(invitationId: string): Promise<string | null> {
    return prisma.$transaction(async (transaction) => {
      const invitation = await transaction.communityInvitation.findUnique({
        where: { id: invitationId },
        select: { communityId: true, inviteeId: true, status: true },
      });

      if (!invitation || invitation.status !== 'PENDING') {
        return null;
      }

      const claimed = await transaction.communityInvitation.updateMany({
        where: { id: invitationId, status: 'PENDING' },
        data: { status: 'ACCEPTED', respondedAt: new Date() },
      });

      if (claimed.count !== 1) {
        return null;
      }

      await transaction.communityMember.upsert({
        where: {
          communityId_userId: {
            communityId: invitation.communityId,
            userId: invitation.inviteeId,
          },
        },
        create: {
          communityId: invitation.communityId,
          userId: invitation.inviteeId,
          role: 'MEMBER',
        },
        update: { status: 'ACTIVE' },
      });

      return invitation.communityId;
    });
  },

  async respondToInvitation(
    invitationId: string,
    status: Extract<CommunityInvitationStatus, 'DECLINED' | 'CANCELLED'>,
    inviterId?: string,
  ): Promise<boolean> {
    const result = await prisma.communityInvitation.updateMany({
      where: {
        id: invitationId,
        status: 'PENDING',
        ...(inviterId ? { inviterId } : {}),
      },
      data: { status, respondedAt: new Date() },
    });

    return result.count === 1;
  },
};
