import 'dotenv/config';
import { z } from 'zod';

/**
 * Central, validated environment configuration.
 * Local MySQL is used for development; other provider variables are added as features land.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().max(65535).default(3000),
  API_PREFIX: z.string().startsWith('/').default('/api/v1'),
  CORS_ORIGIN: z.string().min(1).default('*'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  DATABASE_URL: z.string().min(1),
  // DIRECT_URL: z.string().url().optional(),
  ACCESS_TOKEN_SECRET: z.string().min(32),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().max(365).default(30),
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900_000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),
  ARTICLE_WRITE_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(600_000),
  ARTICLE_WRITE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
  ARTICLE_SUBMISSION_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(3_600_000),
  ARTICLE_SUBMISSION_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  FRIEND_WRITE_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(600_000),
  FRIEND_WRITE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(60),
  COMMUNITY_WRITE_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(600_000),
  COMMUNITY_WRITE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
  MESSAGE_WRITE_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  MESSAGE_WRITE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),

  // Challenge completions and daily-selection generation writes.
  CHALLENGE_WRITE_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  CHALLENGE_WRITE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(60),

  // Notification read state and push-token registration writes.
  NOTIFICATION_WRITE_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  NOTIFICATION_WRITE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
  PUSH_DELIVERY_MAX_ATTEMPTS: z.coerce.number().int().positive().max(5).default(2),

  // Firebase Cloud Messaging service account. Push is disabled when any value is missing.
  FIREBASE_PROJECT_ID: z.string().optional(),
  FIREBASE_CLIENT_EMAIL: z.string().optional(),
  FIREBASE_PRIVATE_KEY: z.string().optional(),

  // Phase 9 scheduled news ingestion. Disabled unless explicitly enabled.
  INGESTION_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  // 10080 minutes is one week, so a weekly refresh is expressible directly.
  INGESTION_INTERVAL_MINUTES: z.coerce.number().int().positive().max(10_080).default(30),
  INGESTION_TIMEOUT_MS: z.coerce.number().int().positive().max(60_000).default(10_000),
  INGESTION_MAX_ITEMS_PER_SOURCE: z.coerce.number().int().positive().max(200).default(50),
  // Shared secret for the manual ingestion trigger. The endpoint is disabled when unset.
  INGESTION_TRIGGER_TOKEN: z.string().min(16).optional(),
  NEWS_API_KEY: z.string().optional(),
  // Per-provider keys. Each adapter stays disabled (and its source fails with a
  // clear health error) while the corresponding key is unset.
  GNEWS_API_KEY: z.string().optional(),
  NEWS_DATA_IO_API_KEY: z.string().optional(),
  THE_GUARDIAN_KEY: z.string().optional(),
  NASA_API_KEY: z.string().optional(),

  // Phase 9 SSRF-safe URL previews.
  URL_PREVIEW_TIMEOUT_MS: z.coerce.number().int().positive().max(30_000).default(5_000),
  URL_PREVIEW_MAX_BYTES: z.coerce.number().int().positive().max(5_242_880).default(1_048_576),
  URL_PREVIEW_MAX_REDIRECTS: z.coerce.number().int().min(0).max(10).default(3),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // The logger cannot be initialized before env validation; this is the single bootstrap exception.
  process.stderr.write(
    `Invalid environment variables: ${JSON.stringify(z.flattenError(parsed.error))}\n`,
  );
  process.exit(1);
}

export const env = parsed.data;

export const corsOrigins: boolean | string[] =
  env.CORS_ORIGIN === '*'
    ? true
    : env.CORS_ORIGIN.split(',')
        .map((origin) => origin.trim())
        .filter(Boolean);
