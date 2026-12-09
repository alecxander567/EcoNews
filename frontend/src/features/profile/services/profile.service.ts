import { File } from "expo-file-system";

import { request } from "../../../lib/api/client";
import type { UserProfileAnalytics } from "../types/analytics";
import type { AvatarAsset, AvatarUploadResult } from "../types/profile";

/** Profile API calls. No UI or cache logic lives here. */
export const profileService = {
  getMyAnalytics(signal?: AbortSignal): Promise<UserProfileAnalytics> {
    return request<UserProfileAnalytics>("/users/me/analytics", { signal });
  },

  uploadAvatar(asset: AvatarAsset): Promise<AvatarUploadResult> {
    const form = new FormData();
    // Expo's fetch only serializes strings, Blobs, and expo-file-system files;
    // React Native's `{ uri, name, type }` part is rejected.
    form.append("avatar", new File(asset.uri));

    return request<AvatarUploadResult>("/users/me/avatar", {
      method: "POST",
      form,
    });
  },
};
