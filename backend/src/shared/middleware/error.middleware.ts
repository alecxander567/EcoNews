import type { ErrorRequestHandler } from 'express';

import { logger } from '../../infrastructure/logging/logger';
import type { ApiFailure } from '../types/api';
import { HttpError } from '../errors/http-error';

export const errorMiddleware: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    const body: ApiFailure = {
      success: false,
      error: { code: err.code, message: err.message, details: err.details },
    };
    res.status(err.status).json(body);
    return;
  }

  logger.error('Unhandled request error', {
    name: err instanceof Error ? err.name : 'UnknownError',
    message: err instanceof Error ? err.message : String(err),
  });

  const body: ApiFailure = {
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'Unexpected server error.' },
  };
  res.status(500).json(body);
};
