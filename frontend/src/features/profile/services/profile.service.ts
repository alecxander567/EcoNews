import { request } from "../../../lib/api/client";
import type { UserProfileAnalytics } from "../types/analytics";

/** Profile API calls. No UI or cache logic lives here. */
export const profileService = {
  getMyAnalytics(signal?: AbortSignal): Promise<UserProfileAnalytics> {
    return request<UserProfileAnalytics>("/users/me/analytics", { signal });
  },
};
