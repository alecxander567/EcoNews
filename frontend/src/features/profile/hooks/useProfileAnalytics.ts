import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { profileService } from "../services/profile.service";
import type { UserProfileAnalytics } from "../types/analytics";

export const profileAnalyticsQueryKey = ["profile", "analytics"] as const;

/** Loads the authenticated user's reading and bookmarking interest analytics. */
export function useProfileAnalytics(): UseQueryResult<
  UserProfileAnalytics,
  Error
> {
  return useQuery({
    queryKey: profileAnalyticsQueryKey,
    queryFn: ({ signal }) => profileService.getMyAnalytics(signal),
  });
}
