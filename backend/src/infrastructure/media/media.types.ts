export interface ImageUploadInput {
  buffer: Buffer;
  mimeType: string;
  filename?: string;
  /** Destination folder at the provider. Defaults to the configured folder. */
  folder?: string;
}

export interface UploadedMedia {
  url: string;
  publicId: string;
}

/** Contract for image hosting so use cases never depend on a specific provider. */
export interface MediaStorage {
  readonly name: string;
  isConfigured(): boolean;
  uploadImage(input: ImageUploadInput): Promise<UploadedMedia>;
}
