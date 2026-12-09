import type { RequestHandler } from 'express';
import multer from 'multer';

import { HttpError } from '../errors/http-error';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
      callback(new HttpError(400, 'Upload a JPEG, PNG, or WebP image.', 'UNSUPPORTED_IMAGE_TYPE'));
      return;
    }

    callback(null, true);
  },
});

/**
 * Parses one image from a multipart body into memory. The provider request
 * then streams the buffer; files are never written to local disk.
 */
export function createImageUploadMiddleware(fieldName: string): RequestHandler {
  return (req, res, next) => {
    imageUpload.single(fieldName)(req, res, (error: unknown) => {
      if (!error) {
        next();
        return;
      }

      if (error instanceof HttpError) {
        next(error);
        return;
      }

      if (error instanceof multer.MulterError) {
        next(
          new HttpError(
            400,
            error.code === 'LIMIT_FILE_SIZE'
              ? 'The image must be 5 MB or smaller.'
              : 'The image upload is invalid.',
            'INVALID_IMAGE_UPLOAD',
          ),
        );
        return;
      }

      next(error as Error);
    });
  };
}
