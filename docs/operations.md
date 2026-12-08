# Operations runbook

Release-hardening guidance for running the EcoNews API and mobile app. It covers
observability, rate limiting, backups and retention, migrations, deployment
variables, and the mobile release checklist.

## Health and readiness

The API exposes probes both at the root and under the versioned prefix:

| Probe             | Endpoint              | Behavior                                              |
| ----------------- | --------------------- | ----------------------------------------------------- |
| Liveness          | `GET /health/live`    | Always `200` while the process runs; no dependencies. |
| Readiness         | `GET /health/ready`   | `200` when the database responds, `503` otherwise.    |
| Combined (legacy) | `GET /health`         | Always `200`; `status` is `ok` or `degraded`.         |
| Metrics           | `GET /health/metrics` | In-process counters snapshot (see below).             |

Use liveness for restart decisions and readiness for load-balancer/rolling
deploy traffic. The combined endpoint is kept for existing clients and must not
be used as a readiness gate.

`GET /health/metrics` returns request counts by HTTP method and status, average
and maximum latency, in-flight requests, process uptime, and error counts by
application error code. It contains no user identifiers or message content. The
registry is per process, so aggregate across instances in the metrics backend.

## Request correlation

Every response carries an `x-request-id` header. A safe client/proxy value
(at most 128 characters of `[A-Za-z0-9._:-]`) is preserved; anything else is
replaced with a generated UUID. The same id is attached to error response bodies
(`error.requestId`) and to structured log entries, so an incident can be traced
from a client report to server logs.

Do not treat the id as trusted input beyond logging: it is sanitized before it is
echoed.

## Logging and error metrics

- Logs are single-line JSON written to stdout (`error` level to stderr).
- `LOG_LEVEL=info` is the production default; `debug` adds per-request lines with
  request id, method, path, status, and duration.
- The error handler records every failure in the metrics registry and logs
  server errors with the request id, method, path, error code, and status.
- Never log request bodies, message content, tokens, or passwords. The current
  logger call sites follow that rule; keep it when adding new ones.

## Rate limiting

All versioned API routes are covered by `GLOBAL_RATE_LIMIT_*` (default 300
requests per minute per client IP), except the health probes. Dedicated buckets
remain for authentication, article writes, submissions, friendships,
communities, messaging, challenges, notifications, reports, and administration.

Responses include `RateLimit-Limit`, `RateLimit-Remaining`, and `RateLimit-Reset`;
a throttled response is `429 RATE_LIMITED` with `Retry-After`.

The limiter is in-memory and per instance. Behind multiple instances the
effective limit is multiplied by the instance count and resets on deploy. A
shared store (for example Redis) is the next step when the API scales beyond a
single process.

Behind a reverse proxy (Render, load balancer), set `TRUST_PROXY` to the number
of trusted hops (usually `1`). Leaving it at `0` while proxied makes every client
share the proxy's IP; setting it too high lets clients spoof their address.

## Backups and retention

Production data lives in Neon PostgreSQL. Recommended baseline:

| Asset            | Mechanism                                            | Retention                                    |
| ---------------- | ---------------------------------------------------- | -------------------------------------------- |
| Database         | Neon point-in-time restore (PITR)                    | Provider window (7 days by default)          |
| Database         | Nightly `pg_dump` to encrypted object storage        | 30 days, plus one monthly copy for 12 months |
| Uploaded media   | Cloudinary/compatible object storage                 | Lifecycle of the asset; delete on takedown   |
| Application logs | Platform log drain to the log provider               | 30 days                                      |
| Audit log        | `admin_logs` table (also covered by DB backups)      | Keep for the life of the account             |
| Push tokens      | `user_push_tokens` (removed on sign-out/invalid FCM) | While the device is registered               |

Notes:

- Refresh-token hashes live in `user_sessions`; restoring an old database copy
  also restores old sessions. Revoke sessions after a restore if in doubt.
- `content_reports` keep moderation metadata and must not be exposed publicly.
- Test a restore at least once per release cycle on a scratch database.
- Media stored by an external provider is not covered by database backups.

## Migrations

PostgreSQL is the only provider: Neon for deployed environments and a local PostgreSQL server for development. The active migration chain is `prisma/migrations`, starting with the baseline `20261208000000_postgres_baseline`. The original MySQL chain is archived under `prisma/migrations-mysql` for history only and must never be applied.

### Verify on a blank database

```bash
# From backend/, against a scratch database (never production):
DIRECT_URL="postgresql://.../econews_replay" DATABASE_URL="postgresql://.../econews_replay" npx prisma migrate deploy
npx prisma migrate status
```

The test suite does this automatically: `npm test` creates `econews_test` on the configured PostgreSQL server if needed and runs `prisma migrate deploy` before the tests. The baseline has been applied to Neon and replayed on a blank database (47 tables).

### Rollback and forward-fix

Prisma migrations are forward-only; there are no generated down migrations.

1. **Failed migration in a deploy:** fix the cause, then either apply a new
   corrective migration or mark the failed attempt with
   `npx prisma migrate resolve --rolled-back <migration>` and redeploy.
2. **Bad but non-destructive change:** ship a new forward-fix migration. This is
   the default and the only safe option for shared environments.
3. **Destructive or corrupting change:** stop writes, restore from Neon PITR or
   the latest logical backup to a new branch, verify, then repoint the service.
4. **Never** run `prisma migrate reset`, `db push --force-reset`, or manual DDL
   against shared or production data.

Every schema change is reviewed for data loss (dropped columns/tables), locking
impact on large tables, and index build cost before it is deployed.

## Deployment environment variables

Backend (Render):

- `NODE_ENV=production`, `PORT` (provided), `API_PREFIX=/api/v1`
- `DATABASE_URL` (Neon pooled connection), `DIRECT_URL` (Neon direct connection
  used by migrations)
- `CORS_ORIGIN` (explicit origins, never `*` in production)
- `TRUST_PROXY=1`, `LOG_LEVEL=info`
- `ACCESS_TOKEN_SECRET` (32+ random characters), `ACCESS_TOKEN_TTL_SECONDS`,
  `REFRESH_TOKEN_TTL_DAYS`
- `GLOBAL_RATE_LIMIT_*` and the per-feature `*_RATE_LIMIT_*` values
- `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` (push is
  disabled when any is missing)
- `INGESTION_*`, provider keys (`GNEWS_API_KEY`, `NEWS_DATA_IO_API_KEY`,
  `THE_GUARDIAN_KEY`, `NASA_API_KEY`, `NEWS_API_KEY`), `GOOGLE_AI_API_KEY`,
  `OPEN_METEO_*` as features are enabled
- `INGESTION_TRIGGER_TOKEN` (long random value) if operational endpoints are used

Mobile (EAS):

- `EXPO_PUBLIC_API_URL` only. Anything prefixed `EXPO_PUBLIC_` is embedded in the
  shipped bundle and must never hold a secret, token, or private key.
- Native push configuration (FCM/APNs credentials) belongs to the EAS project and
  is not committed to the repository.

Secrets are stored in the platform's secret manager, never in `.env` files that
are committed, in `app.json`, or in `EXPO_PUBLIC_*` variables.

## Mobile release checklist

1. Confirm `frontend/.env` contains only `EXPO_PUBLIC_API_URL`.
2. Run `npm run typecheck` in `frontend/` and `backend/`.
3. Smoke-test on a device: sign-in, feed, article, vote/comment, friends,
   communities, messaging, challenges, notifications, reports, admin.
4. Disable network mid-screen and confirm offline/error states and retry.
5. Build an internal Android APK:

   ```bash
   cd frontend
   npx eas build --platform android --profile preview
   ```

   `eas.json` defines `development` (dev client), `preview` (internal
   distribution), and `production` profiles. The build needs an Expo account, an
   `eas.json` project link, and keystore credentials, so it cannot be produced by
   a coding agent in this repository alone.

6. Install the APK on a test device and verify the bundled API URL is the
   intended production/staging host.
