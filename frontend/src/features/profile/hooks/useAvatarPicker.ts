import * as ImagePicker from "expo-image-picker";
import { useState } from "react";

import { authErrorMessage } from "../../auth/utils/errors";
import { useUploadAvatar } from "./useUploadAvatar";

/**
 * Requests photo-library access, opens the picker, then uploads the chosen
 * image. The screen only renders the returned state.
 */
export function useAvatarPicker() {
  const upload = useUploadAvatar();
  const [isPicking, setIsPicking] = useState(false);
  const [permissionError, setPermissionError] = useState("");

  const chooseAvatar = async () => {
    setPermissionError("");
    setIsPicking(true);

    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        setPermissionError(
          "Allow photo access in your device settings to change your photo.",
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });

      if (result.canceled || result.assets.length === 0) {
        return;
      }

      const asset = result.assets[0];

      upload.mutate({ uri: asset.uri });
    } finally {
      setIsPicking(false);
    }
  };

  return {
    chooseAvatar,
    isBusy: isPicking || upload.isPending,
    errorMessage:
      permissionError ||
      (upload.isError
        ? authErrorMessage(
            upload.error,
            "Could not upload your photo. Please try again.",
          )
        : ""),
  };
}
