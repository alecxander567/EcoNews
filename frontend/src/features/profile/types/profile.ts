/** A photo selected on the device, ready for a multipart upload. */
export interface AvatarAsset {
  uri: string;
}

/** The public profile fields returned after an avatar upload. */
export interface AvatarUploadResult {
  avatarUrl: string | null;
}
