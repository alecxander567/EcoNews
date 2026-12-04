import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { challengesService } from "../services/challenges.service";
import type { ChallengeCompletionResult } from "../types/challenges";

export const challengeKeys = {
  all: ["challenges"] as const,
  daily: ["challenges", "daily"] as const,
  gamification: ["challenges", "gamification"] as const,
};

/** Loads the shared selection for today. The server creates it on first read. */
export function useDailyChallenges() {
  return useQuery({
    queryKey: challengeKeys.daily,
    queryFn: () => challengesService.listDailyChallenges(),
    staleTime: 60_000,
  });
}

/** Loads the viewer's points, streak, badges, and recent completions. */
export function useGamificationProfile() {
  return useQuery({
    queryKey: challengeKeys.gamification,
    queryFn: () => challengesService.getGamificationProfile(),
    staleTime: 60_000,
  });
}

/** Completes a challenge once; the server rejects duplicate rewards. */
export function useCompleteChallenge() {
  const queryClient = useQueryClient();

  return useMutation<
    ChallengeCompletionResult,
    Error,
    { dailyChallengeId: string; proofUrl?: string }
  >({
    mutationFn: ({ dailyChallengeId, proofUrl }) =>
      challengesService.completeChallenge(
        dailyChallengeId,
        proofUrl ? { proofUrl } : {},
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: challengeKeys.all });
    },
  });
}
