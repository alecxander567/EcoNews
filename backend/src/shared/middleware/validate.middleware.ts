import type { RequestHandler } from 'express';
import { z, type ZodType } from 'zod';

import { HttpError } from '../errors/http-error';

/** Parses untrusted request data with Zod and exposes the typed result via res.locals. */
export function validate(
  schema: ZodType,
  source: 'body' | 'query' | 'params',
  localsKey: string,
): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      next(
        new HttpError(
          400,
          'Validation failed.',
          'VALIDATION_ERROR',
          z.flattenError(result.error),
        ),
      );
      return;
    }

    res.locals[localsKey] = result.data;
    next();
  };
}
