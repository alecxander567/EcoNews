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
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // The logger cannot be initialized before env validation; this is the single bootstrap exception.
  process.stderr.write(`Invalid environment variables: ${JSON.stringify(z.flattenError(parsed.error))}\n`);
  process.exit(1);
}

export const env = parsed.data;

export const corsOrigins: boolean | string[] =
  env.CORS_ORIGIN === '*'
    ? true
    : env.CORS_ORIGIN.split(',')
        .map((origin) => origin.trim())
        .filter(Boolean);
