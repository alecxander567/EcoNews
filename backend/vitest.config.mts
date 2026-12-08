import 'dotenv/config';

import { defineConfig } from 'vitest/config';

import { getTestDatabaseUrl } from './tests/helpers/test-database.js';

const testDatabaseUrl = getTestDatabaseUrl();

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    fileParallelism: false,
    globalSetup: ['./tests/global-setup.ts'],
    env: {
      NODE_ENV: 'test',
      PORT: '3000',
      DATABASE_URL: testDatabaseUrl,
      DIRECT_URL: testDatabaseUrl,
      ACCESS_TOKEN_SECRET: 'test-access-token-secret-at-least-32-characters',
      ACCESS_TOKEN_TTL_SECONDS: '900',
      REFRESH_TOKEN_TTL_DAYS: '30',
      AUTH_RATE_LIMIT_WINDOW_MS: '900000',
      AUTH_RATE_LIMIT_MAX: '30',
      LOG_LEVEL: 'error',
      INGESTION_TRIGGER_TOKEN: 'test-ingestion-trigger-token-123456',
      // Never call live AI or weather providers from tests; individual tests inject fakes.
      GOOGLE_AI_API_KEY: '',
      OPEN_METEO_LATITUDE: '',
      OPEN_METEO_LONGITUDE: '',
    },
    testTimeout: Number(process.env.TEST_TIMEOUT_MS ?? 20_000),
    hookTimeout: Number(process.env.TEST_HOOK_TIMEOUT_MS ?? 30_000),
  },
});
