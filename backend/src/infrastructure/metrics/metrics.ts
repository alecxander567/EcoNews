/**
 * Minimal in-process metrics registry.
 *
 * It intentionally has no dependency and no provider: the HTTP layer records
 * counters here and the health module exposes a snapshot. When the API grows
 * beyond one instance this is replaced by a real metrics backend without
 * changing the recording call sites.
 */

const startedAt = Date.now();

const http = {
  requests: 0,
  inFlight: 0,
  byStatus: new Map<string, number>(),
  byMethod: new Map<string, number>(),
  durationMsTotal: 0,
  durationMsMax: 0,
};

const errors = new Map<string, number>();

// Bounded label cardinality: statuses and HTTP methods are naturally small, but
// error codes come from request input and must never grow the registry without
// limit.
const MAX_ERROR_CODE_LABELS = 100;

function increment(map: Map<string, number>, key: string, max = Number.POSITIVE_INFINITY): void {
  if (!map.has(key) && map.size >= max) {
    return;
  }
  map.set(key, (map.get(key) ?? 0) + 1);
}

export function beginHttpRequest(): void {
  http.inFlight += 1;
}

export function recordHttpRequest(method: string, status: number, durationMs: number): void {
  http.requests += 1;
  http.inFlight = Math.max(0, http.inFlight - 1);
  http.durationMsTotal += durationMs;
  http.durationMsMax = Math.max(http.durationMsMax, durationMs);
  increment(http.byStatus, String(status));
  increment(http.byMethod, method.toUpperCase());
}

export function recordError(code: string): void {
  increment(errors, code || 'ERROR', MAX_ERROR_CODE_LABELS);
}

export interface MetricsSnapshot {
  startedAt: string;
  uptimeSeconds: number;
  http: {
    requests: number;
    inFlight: number;
    byStatus: Record<string, number>;
    byMethod: Record<string, number>;
    averageDurationMs: number;
    maxDurationMs: number;
  };
  errors: Record<string, number>;
}

export function getMetricsSnapshot(): MetricsSnapshot {
  return {
    startedAt: new Date(startedAt).toISOString(),
    uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
    http: {
      requests: http.requests,
      inFlight: http.inFlight,
      byStatus: Object.fromEntries(http.byStatus),
      byMethod: Object.fromEntries(http.byMethod),
      averageDurationMs:
        http.requests === 0 ? 0 : Math.round((http.durationMsTotal / http.requests) * 100) / 100,
      maxDurationMs: Math.round(http.durationMsMax * 100) / 100,
    },
    errors: Object.fromEntries(errors),
  };
}

/** Test-only reset so assertions do not depend on metrics left by other cases. */
export function resetMetrics(): void {
  http.requests = 0;
  http.inFlight = 0;
  http.byStatus.clear();
  http.byMethod.clear();
  http.durationMsTotal = 0;
  http.durationMsMax = 0;
  errors.clear();
}
