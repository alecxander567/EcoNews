import { useMutation, useQueryClient } from "@tanstack/react-query";

import { profileService } from "../services/profile.service";
import type { AvatarAsset, AvatarUploadResult } from "../types/profile";

/** Uploads a new profile photo and refreshes the cached current user. */
export function useUploadAvatar() {
  const queryClient = useQueryClient();

  return useMutation<AvatarUploadResult, Error, AvatarAsset>({
    mutationFn: (asset) => profileService.uploadAvatar(asset),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
    },
  });
}
