import type { Response } from 'express';

import type { ApiSuccess } from '../types/api';

export function sendSuccess<T>(res: Response, data: T, status = 200): void {
  const body: ApiSuccess<T> = { success: true, data };
  res.status(status).json(body);
}
