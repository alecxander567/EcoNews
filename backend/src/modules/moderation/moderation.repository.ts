import { Prisma, type PlatformRole, type ReportStatus } from '@prisma/client';

import { prisma } from '../../infrastructure/database/prisma';
import type {
  AdminContentReportDto,
  AdminLogDto,
  AdminOverviewDto,
  ContentReportDto,
  PaginatedAdminLogs,
  PaginatedAdminReports,
  ReportTargetType,
  ReportUserSummary,
  UserRolesDto,
} from './moderation.types';

const reportInclude = {
  reporter: { include: { profile: true } },
  reviewer: { include: { profile: true } },
} as const;

type ReportRecord = Prisma.ContentReportGetPayload<{ include: typeof reportInclude }>;

const adminLogInclude = {
  admin: { include: { profile: true } },
} as const;

type AdminLogRecord = Prisma.AdminLogGetPayload<{ include: typeof adminLogInclude }>;

const ROLE_ORDER: PlatformRole[] = ['SUPER_ADMIN', 'ADMIN', 'MODERATOR', 'USER'];

function sortRoles(roles: PlatformRole[]): PlatformRole[] {
  return [...roles].sort((left, right) => ROLE_ORDER.indexOf(left) - ROLE_ORDER.indexOf(right));
}

function toUserSummary(
  user: ReportRecord['reporter'] | AdminLogRecord['admin'],
): ReportUserSummary | null {
  if (!user) {
    return null;
  }

  return {
    userId: user.id,
    username: user.profile?.username ?? '',
    displayName: user.profile?.displayName ?? '',
  };
}

function toContentReportDto(record: ContentReportDtoRecord): ContentReportDto {
  return {
    id: record.id,
    targetType: record.targetType as ReportTargetType,
    targetId: record.targetId,
    reason: record.reason,
    status: record.status,
    createdAt: record.createdAt.toISOString(),
  };
}

type ContentReportDtoRecord = Pick<
  ReportRecord,
  'id' | 'targetType' | 'targetId' | 'reason' | 'status' | 'createdAt'
>;

function toAdminContentReportDto(record: ReportRecord): AdminContentReportDto {
  return {
    ...toContentReportDto(record),
    description: record.description,
    reporter: toUserSummary(record.reporter),
    reviewer: toUserSummary(record.reviewer),
    reviewedAt: record.reviewedAt?.toISOString() ?? null,
  };
}

function toAdminLogDto(record: AdminLogRecord): AdminLogDto {
  return {
    id: record.id,
    action: record.action,
    targetType: record.targetType,
    targetId: record.targetId,
    metadata: record.metadata,
    admin: toUserSummary(record.admin),
    createdAt: record.createdAt.toISOString(),
  };
}

export const moderationRepository = {
  async findAdminOverviewCounts(): Promise<AdminOverviewDto> {
    const [pendingReports, resolvedReports, dismissedReports, pendingSubmissions] =
      await prisma.$transaction([
        prisma.contentReport.count({ where: { status: 'PENDING' } }),
        prisma.contentReport.count({ where: { status: 'RESOLVED' } }),
        prisma.contentReport.count({ where: { status: 'DISMISSED' } }),
        prisma.articleSubmission.count({ where: { status: 'PENDING' } }),
      ]);

    return { pendingReports, resolvedReports, dismissedReports, pendingSubmissions };
  },

  /** Polymorphic targets have no foreign key, so existence is checked per type. */
  async targetExists(targetType: ReportTargetType, targetId: string): Promise<boolean> {
    switch (targetType) {
      case 'ARTICLE':
        return Boolean(
          await prisma.article.findUnique({ where: { id: targetId }, select: { id: true } }),
        );
      case 'ARTICLE_COMMENT':
        return Boolean(
          await prisma.articleComment.findUnique({ where: { id: targetId }, select: { id: true } }),
        );
      case 'COMMUNITY_POST':
        return Boolean(
          await prisma.communityPost.findUnique({ where: { id: targetId }, select: { id: true } }),
        );
      case 'COMMUNITY_POST_COMMENT':
        return Boolean(
          await prisma.communityPostComment.findUnique({
            where: { id: targetId },
            select: { id: true },
          }),
        );
      case 'MESSAGE':
        return Boolean(
          await prisma.message.findUnique({ where: { id: targetId }, select: { id: true } }),
        );
      case 'USER':
        return Boolean(
          await prisma.user.findUnique({ where: { id: targetId }, select: { id: true } }),
        );
      default:
        return false;
    }
  },

  /** A message can only be reported by someone in its conversation. */
  async isMessageParticipant(messageId: string, userId: string): Promise<boolean> {
    const message = await prisma.message.findUnique({
      where: { id: messageId },
      select: { conversationId: true },
    });

    if (!message) {
      return false;
    }

    const member = await prisma.conversationMember.findUnique({
      where: {
        conversationId_userId: { conversationId: message.conversationId, userId },
      },
      select: { userId: true },
    });

    return Boolean(member);
  },

  findPendingReport(
    reporterId: string,
    targetType: ReportTargetType,
    targetId: string,
  ): Promise<{ id: string } | null> {
    return prisma.contentReport.findFirst({
      where: { reporterId, targetType, targetId, status: 'PENDING' },
      select: { id: true },
    });
  },

  createReport(input: {
    reporterId: string;
    targetType: ReportTargetType;
    targetId: string;
    reason: string;
    description: string | null;
  }): Promise<ContentReportDto> {
    return prisma.contentReport
      .create({
        data: {
          reporterId: input.reporterId,
          targetType: input.targetType,
          targetId: input.targetId,
          reason: input.reason,
          description: input.description,
        },
      })
      .then(toContentReportDto);
  },

  async findReports(
    filters: { status?: ReportStatus; targetType?: ReportTargetType },
    page: number,
    limit: number,
  ): Promise<PaginatedAdminReports> {
    const where: Prisma.ContentReportWhereInput = {
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.targetType ? { targetType: filters.targetType } : {}),
    };

    const [items, total] = await prisma.$transaction([
      prisma.contentReport.findMany({
        where,
        include: reportInclude,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.contentReport.count({ where }),
    ]);

    return {
      items: items.map(toAdminContentReportDto),
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  },

  findReportById(reportId: string): Promise<AdminContentReportDto | null> {
    return prisma.contentReport
      .findUnique({ where: { id: reportId }, include: reportInclude })
      .then((record) => (record ? toAdminContentReportDto(record) : null));
  },

  /**
   * Reviews a pending report and appends an audit entry in one transaction.
   * Returns null when another moderator already reviewed it.
   */
  async reviewReport(input: {
    reportId: string;
    reviewerId: string;
    status: Extract<ReportStatus, 'RESOLVED' | 'DISMISSED'>;
    note?: string;
  }): Promise<AdminContentReportDto | null> {
    return prisma.$transaction(async (transaction) => {
      const report = await transaction.contentReport.findUnique({
        where: { id: input.reportId },
        select: { id: true, status: true, targetType: true, targetId: true },
      });

      if (!report || report.status !== 'PENDING') {
        return null;
      }

      const updated = await transaction.contentReport.updateMany({
        where: { id: report.id, status: 'PENDING' },
        data: {
          status: input.status,
          reviewedById: input.reviewerId,
          reviewedAt: new Date(),
        },
      });

      if (updated.count !== 1) {
        return null;
      }

      await transaction.adminLog.create({
        data: {
          adminId: input.reviewerId,
          action: input.status === 'RESOLVED' ? 'REPORT_RESOLVED' : 'REPORT_DISMISSED',
          targetType: 'CONTENT_REPORT',
          targetId: report.id,
          metadata: {
            reportTargetType: report.targetType,
            reportTargetId: report.targetId,
            ...(input.note ? { note: input.note } : {}),
          },
        },
      });

      const reviewed = await transaction.contentReport.findUnique({
        where: { id: report.id },
        include: reportInclude,
      });

      return reviewed ? toAdminContentReportDto(reviewed) : null;
    });
  },

  async findUserRoles(userId: string): Promise<UserRolesDto | null> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, roles: { select: { role: true } } },
    });

    if (!user) {
      return null;
    }

    return {
      userId: user.id,
      roles: sortRoles(user.roles.map((role) => role.role)),
    };
  },

  /** Replaces a user's platform roles and records the change in the audit log. */
  async replaceUserRoles(input: {
    userId: string;
    roles: PlatformRole[];
    adminId: string;
    before: PlatformRole[];
  }): Promise<UserRolesDto> {
    return prisma.$transaction(async (transaction) => {
      await transaction.userRole.deleteMany({
        where: { userId: input.userId, role: { notIn: input.roles } },
      });

      await transaction.userRole.createMany({
        data: input.roles.map((role) => ({ userId: input.userId, role })),
        skipDuplicates: true,
      });

      await transaction.adminLog.create({
        data: {
          adminId: input.adminId,
          action: 'USER_ROLES_UPDATED',
          targetType: 'USER',
          targetId: input.userId,
          metadata: { before: input.before, after: input.roles },
        },
      });

      return { userId: input.userId, roles: sortRoles(input.roles) };
    });
  },

  async findAdminLogs(
    filters: { action?: string; targetType?: string },
    page: number,
    limit: number,
  ): Promise<PaginatedAdminLogs> {
    const where: Prisma.AdminLogWhereInput = {
      ...(filters.action ? { action: filters.action } : {}),
      ...(filters.targetType ? { targetType: filters.targetType } : {}),
    };

    const [items, total] = await prisma.$transaction([
      prisma.adminLog.findMany({
        where,
        include: adminLogInclude,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.adminLog.count({ where }),
    ]);

    return {
      items: items.map(toAdminLogDto),
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  },
};
