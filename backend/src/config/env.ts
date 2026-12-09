import 'dotenv/config';
import { z } from 'zod';

/** Treats an empty environment value as unset while still validating the range. */
function optionalCoordinate(min: number, max: number) {
  return z.preprocess(
    (value) => (value === '' || value === null || value === undefined ? undefined : value),
    z.coerce.number().min(min).max(max).optional(),
  );
}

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
  // Number of trusted reverse-proxy hops in front of the API. Required for the
  // real client IP (and therefore rate limiting) behind Render or similar.
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
  DATABASE_URL: z.string().min(1),
  // DIRECT_URL: z.string().url().optional(),
  ACCESS_TOKEN_SECRET: z.string().min(32),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().max(365).default(30),
  // Broad per-IP protection for every versioned API route (health probes excluded).
  GLOBAL_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  GLOBAL_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900_000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),
  // Password reset uses a 6-digit emailed code and, after verification, a
  // short-lived single-use ticket. Neither value is stored in plain text.
  PASSWORD_RESET_CODE_TTL_MINUTES: z.coerce.number().int().positive().max(60).default(10),
  PASSWORD_RESET_TOKEN_TTL_MINUTES: z.coerce.number().int().positive().max(60).default(10),

  // Brevo transactional email. Password reset requests return the same generic
  // response when this is unconfigured; the request is only logged.
  BREVO_API_KEY: z.string().trim().optional(),
  BREVO_SENDER_EMAIL: z.string().trim().optional(),
  BREVO_SENDER_NAME: z.string().trim().min(1).default('EcoNews'),
  BREVO_TIMEOUT_MS: z.coerce.number().int().positive().max(30_000).default(10_000),
  ARTICLE_WRITE_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(600_000),
  ARTICLE_WRITE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
  ARTICLE_SUBMISSION_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(3_600_000),
  ARTICLE_SUBMISSION_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  // Link previews are read-only but fetch an external page, so they get their
  // own quota instead of sharing the strict submission limit.
  ARTICLE_PREVIEW_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900_000),
  ARTICLE_PREVIEW_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(60),
  FRIEND_WRITE_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(600_000),
  FRIEND_WRITE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(60),
  // Profile writes, including avatar uploads.
  PROFILE_WRITE_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(600_000),
  PROFILE_WRITE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  COMMUNITY_WRITE_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(600_000),
  COMMUNITY_WRITE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
  MESSAGE_WRITE_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  MESSAGE_WRITE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),

  // Challenge completions and daily-selection generation writes.
  CHALLENGE_WRITE_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  CHALLENGE_WRITE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(60),
  // Generates each day's shared challenge selection (and notifies users) after
  // CHALLENGE_GENERATION_HOUR_UTC. Without this the selection is created lazily
  // by the first API request, which makes the notification arrive late.
  CHALLENGE_SCHEDULER_ENABLED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  CHALLENGE_GENERATION_HOUR_UTC: z.coerce.number().int().min(0).max(23).default(0),
  CHALLENGE_SCHEDULER_INTERVAL_MINUTES: z.coerce.number().int().positive().max(1440).default(15),

  // Notification read state and push-token registration writes.
  NOTIFICATION_WRITE_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  NOTIFICATION_WRITE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
  PUSH_DELIVERY_MAX_ATTEMPTS: z.coerce.number().int().positive().max(5).default(2),

  // Content report submissions and administrative moderation writes.
  REPORT_WRITE_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(600_000),
  REPORT_WRITE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),
  ADMIN_WRITE_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  ADMIN_WRITE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),

  // Cloudinary image hosting. Avatar uploads answer 503 while any value is missing.
  CLOUDINARY_CLOUD_NAME: z.string().trim().optional(),
  CLOUDINARY_API_KEY: z.string().trim().optional(),
  CLOUDINARY_API_SECRET: z.string().trim().optional(),
  CLOUDINARY_UPLOAD_FOLDER: z.string().trim().min(1).default('econews/avatars'),
  CLOUDINARY_TIMEOUT_MS: z.coerce.number().int().positive().max(60_000).default(15_000),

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
  URL_PREVIEW_TIMEOUT_MS: z.coerce.number().int().positive().max(30_000).default(10_000),
  URL_PREVIEW_MAX_BYTES: z.coerce.number().int().positive().max(5_242_880).default(1_048_576),
  URL_PREVIEW_MAX_REDIRECTS: z.coerce.number().int().min(0).max(10).default(3),

  // Open-Meteo weather used to generate the shared daily challenge selection.
  // Without latitude/longitude the provider is disabled and no challenges are generated.
  OPEN_METEO_API_KEY: z.string().optional(),
  OPEN_METEO_LATITUDE: optionalCoordinate(-90, 90),
  OPEN_METEO_LONGITUDE: optionalCoordinate(-180, 180),
  OPEN_METEO_TIMEZONE: z.string().min(1).default('auto'),
  OPEN_METEO_TIMEOUT_MS: z.coerce.number().int().positive().max(30_000).default(5_000),
  OPEN_METEO_BASE_URL: z.string().url().default('https://api.open-meteo.com/v1/forecast'),

  // Google AI (Gemini) generates the daily challenge text. The deterministic
  // weather selection remains the fallback when generation is unavailable.
  GOOGLE_AI_API_KEY: z.string().optional(),
  GOOGLE_AI_MODEL: z.string().min(1).default('gemini-3.5-flash-lite'),
  GOOGLE_AI_TIMEOUT_MS: z.coerce.number().int().positive().max(60_000).default(15_000),
  GOOGLE_AI_BASE_URL: z.string().url().default('https://generativelanguage.googleapis.com/v1beta'),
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
