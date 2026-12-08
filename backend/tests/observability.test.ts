import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { resetMetrics } from '../src/infrastructure/metrics/metrics';
import { API, app } from './helpers/http';

beforeEach(() => {
  resetMetrics();
});

describe('health probes', () => {
  it('reports liveness without touching dependencies', async () => {
    const response = await request(app).get('/health/live');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.status).toBe('ok');
    expect(response.body.data.service).toBe('econews-api');
    expect(typeof response.body.data.uptimeSeconds).toBe('number');
  });

  it('reports readiness with the database up', async () => {
    const response = await request(app).get('/health/ready');

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('ready');
    expect(response.body.data.checks.database).toBe('up');
  });

  it('keeps the combined health response for existing clients', async () => {
    const response = await request(app).get(`${API}/health`);

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('ok');
    expect(response.body.data.database).toBe('up');
  });
});

describe('request correlation', () => {
  it('echoes a safe client-supplied request id', async () => {
    const response = await request(app).get('/health/live').set('x-request-id', 'trace-123');

    expect(response.headers['x-request-id']).toBe('trace-123');
  });

  it('replaces an unsafe request id', async () => {
    const response = await request(app)
      .get('/health/live')
      .set('x-request-id', 'not safe <script>');

    expect(response.headers['x-request-id']).not.toBe('not safe <script>');
    expect(response.headers['x-request-id']).toMatch(/^[A-Za-z0-9._:-]+$/);
  });

  it('includes the request id in error responses', async () => {
    const response = await request(app)
      .get(`${API}/missing-route`)
      .set('x-request-id', 'trace-404');

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('ROUTE_NOT_FOUND');
    expect(response.body.error.requestId).toBe('trace-404');
    expect(response.headers['x-request-id']).toBe('trace-404');
  });
});

describe('metrics', () => {
  it('counts requests, status codes, and error codes', async () => {
    await request(app).get('/health/live');
    await request(app).get(`${API}/missing-route`);

    const response = await request(app).get(`${API}/health/metrics`);

    expect(response.status).toBe(200);
    const metrics = response.body.data;
    expect(metrics.http.requests).toBeGreaterThanOrEqual(2);
    expect(metrics.http.byStatus['200']).toBeGreaterThanOrEqual(1);
    expect(metrics.http.byStatus['404']).toBeGreaterThanOrEqual(1);
    expect(metrics.http.byMethod['GET']).toBeGreaterThanOrEqual(2);
    expect(metrics.errors.ROUTE_NOT_FOUND).toBeGreaterThanOrEqual(1);
  });
});
