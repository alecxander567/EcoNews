import type { RequestHandler } from 'express';

import { HttpError } from '../errors/http-error';

export const notFoundMiddleware: RequestHandler = (req, _res, next) => {
  next(new HttpError(404, `Route ${req.method} ${req.originalUrl} not found.`, 'ROUTE_NOT_FOUND'));
};
