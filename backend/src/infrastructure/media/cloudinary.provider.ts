import { createHash } from 'node:crypto';

import { HttpError } from '../../shared/errors/http-error';
import type { ImageUploadInput, MediaStorage, UploadedMedia } from './media.types';

interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  folder: string;
  timeoutMs: number;
}

interface CloudinaryResponse {
  secure_url?: string;
  public_id?: string;
}

/** Cloudinary signs every upload parameter except the file and the API key. */
function sign(params: Record<string, string | number>, apiSecret: string): string {
  const payload = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');

  return createHash('sha1').update(`${payload}${apiSecret}`).digest('hex');
}

/**
 * Cloudinary image adapter using the signed upload HTTP API. The backend does
 * not need the SDK; the API secret never leaves the server.
 */
export class CloudinaryMediaStorage implements MediaStorage {
  readonly name = 'cloudinary';

  constructor(private readonly config: CloudinaryConfig) {}

  isConfigured(): boolean {
    return Boolean(this.config.cloudName && this.config.apiKey && this.config.apiSecret);
  }

  async uploadImage(input: ImageUploadInput): Promise<UploadedMedia> {
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = input.folder ?? this.config.folder;
    const signature = sign({ folder, timestamp }, this.config.apiSecret);

    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(input.buffer)], { type: input.mimeType }),
      input.filename ?? 'upload',
    );
    form.append('api_key', this.config.apiKey);
    form.append('timestamp', String(timestamp));
    form.append('folder', folder);
    form.append('signature', signature);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.config.timeoutMs);

    try {
      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(this.config.cloudName)}/image/upload`,
        { method: 'POST', body: form, signal: controller.signal },
      );

      if (!response.ok) {
        throw new HttpError(502, 'The image could not be uploaded.', 'MEDIA_UPLOAD_FAILED');
      }

      const payload = (await response.json().catch(() => null)) as CloudinaryResponse | null;

      if (!payload?.secure_url) {
        throw new HttpError(502, 'The image could not be uploaded.', 'MEDIA_UPLOAD_FAILED');
      }

      return { url: payload.secure_url, publicId: payload.public_id ?? '' };
    } catch (error) {
      if (error instanceof HttpError) {
        throw error;
      }

      throw new HttpError(502, 'The image could not be uploaded.', 'MEDIA_UPLOAD_FAILED');
    } finally {
      clearTimeout(timeout);
    }
  }
}
