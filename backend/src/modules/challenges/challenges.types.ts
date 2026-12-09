import type { ChallengeCompletionStatus, PointTransactionType } from '@prisma/client';

/** Provider-independent plan persisted as a one-day template plus daily row. */
export interface ChallengePlan {
  title: string;
  description: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  pointsReward: number;
  categorySlug: string;
}

export interface ChallengeCategoryDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
}

export interface ChallengeTemplateDto {
  id: string;
  categoryId: string | null;
  category: ChallengeCategoryDto | null;
  title: string;
  description: string;
  difficulty: string;
  pointsReward: number;
  isActive: boolean;
}

export interface DailyChallengeDto {
  id: string;
  template: ChallengeTemplateDto;
  challengeDate: string;
  displayOrder: number;
}

export interface PaginatedDailyChallenges {
  items: DailyChallengeDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface TodayChallengesResponse {
  date: string;
  challenges: DailyChallengeDto[];
}

export interface UserChallengeCompletionDto {
  id: string;
  dailyChallengeId: string;
  userId: string;
  dailyChallenge: DailyChallengeDto;
  status: ChallengeCompletionStatus;
  completedAt: string;
  proofUrl: string | null;
}

export interface PaginatedUserChallengeCompletions {
  items: UserChallengeCompletionDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ChallengeCompletionResult {
  completion: ChallengeCompletionDto;
  pointsAwarded: number;
  alreadyCompleted: boolean;
  badgesEarned: BadgeDto[];
}

export interface ChallengeCompletionDto {
  id: string;
  dailyChallengeId: string;
  userId: string;
  status: ChallengeCompletionStatus;
  completedAt: string;
  proofUrl: string | null;
}

export interface BadgeDto {
  id: string;
  name: string;
  description: string;
  iconUrl: string | null;
  criteriaType: string;
  criteriaValue: number;
}

export interface UserBadgeDto {
  badge: BadgeDto;
  earnedAt: string;
}

/** A catalog badge with the viewer's progress towards it. */
export interface BadgeProgressDto extends BadgeDto {
  earnedAt: string | null;
  progressPercent: number;
}

export interface UserPointsDto {
  userId: string;
  totalPoints: number;
  currentLevel: number;
}

export interface UserStreakDto {
  userId: string;
  currentStreak: number;
  longestStreak: number;
  lastActivityDate: string | null;
}

export interface GamificationProfileDto {
  points: UserPointsDto;
  streak: UserStreakDto;
  badges: UserBadgeDto[];
  allBadges: BadgeProgressDto[];
  nextBadge: BadgeProgressDto | null;
  completions: ChallengeCompletionDto[];
}

export type PointTransactionKind = PointTransactionType;
