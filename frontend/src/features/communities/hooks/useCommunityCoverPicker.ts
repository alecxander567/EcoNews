import * as ImagePicker from "expo-image-picker";
import { useState } from "react";

import { useUploadCommunityCover } from "./useCommunities";

/**
 * Requests photo-library access, opens the picker for a wide cover image, then
 * uploads the chosen image. The screen only renders the returned state.
 */
export function useCommunityCoverPicker(communityId: string) {
  const upload = useUploadCommunityCover(communityId);
  const [isPicking, setIsPicking] = useState(false);
  const [permissionError, setPermissionError] = useState("");

  const chooseCover = async () => {
    setPermissionError("");
    setIsPicking(true);

    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        setPermissionError(
          "Allow photo access in your device settings to change the cover photo.",
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.7,
      });

      if (result.canceled || result.assets.length === 0) {
        return;
      }

      upload.mutate({ uri: result.assets[0].uri });
    } finally {
      setIsPicking(false);
    }
  };

  return {
    chooseCover,
    isBusy: isPicking || upload.isPending,
    errorMessage:
      permissionError ||
      (upload.isError
        ? upload.error.message || "Could not upload the cover photo."
        : ""),
  };
}
