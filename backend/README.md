# EcoNews — Express backend

REST API for EcoNews. Node.js + Express + TypeScript, with Prisma persistence. Local development currently uses MySQL; the hosted architecture baseline is Neon PostgreSQL. The article feed is backed by the Phase 2 persistent read model.

## Structure

```text
src/
  app.ts                     # Express app factory
  server.ts                  # Process entrypoint and graceful shutdown
  config/                    # Validated environment variables
  infrastructure/
    database/                # Prisma client and connectivity check
    logging/                 # Structured logger
  shared/
    errors/                  # Shared HTTP error type
    middleware/              # Validation, rate limiting, 404, error handling
    types/                   # Shared API response contracts
    utils/                   # Async handler and response helpers
  modules/
    articles/                # persisted article read model (Phase 2)
    auth/                    # signup, login, refresh rotation, logout
    health/                  # Health check, including database status
    users/                   # Authenticated user contract
prisma/
  schema.prisma              # Implementation source of truth
  migrations/                # Versioned migrations
  seed.ts                    # Idempotent local admin/test identity
tests/
  helpers/                   # Test database, HTTP helpers, cleanup
  auth.test.ts               # Phase 1 API integration tests
  articles.test.ts           # Phase 2 article read-model tests
```

Module boundaries are routes -> controllers -> services -> repositories. Validation and module DTOs stay close to their module. Articles are persisted; other domains remain deferred to later phases.

## Setup

```bash
cd backend
npm install
cp .env.example .env
# Edit .env: set DATABASE_URL, ACCESS_TOKEN_SECRET, and optional SEED_ADMIN_* values
npm run db:migrate
npm run db:seed
npm run dev
```

`npm install` runs `prisma generate` via `postinstall`.

| Variable                    | Default       | Description                                                                         |
| --------------------------- | ------------- | ----------------------------------------------------------------------------------- |
| `NODE_ENV`                  | `development` | `development`, `test` or `production`.                                              |
| `PORT`                      | `3000`        | HTTP port.                                                                          |
| `API_PREFIX`                | `/api/v1`     | Versioned API base path.                                                            |
| `CORS_ORIGIN`               | `*`           | Comma-separated allowed origins; `*` for development only.                          |
| `LOG_LEVEL`                 | `info`        | `debug`, `info`, `warn`, `error`.                                                   |
| `DATABASE_URL`              | required      | Local MySQL connection string, e.g. `mysql://user:password@localhost:3306/econews`. |
| `ACCESS_TOKEN_SECRET`       | required      | HMAC secret of at least 32 characters. Never commit the real value.                 |
| `ACCESS_TOKEN_TTL_SECONDS`  | `900`         | Access-token lifetime in seconds.                                                   |
| `REFRESH_TOKEN_TTL_DAYS`    | `30`          | Refresh-session lifetime in days.                                                   |
| `AUTH_RATE_LIMIT_WINDOW_MS` | `900000`      | Fixed-window size for authentication endpoints.                                     |
| `AUTH_RATE_LIMIT_MAX`       | `30`          | Maximum authentication attempts per window and client.                              |
| `SEED_ADMIN_EMAIL`          | unset         | Optional local seed email. Seed is skipped when any seed value is missing.          |
| `SEED_ADMIN_PASSWORD`       | unset         | Local-only seed password, minimum 8 characters.                                     |
| `SEED_ADMIN_USERNAME`       | unset         | Local seed profile username.                                                        |
| `SEED_ADMIN_DISPLAY_NAME`   | unset         | Local seed profile display name.                                                    |
| `SEED_DEMO_ARTICLES`        | `false`       | Set `true` to seed local demo articles for the persistent feed.                     |

`.env` is gitignored; never commit real credentials. The seed is idempotent: rerunning it keeps the existing identity and ensures the configured roles exist. It does not overwrite the existing password or profile.

## Database provider decision

Phase 1 keeps one Prisma schema and applies it to local MySQL. The models use portable UUID string IDs, explicit relation names, and Prisma enums so the hosted provider can be switched without redesigning the domain. **Before the first production deployment, switch the datasource to PostgreSQL, create a fresh production migration chain against Neon, and verify it on a blank database.** MySQL development migrations must not be treated as production PostgreSQL migrations. Do not maintain two drifting schemas.

## Authentication behavior

- Passwords are hashed with bcrypt (cost 12).
- Access tokens are short-lived HS256 JWTs derived only from the verified server-side user ID.
- Refresh tokens are opaque random values. Only their SHA-256 hashes are stored in `user_sessions`.
- Refresh rotates the session atomically: the old session is conditionally revoked and the replacement is created in one transaction. Reusing an old token fails.
- Logout revokes the presented session. A local client sign-out succeeds even if the API is unreachable.
- Authentication middleware and refresh both reload the account and reject non-`ACTIVE` accounts.
- Responses never include password hashes, refresh-token hashes, or session metadata.
- Authentication endpoints are rate-limited in-process. A shared limiter is required when the API scales beyond one instance.

## Endpoints

| Method | Path                          | Description                                                             |
| ------ | ----------------------------- | ----------------------------------------------------------------------- |
| GET    | `/health`                     | Health check with database status.                                      |
| GET    | `/api/v1/health`              | Versioned health check with database status.                            |
| POST   | `/api/v1/auth/signup`         | Create an identity and issue a session.                                 |
| POST   | `/api/v1/auth/login`          | Authenticate and issue a session.                                       |
| POST   | `/api/v1/auth/refresh`        | Rotate a refresh token and issue new tokens.                            |
| POST   | `/api/v1/auth/logout`         | Revoke the presented refresh session.                                   |
| GET    | `/api/v1/users/me`            | Current authenticated user; requires a bearer access token.             |
| GET    | `/api/v1/articles`            | Paginated persisted feed; `category` (slug), `search`, `page`, `limit`. |
| GET    | `/api/v1/articles/categories` | Article categories ordered by name.                                     |
| GET    | `/api/v1/articles/:id`        | Published article detail with categories, tags, and source.             |

Responses: `{ "success": true, "data": ... }` and `{ "success": false, "error": { "code", "message", "details" } }`.

## Article read model

Phase 2 persists the news domain: sources, articles, categories, tags, category/tag assignments, and article views. The API always filters to `PUBLISHED` articles, sorts newest-first by publication date (then creation date and id for stable pagination), and maps every response through explicit DTOs. `category` accepts a lowercase category slug; invalid slugs, page numbers, limits, and empty search values return `VALIDATION_ERROR`.

`npm run db:seed` always upserts the six reference categories. Set `SEED_DEMO_ARTICLES=true` to also upsert the six local demo articles by canonical URL. Article creation by users is intentionally not exposed; submissions arrive with Phase 3. Canonical URLs are unique at the database level. `article_views` is migrated but not yet written to.

## Scripts

- `npm run dev` — tsx watch mode
- `npm run build` — compile to `dist/`
- `npm start` — run compiled output
- `npm run typecheck` — TypeScript check
- `npm test` — run the Vitest integration suite
- `npm run test:watch` — watch mode for tests
- `npm run prisma:generate` — regenerate Prisma Client
- `npm run db:migrate` — create/apply a development migration
- `npm run db:seed` — seed the optional local admin/test identity
- `npm run db:studio` — open Prisma Studio

## Tests

Tests run against a separate database named `econews_test`, derived from `DATABASE_URL`. Set `TEST_DATABASE_URL` to override it. The global setup creates the database if needed and applies all migrations with `prisma migrate deploy`; each test clears Phase 1 and Phase 2 tables in foreign-key-safe order.

Coverage includes duplicate email/username, invalid email and password, refresh rotation and old-token reuse, expired and revoked sessions, suspended-account access, missing/invalid bearer tokens, absence of password/refresh hashes from responses, article pagination and ordering, slug category filtering, title/summary/excerpt search, malformed article queries, missing/archived article details, category ordering, DTO shape, and canonical-URL uniqueness.

## Status

Phase 1 (identity and authentication) and Phase 2 (persistent article read model) are implemented. The six identity tables and seven news read-model tables are migrated, auth/users and article endpoints are tested, category seeding is idempotent, and optional local demo articles are available behind `SEED_DEMO_ARTICLES=true`. PostgreSQL migration, shared rate limiting, email verification, password reset, article interactions/submissions, ingestion, article-view recording, and push/email providers are deferred to later phases.
