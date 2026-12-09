import type { Paginated } from "../../news/types/article";

export interface ChallengeCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
}

export interface ChallengeTemplate {
  id: string;
  categoryId: string | null;
  category: ChallengeCategory | null;
  title: string;
  description: string;
  difficulty: string;
  pointsReward: number;
  isActive: boolean;
}

export interface DailyChallenge {
  id: string;
  template: ChallengeTemplate;
  challengeDate: string;
  displayOrder: number;
}

export type ChallengeCompletionStatus = "COMPLETED" | "REVOKED";

export interface ChallengeCompletionSummary {
  id: string;
  dailyChallengeId: string;
  userId: string;
  status: ChallengeCompletionStatus;
  completedAt: string;
  proofUrl: string | null;
}

export interface ChallengeCompletion extends ChallengeCompletionSummary {
  dailyChallenge: DailyChallenge;
}

export interface ChallengeCompletionResult {
  completion: ChallengeCompletion;
  pointsAwarded: number;
  alreadyCompleted: boolean;
  badgesEarned: Badge[];
}

export interface Badge {
  id: string;
  name: string;
  description: string;
  iconUrl: string | null;
  criteriaType: string;
  criteriaValue: number;
}

export interface UserBadge {
  badge: Badge;
  earnedAt: string;
}

/** A catalog badge with the viewer's progress towards it. */
export interface BadgeProgress extends Badge {
  earnedAt: string | null;
  progressPercent: number;
}

export interface UserPoints {
  userId: string;
  totalPoints: number;
  currentLevel: number;
}

export interface UserStreak {
  userId: string;
  currentStreak: number;
  longestStreak: number;
  lastActivityDate: string | null;
}

export interface GamificationProfile {
  points: UserPoints;
  streak: UserStreak;
  badges: UserBadge[];
  allBadges: BadgeProgress[];
  nextBadge: BadgeProgress | null;
  completions: ChallengeCompletionSummary[];
}

export interface PaginatedDailyChallenges extends Paginated<DailyChallenge> {}
