import type { ErrorRequestHandler } from 'express';

import { logger } from '../../infrastructure/logging/logger';
import { recordError } from '../../infrastructure/metrics/metrics';
import { getRequestId } from '../middleware/request-context.middleware';
import type { ApiFailure } from '../types/api';
import { HttpError } from '../errors/http-error';

export const errorMiddleware: ErrorRequestHandler = (err, req, res, _next) => {
  const requestId = getRequestId(res);

  if (err instanceof HttpError) {
    recordError(err.code);

    if (err.status >= 500) {
      logger.error('Request error', {
        requestId,
        method: req.method,
        path: req.originalUrl,
        code: err.code,
        status: err.status,
        message: err.message,
      });
    }

    const body: ApiFailure = {
      success: false,
      error: { code: err.code, message: err.message, details: err.details, requestId },
    };
    res.status(err.status).json(body);
    return;
  }

  recordError('INTERNAL_ERROR');
  logger.error('Unhandled request error', {
    requestId,
    method: req.method,
    path: req.originalUrl,
    name: err instanceof Error ? err.name : 'UnknownError',
    message: err instanceof Error ? err.message : String(err),
  });

  const body: ApiFailure = {
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'Unexpected server error.', requestId },
  };
  res.status(500).json(body);
};
