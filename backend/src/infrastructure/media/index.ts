import { env } from '../../config/env';
import { CloudinaryMediaStorage } from './cloudinary.provider';
import type { ImageUploadInput, MediaStorage, UploadedMedia } from './media.types';

/** Stands in while Cloudinary credentials are absent so the API still boots. */
class DisabledMediaStorage implements MediaStorage {
  readonly name = 'disabled';

  isConfigured(): boolean {
    return false;
  }

  async uploadImage(_input: ImageUploadInput): Promise<UploadedMedia> {
    throw new Error('Media storage is not configured.');
  }
}

function createMediaStorage(): MediaStorage {
  if (env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET) {
    return new CloudinaryMediaStorage({
      cloudName: env.CLOUDINARY_CLOUD_NAME,
      apiKey: env.CLOUDINARY_API_KEY,
      apiSecret: env.CLOUDINARY_API_SECRET,
      folder: env.CLOUDINARY_UPLOAD_FOLDER,
      timeoutMs: env.CLOUDINARY_TIMEOUT_MS,
    });
  }

  return new DisabledMediaStorage();
}

export const mediaStorage: MediaStorage = createMediaStorage();

export type { ImageUploadInput, MediaStorage, UploadedMedia } from './media.types';
