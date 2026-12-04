import { request } from "../../../lib/api/client";
import type {
  ChallengeCompletionResult,
  GamificationProfile,
  PaginatedDailyChallenges,
} from "../types/challenges";

/** API calls for daily challenges and gamification. No UI or cache logic. */
export const challengesService = {
  listDailyChallenges(
    query: { date?: string; page?: number; limit?: number } = {},
  ): Promise<PaginatedDailyChallenges> {
    return request<PaginatedDailyChallenges>("/challenges", {
      query: { ...query },
    });
  },

  getGamificationProfile(): Promise<GamificationProfile> {
    return request<GamificationProfile>("/challenges/me/gamification");
  },

  completeChallenge(
    dailyChallengeId: string,
    input: { proofUrl?: string } = {},
  ): Promise<ChallengeCompletionResult> {
    return request<ChallengeCompletionResult>(
      `/challenges/daily-challenges/${encodeURIComponent(dailyChallengeId)}/complete`,
      { method: "POST", body: input },
    );
  },
};
