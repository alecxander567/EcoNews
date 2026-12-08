import type { RequestHandler } from 'express';

import { getMetricsSnapshot } from '../../infrastructure/metrics/metrics';
import { getRequestId } from '../../shared/middleware/request-context.middleware';
import type { ApiFailure } from '../../shared/types/api';
import { asyncHandler } from '../../shared/utils/async-handler';
import { sendSuccess } from '../../shared/utils/response';
import { getLivenessStatus, getReadinessStatus } from './health.service';

export const getLiveness: RequestHandler = (_req, res) => {
  sendSuccess(res, getLivenessStatus());
};

export const getReadiness = asyncHandler(async (_req, res) => {
  const readiness = await getReadinessStatus();

  if (readiness.status !== 'ready') {
    const body: ApiFailure = {
      success: false,
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Service is not ready to accept traffic.',
        details: readiness,
        requestId: getRequestId(res),
      },
    };
    res.status(503).json(body);
    return;
  }

  sendSuccess(res, readiness);
});

/**
 * Backwards-compatible combined health response. Always 200 so existing
 * clients keep working; probes should use /health/live and /health/ready.
 */
export const getHealth = asyncHandler(async (_req, res) => {
  const readiness = await getReadinessStatus();

  sendSuccess(res, {
    ...readiness,
    status: readiness.status === 'ready' ? 'ok' : 'degraded',
    database: readiness.checks.database,
  });
});

export const getMetrics: RequestHandler = (_req, res) => {
  sendSuccess(res, getMetricsSnapshot());
};
