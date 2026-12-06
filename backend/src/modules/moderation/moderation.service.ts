import type { PlatformRole } from '@prisma/client';

import { HttpError } from '../../shared/errors/http-error';
import { moderationRepository } from './moderation.repository';
import type {
  AdminContentReportDto,
  AdminOverviewDto,
  ContentReportDto,
  PaginatedAdminLogs,
  PaginatedAdminReports,
  UserRolesDto,
} from './moderation.types';
import type {
  AdminLogQueryInput,
  CreateReportInput,
  ReportQueueQueryInput,
  UpdateUserRolesInput,
} from './moderation.validation';

function isPrivilegedRole(role: PlatformRole): boolean {
  return role === 'ADMIN' || role === 'SUPER_ADMIN';
}

export const moderationService = {
  getOverview(): Promise<AdminOverviewDto> {
    return moderationRepository.findAdminOverviewCounts();
  },

  /**
   * Creates a report after validating the polymorphic target in the service
   * layer and rejecting a duplicate pending report from the same reporter.
   */
  async createReport(reporterId: string, input: CreateReportInput): Promise<ContentReportDto> {
    if (input.targetType === 'USER' && input.targetId === reporterId) {
      throw new HttpError(400, 'You cannot report yourself.', 'CANNOT_REPORT_SELF');
    }

    const exists = await moderationRepository.targetExists(input.targetType, input.targetId);

    if (!exists) {
      throw new HttpError(404, 'The reported content was not found.', 'REPORT_TARGET_NOT_FOUND');
    }

    if (
      input.targetType === 'MESSAGE' &&
      !(await moderationRepository.isMessageParticipant(input.targetId, reporterId))
    ) {
      throw new HttpError(
        403,
        'You can only report messages from your own conversations.',
        'FORBIDDEN',
      );
    }

    const pending = await moderationRepository.findPendingReport(
      reporterId,
      input.targetType,
      input.targetId,
    );

    if (pending) {
      throw new HttpError(
        409,
        'You already have a pending report for this content.',
        'REPORT_ALREADY_PENDING',
      );
    }

    return moderationRepository.createReport({
      reporterId,
      targetType: input.targetType,
      targetId: input.targetId,
      reason: input.reason,
      description: input.description ?? null,
    });
  },

  listReports(query: ReportQueueQueryInput): Promise<PaginatedAdminReports> {
    return moderationRepository.findReports(
      { status: query.status, targetType: query.targetType },
      query.page,
      query.limit,
    );
  },

  async reviewReport(input: {
    reportId: string;
    reviewerId: string;
    status: 'RESOLVED' | 'DISMISSED';
    note?: string;
  }): Promise<AdminContentReportDto> {
    const report = await moderationRepository.findReportById(input.reportId);

    if (!report) {
      throw new HttpError(404, 'Report not found.', 'REPORT_NOT_FOUND');
    }

    if (report.status !== 'PENDING') {
      throw new HttpError(409, 'This report was already reviewed.', 'REPORT_ALREADY_REVIEWED');
    }

    const reviewed = await moderationRepository.reviewReport(input);

    if (!reviewed) {
      // A concurrent moderator won the race between the read and the update.
      throw new HttpError(409, 'This report was already reviewed.', 'REPORT_ALREADY_REVIEWED');
    }

    return reviewed;
  },

  async getUserRoles(userId: string): Promise<UserRolesDto> {
    const user = await moderationRepository.findUserRoles(userId);

    if (!user) {
      throw new HttpError(404, 'User not found.', 'USER_NOT_FOUND');
    }

    return user;
  },

  /**
   * Replaces a user's platform roles. Administrators may manage the moderator
   * tier; only a super admin may grant or revoke admin-tier roles, and nobody
   * may change their own roles.
   */
  async updateUserRoles(input: {
    actorId: string;
    actorRoles: PlatformRole[];
    targetUserId: string;
    roles: UpdateUserRolesInput['roles'];
  }): Promise<UserRolesDto> {
    if (input.actorId === input.targetUserId) {
      throw new HttpError(
        400,
        'You cannot change your own platform roles.',
        'CANNOT_CHANGE_OWN_ROLES',
      );
    }

    const target = await moderationRepository.findUserRoles(input.targetUserId);

    if (!target) {
      throw new HttpError(404, 'User not found.', 'USER_NOT_FOUND');
    }

    const actorIsSuperAdmin = input.actorRoles.includes('SUPER_ADMIN');
    const touchesAdminTier =
      input.roles.some(isPrivilegedRole) || target.roles.some(isPrivilegedRole);

    if (touchesAdminTier && !actorIsSuperAdmin) {
      throw new HttpError(
        403,
        'Only a super admin can grant or revoke admin roles.',
        'ROLE_ESCALATION_FORBIDDEN',
      );
    }

    return moderationRepository.replaceUserRoles({
      userId: input.targetUserId,
      roles: input.roles,
      adminId: input.actorId,
      before: target.roles,
    });
  },

  listAdminLogs(query: AdminLogQueryInput): Promise<PaginatedAdminLogs> {
    return moderationRepository.findAdminLogs(
      { action: query.action, targetType: query.targetType },
      query.page,
      query.limit,
    );
  },
};
