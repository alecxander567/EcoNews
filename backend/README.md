# EcoNews — Express backend

REST API for EcoNews. Node.js + Express + TypeScript, with Prisma persistence. PostgreSQL is the only database provider: Neon hosts the deployed database and a local PostgreSQL server is used for development. The article feed is backed by the Phase 2 persistent read model, Phase 3 adds votes, comments, bookmarks, and user submissions, Phase 4 adds public profiles, profile updates, and mutual friendships, Phase 7 adds daily challenges and gamification, Phase 8 adds the notification inbox and push-token registry, Phase 9 adds scheduled news ingestion and SSRF-safe URL previews, Phase 10 adds content reporting, moderation queues, platform-role administration, and audit logging, and profile analytics summarize the caller's reading and bookmarking interests.

## Structure

```text
src/
  app.ts                     # Express app factory
  server.ts                  # Process entrypoint and graceful shutdown
  config/                    # Validated environment variables
  infrastructure/
    database/                # Prisma client and connectivity check
    logging/                 # Structured logger
    metrics/                 # In-process request/error counters exposed by the health module
    news/                    # News provider adapters, feed/HTML parsing, URL safety
    push/                    # Replaceable push provider + FCM HTTP v1 adapter
  scheduler/                 # Opt-in in-process news ingestion scheduler
  sockets/                   # Authenticated Socket.IO gateway and event contracts
  shared/
    errors/                  # Shared HTTP error type
    middleware/              # Request context, validation, rate limiting, 404, error handling
    types/                   # Shared API response contracts
    utils/                   # Async handler and response helpers
  modules/
    articles/                # read model plus votes, comments, bookmarks, submissions
    auth/                    # signup, login, refresh rotation, logout
    challenges/              # daily selection, completion, points, streaks, badges
    friends/                 # friend requests, friendships, block-aware lookups
    health/                  # Liveness, readiness, metrics, and combined status
    messages/                # conversations, message history, read receipts
    moderation/              # content reports, admin queue, roles, audit log
    notifications/           # inbox, read state, push-token registry, emission
    users/                   # current user, public profiles, profile updates
prisma/
  schema.prisma              # Implementation source of truth
  migrations/                # Versioned migrations
  seed.ts                    # Idempotent local admin/test identity
tests/
  helpers/                   # Test database, HTTP helpers, cleanup
  auth.test.ts               # Phase 1 API integration tests
  articles.test.ts           # Phase 2 article read-model tests
  article-interactions.test.ts # Phase 3 interaction and submission tests
  friends.test.ts            # Phase 4 profile and friendship tests
  communities.test.ts        # Phase 5 community, post, and moderation tests
  messaging.test.ts          # Phase 6 REST and Socket.IO messaging tests
  challenges.test.ts         # Phase 7 challenge, points, streak, and retry tests
  challenges-scheduler.test.ts # Scheduler ticks, daily fan-out, and notification backfill
  notifications.test.ts      # Phase 8 inbox, token ownership, dedupe, and push tests
  news-ingestion.test.ts     # Phase 9 ingestion, health, and SSRF preview tests
  moderation.test.ts         # Phase 10 reports, queue, roles, and audit tests
  article-submission-review.test.ts # Phase 10 submission approval and overview tests
  observability.test.ts      # Phase 11 request correlation, probes, and metrics tests
```

Module boundaries are routes -> controllers -> services -> repositories. Validation and module DTOs stay close to their module. Identity, articles, interactions, profiles/friendships, communities, messaging, challenges/gamification, notifications, and governance are persisted; later domains remain deferred to later phases.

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

| Variable                                       | Default                 | Description                                                                             |
| ---------------------------------------------- | ----------------------- | --------------------------------------------------------------------------------------- |
| `NODE_ENV`                                     | `development`           | `development`, `test` or `production`.                                                  |
| `PORT`                                         | `3000`                  | HTTP port.                                                                              |
| `API_PREFIX`                                   | `/api/v1`               | Versioned API base path.                                                                |
| `CORS_ORIGIN`                                  | `*`                     | Comma-separated allowed origins; `*` for development only.                              |
| `LOG_LEVEL`                                    | `info`                  | `debug`, `info`, `warn`, `error`.                                                       |
| `TRUST_PROXY`                                  | `0`                     | Trusted reverse-proxy hops; set `1` behind Render so rate limits use the client IP.     |
| `DATABASE_URL`                                 | required                | PostgreSQL connection string (Neon pooled URL in production).                           |
| `DIRECT_URL`                                   | required for migrations | Direct PostgreSQL connection used by Prisma migrations; defaults to the database host.  |
| `ACCESS_TOKEN_SECRET`                          | required                | HMAC secret of at least 32 characters. Never commit the real value.                     |
| `ACCESS_TOKEN_TTL_SECONDS`                     | `900`                   | Access-token lifetime in seconds.                                                       |
| `REFRESH_TOKEN_TTL_DAYS`                       | `30`                    | Refresh-session lifetime in days.                                                       |
| `GLOBAL_RATE_LIMIT_WINDOW_MS`                  | `60000`                 | Broad fixed window for every versioned API route (health excluded).                     |
| `GLOBAL_RATE_LIMIT_MAX`                        | `300`                   | Maximum requests per window and client IP before `429`.                                 |
| `AUTH_RATE_LIMIT_WINDOW_MS`                    | `900000`                | Fixed-window size for authentication endpoints.                                         |
| `AUTH_RATE_LIMIT_MAX`                          | `30`                    | Maximum authentication attempts per window and client.                                  |
| `PASSWORD_RESET_CODE_TTL_MINUTES`              | `10`                    | Lifetime of the emailed 6-digit password-reset code, in minutes.                        |
| `PASSWORD_RESET_TOKEN_TTL_MINUTES`             | `10`                    | Lifetime of the reset ticket issued after code verification, in minutes.                |
| `BREVO_API_KEY`                                | unset                   | Brevo API key. Reset emails are skipped and logged when unset, never surfaced.          |
| `BREVO_SENDER_EMAIL`                           | unset                   | Verified Brevo sender address; required with the API key to send.                       |
| `BREVO_SENDER_NAME`                            | `EcoNews`               | Sender display name on transactional email.                                             |
| `BREVO_TIMEOUT_MS`                             | `10000`                 | Brevo HTTP request timeout in milliseconds.                                             |
| `ARTICLE_WRITE_RATE_LIMIT_WINDOW_MS`           | `600000`                | Fixed-window size for votes, bookmarks, and comment writes.                             |
| `ARTICLE_WRITE_RATE_LIMIT_MAX`                 | `120`                   | Maximum article interaction writes per window and client.                               |
| `ARTICLE_SUBMISSION_RATE_LIMIT_WINDOW_MS`      | `3600000`               | Fixed-window size for article submissions.                                              |
| `ARTICLE_SUBMISSION_RATE_LIMIT_MAX`            | `10`                    | Maximum article submissions per window and client.                                      |
| `ARTICLE_PREVIEW_RATE_LIMIT_WINDOW_MS`         | `900000`                | Fixed-window size for link-preview fetches.                                             |
| `ARTICLE_PREVIEW_RATE_LIMIT_MAX`               | `60`                    | Maximum link-preview fetches per window and client.                                     |
| `FRIEND_WRITE_RATE_LIMIT_WINDOW_MS`            | `600000`                | Fixed-window size for friend-request and friendship writes.                             |
| `FRIEND_WRITE_RATE_LIMIT_MAX`                  | `60`                    | Maximum friend writes per window and client.                                            |
| `COMMUNITY_WRITE_RATE_LIMIT_WINDOW_MS`         | `600000`                | Fixed-window size for community membership, post, vote, comment, and moderation writes. |
| `COMMUNITY_WRITE_RATE_LIMIT_MAX`               | `120`                   | Maximum community writes per window and client.                                         |
| `MESSAGE_WRITE_RATE_LIMIT_WINDOW_MS`           | `60000`                 | Fixed-window size for conversation, message, and read-receipt writes.                   |
| `MESSAGE_WRITE_RATE_LIMIT_MAX`                 | `120`                   | Maximum messaging writes per window and client.                                         |
| `CHALLENGE_WRITE_RATE_LIMIT_WINDOW_MS`         | `60000`                 | Fixed-window size for challenge generation, completion, and revocation writes.          |
| `CHALLENGE_WRITE_RATE_LIMIT_MAX`               | `60`                    | Maximum challenge writes per window and client.                                         |
| `CHALLENGE_SCHEDULER_ENABLED`                  | `true`                  | Generate the daily selection after the configured UTC hour.                             |
| `CHALLENGE_GENERATION_HOUR_UTC`                | `0`                     | UTC hour after which the scheduler generates (0-23).                                    |
| `CHALLENGE_SCHEDULER_INTERVAL_MINUTES`         | `15`                    | Scheduler tick interval; also the retry cadence for the notification fan-out.           |
| `OPEN_METEO_API_KEY`                           | unset                   | Optional Open-Meteo key sent as `apikey`; the public endpoint works without it.         |
| `OPEN_METEO_LATITUDE` / `OPEN_METEO_LONGITUDE` | unset                   | Shared location for daily challenge weather. Challenges are not generated when unset.   |
| `OPEN_METEO_TIMEZONE`                          | `auto`                  | Timezone passed to the Open-Meteo forecast request.                                     |
| `OPEN_METEO_TIMEOUT_MS`                        | `5000`                  | Weather request timeout in milliseconds.                                                |
| `OPEN_METEO_BASE_URL`                          | public forecast URL     | Override for a commercial Open-Meteo endpoint.                                          |
| `GOOGLE_AI_API_KEY`                            | unset                   | Google AI key for daily challenge generation; falls back when unset or invalid.         |
| `GOOGLE_AI_MODEL`                              | `gemini-3.5-flash-lite` | Gemini model used to write the daily challenges.                                        |
| `GOOGLE_AI_TIMEOUT_MS`                         | `15000`                 | Google AI request timeout in milliseconds.                                              |
| `GOOGLE_AI_BASE_URL`                           | Google AI v1beta        | Override for a compatible Google AI endpoint.                                           |
| `NOTIFICATION_WRITE_RATE_LIMIT_WINDOW_MS`      | `60000`                 | Fixed-window size for notification read-state and push-token writes.                    |
| `NOTIFICATION_WRITE_RATE_LIMIT_MAX`            | `120`                   | Maximum notification writes per window and client.                                      |
| `PUSH_DELIVERY_MAX_ATTEMPTS`                   | `2`                     | Best-effort provider attempts per device token (maximum 5).                             |
| `REPORT_WRITE_RATE_LIMIT_WINDOW_MS`            | `600000`                | Fixed-window size for content-report submissions.                                       |
| `REPORT_WRITE_RATE_LIMIT_MAX`                  | `30`                    | Maximum content reports per window and client.                                          |
| `ADMIN_WRITE_RATE_LIMIT_WINDOW_MS`             | `60000`                 | Fixed-window size for report-review and platform-role writes.                           |
| `ADMIN_WRITE_RATE_LIMIT_MAX`                   | `120`                   | Maximum administrative writes per window and client.                                    |
| `INGESTION_ENABLED`                            | `false`                 | Enable the in-process news ingestion scheduler on startup.                              |
| `INGESTION_INTERVAL_MINUTES`                   | `30`                    | Minutes between scheduled ingestion runs (maximum 10080, one week).                     |
| `INGESTION_TIMEOUT_MS`                         | `10000`                 | Per-provider fetch timeout in milliseconds; GDELT's DOC API needs about `30000`.        |
| `INGESTION_MAX_ITEMS_PER_SOURCE`               | `50`                    | Maximum provider items processed per source and run.                                    |
| `INGESTION_TRIGGER_TOKEN`                      | unset                   | Shared token for the operational ingestion endpoints; they are disabled when unset.     |
| `NEWS_API_KEY`                                 | unset                   | Key sent to generic JSON news API sources as `x-api-key`; RSS sources need no key.      |
| `GNEWS_API_KEY`                                | unset                   | GNews v4 key; disables the GNews source when unset.                                     |
| `NEWS_DATA_IO_API_KEY`                         | unset                   | NewsData.io key; disables the NewsData.io source when unset.                            |
| `THE_GUARDIAN_KEY`                             | unset                   | Guardian Open Platform key; disables the Guardian source when unset.                    |
| `NASA_API_KEY`                                 | unset                   | NASA API key used for the APOD source; disabled when unset.                             |
| `GDELT_PROJECT_RSS_URL`                        | unset                   | GDELT feed URL seeded as an RSS source (use `https://blog.gdeltproject.org/feed/`).     |
| `MONGABAY_RSS_URL`                             | unset                   | Mongabay feed URL seeded as an RSS source.                                              |
| `NOAA_RSS_URL` / `UNEP_RSS_URL`                | unset                   | Optional RSS feed URLs seeded as sources; leave unset until a real feed URL is known.   |
| `URL_PREVIEW_TIMEOUT_MS`                       | `10000`                 | URL preview fetch timeout in milliseconds.                                              |
| `URL_PREVIEW_MAX_BYTES`                        | `1048576`               | Maximum HTML bytes read for a preview (5 MiB maximum).                                  |
| `URL_PREVIEW_MAX_REDIRECTS`                    | `3`                     | Maximum revalidated redirects per preview (10 maximum).                                 |
| `FIREBASE_PROJECT_ID`                          | unset                   | FCM project id; push is disabled when any Firebase value is missing.                    |
| `FIREBASE_CLIENT_EMAIL`                        | unset                   | FCM service-account client email.                                                       |
| `FIREBASE_PRIVATE_KEY`                         | unset                   | FCM service-account private key; escape newlines as `\n` in a single-line env value.    |
| `SEED_ADMIN_EMAIL`                             | unset                   | Optional local seed email. Seed is skipped when any seed value is missing.              |
| `SEED_ADMIN_PASSWORD`                          | unset                   | Local-only seed password, minimum 8 characters.                                         |
| `SEED_ADMIN_USERNAME`                          | unset                   | Local seed profile username.                                                            |
| `SEED_ADMIN_DISPLAY_NAME`                      | unset                   | Local seed profile display name.                                                        |
| `SEED_DEMO_ARTICLES`                           | `false`                 | Set `true` to seed local demo articles for the persistent feed.                         |

`.env` is gitignored; never commit real credentials. The seed is idempotent: rerunning it keeps the existing identity and ensures the configured roles exist. It does not overwrite the existing password or profile.

## Observability and release hardening

- Every request gets an `x-request-id` correlation id (safe client values are preserved, others replaced). It is echoed in the header, included as `error.requestId` in failure envelopes, and attached to structured logs.
- `/health/live` is a dependency-free liveness probe, `/health/ready` returns `503` when the database is unreachable, and `/health/metrics` exposes in-process request/status/method counters, latency, and error-code counts. `/health` remains the always-200 combined status.
- All versioned API routes share a broad per-IP rate limit (`GLOBAL_RATE_LIMIT_*`); dedicated buckets still cover sensitive writes. Responses carry `RateLimit-*` headers and `Retry-After` on `429`.
- `TRUST_PROXY` must match the deployment topology so the limiter sees the real client IP.
- The limiter and metrics are instance-local; a shared limiter store and a metrics backend are deployment follow-ups.

See [`docs/operations.md`](../docs/operations.md) for backups, retention, migration rollback/forward-fix, deployment variables, and the mobile release checklist, and [`docs/contracts`](../docs/contracts) for the REST and Socket.IO contracts.

## Database provider

The project is PostgreSQL-only. `prisma/schema.prisma` declares `provider = "postgresql"` with `url = env("DATABASE_URL")` and `directUrl = env("DIRECT_URL")`. Neon hosts the deployed database; a local PostgreSQL server is used for development and tests.

The project was originally developed on MySQL. That migration chain is archived under `prisma/migrations-mysql` for history only and is never applied. The active chain is `prisma/migrations`, starting with the PostgreSQL baseline `20261208000000_postgres_baseline` generated from the schema. Do not resurrect the MySQL chain or maintain two schemas.

Useful commands:

```bash
npm run db:deploy   # apply committed migrations (production / shared databases)
npm run db:migrate  # create a new migration during development
npm run db:seed     # idempotent reference data and optional admin identity
```

Never use `prisma migrate reset` or `db push --force-reset` against a shared or production database. On Neon use the pooled URL at runtime and the direct URL for migrations.

## Authentication behavior

- Passwords are hashed with bcrypt (cost 12).
- Access tokens are short-lived HS256 JWTs derived only from the verified server-side user ID.
- Refresh tokens are opaque random values. Only their SHA-256 hashes are stored in `user_sessions`.
- Refresh rotates the session atomically: the old session is conditionally revoked and the replacement is created in one transaction. Reusing an old token fails.
- Logout revokes the presented session. A local client sign-out succeeds even if the API is unreachable.
- Authentication middleware and refresh both reload the account and reject non-`ACTIVE` accounts.
- Password reset uses a 6-digit code with a 10-minute lifetime. The code is keyed with HMAC-SHA256 under `ACCESS_TOKEN_SECRET` and only its hash is stored in `password_reset_codes`; five wrong attempts invalidate it.
- `POST /auth/forgot-password` always returns the same `202` message, whether or not the email is registered, and a new request invalidates any earlier unused code. Delivery goes through a replaceable Brevo adapter in `src/infrastructure/email`; provider failures and unconfigured credentials are logged and never change the response.
- `POST /auth/verify-reset-code` verifies the code and issues a short-lived opaque reset ticket (10 minutes, SHA-256 hash stored) for the password step. Unknown accounts, wrong codes, expired codes, and exhausted attempts all return `INVALID_RESET_CODE`.
- `POST /auth/reset-password` consumes the verified ticket, hashes the new password, and revokes every active session in one transaction, so a stolen refresh token cannot outlive the reset. Tickets are single-use and expire independently of the code.
- Responses never include password hashes, refresh-token hashes, or session metadata.
- Authentication endpoints are rate-limited in-process. A shared limiter is required when the API scales beyond one instance.

## Endpoints

| Method | Path                                                                 | Description                                                                  |
| ------ | -------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| GET    | `/health`                                                            | Combined health status with database state (always 200).                     |
| GET    | `/health/live`                                                       | Liveness probe; no dependencies.                                             |
| GET    | `/health/ready`                                                      | Readiness probe; 503 when the database is unreachable.                       |
| GET    | `/health/metrics`                                                    | In-process request, latency, and error-code counters.                        |
| GET    | `/api/v1/health`                                                     | Versioned health check with database status.                                 |
| POST   | `/api/v1/auth/signup`                                                | Create an identity and issue a session.                                      |
| POST   | `/api/v1/auth/login`                                                 | Authenticate and issue a session.                                            |
| POST   | `/api/v1/auth/refresh`                                               | Rotate a refresh token and issue new tokens.                                 |
| POST   | `/api/v1/auth/logout`                                                | Revoke the presented refresh session.                                        |
| POST   | `/api/v1/auth/forgot-password`                                       | Email a 6-digit password-reset code; generic 202 response.                   |
| POST   | `/api/v1/auth/verify-reset-code`                                     | Verify the emailed code and return a short-lived reset ticket.               |
| POST   | `/api/v1/auth/reset-password`                                        | Redeem the reset ticket, change the password, and revoke all sessions.       |
| GET    | `/api/v1/users/me`                                                   | Current authenticated user; requires a bearer access token.                  |
| GET    | `/api/v1/users/me/analytics`                                         | Caller's reading and bookmarking interest analytics.                         |
| GET    | `/api/v1/users/:userId`                                              | Public profile; requires authentication and hides blocked users.             |
| PATCH  | `/api/v1/users/me/profile`                                           | Update the caller's display name, bio, location, and website URL.            |
| POST   | `/api/v1/users/me/avatar`                                            | Upload a profile photo (JPEG, PNG, or WebP, max 5 MB) to Cloudinary.         |
| POST   | `/api/v1/friends/requests`                                           | Send a friend request.                                                       |
| GET    | `/api/v1/friends/requests/received`                                  | Paginated pending requests received by the caller.                           |
| GET    | `/api/v1/friends/requests/sent`                                      | Paginated pending requests sent by the caller.                               |
| POST   | `/api/v1/friends/requests/:requestId/accept`                         | Accept a pending request as its recipient.                                   |
| POST   | `/api/v1/friends/requests/:requestId/decline`                        | Decline a pending request as its recipient.                                  |
| DELETE | `/api/v1/friends/requests/:requestId/cancel`                         | Cancel the caller's own pending request (204).                               |
| GET    | `/api/v1/friends`                                                    | Paginated friend list for the caller.                                        |
| DELETE | `/api/v1/friends/:userId`                                            | Remove a friendship.                                                         |
| GET    | `/api/v1/friends/:userId/status`                                     | Friendship and pending-request state with another user.                      |
| GET    | `/api/v1/conversations`                                              | Paginated conversations for the caller with unread counts.                   |
| POST   | `/api/v1/conversations/direct`                                       | Start or reopen a direct conversation with a friend.                         |
| POST   | `/api/v1/conversations/communities/:communityId`                     | Open or create the shared conversation of an active community membership.    |
| GET    | `/api/v1/conversations/:conversationId`                              | Conversation detail, participants, last message, and unread count.           |
| GET    | `/api/v1/conversations/:conversationId/participants`                 | Participant list with each member's last read time.                          |
| GET    | `/api/v1/conversations/:conversationId/messages`                     | Paginated message history, newest first.                                     |
| POST   | `/api/v1/conversations/:conversationId/messages`                     | Send a message idempotently with a `clientMessageId`.                        |
| POST   | `/api/v1/conversations/:conversationId/read`                         | Advance the caller's read cursor and write read receipts.                    |
| GET    | `/api/v1/challenges`                                                 | Paginated daily challenges for a date; today's selection is created lazily.  |
| POST   | `/api/v1/challenges/daily-challenges`                                | Generate the shared selection for a date idempotently.                       |
| POST   | `/api/v1/challenges/daily-challenges/:dailyChallengeId/complete`     | Complete a challenge once and award points and streak.                       |
| POST   | `/api/v1/challenges/daily-challenges/:dailyChallengeId/revoke`       | Revoke the caller's completion and recompute rewards.                        |
| GET    | `/api/v1/challenges/me/gamification`                                 | Points, streak, badges, badge progress, and recent completions.              |
| GET    | `/api/v1/challenges/me/badges`                                       | Full badge catalog with the caller's earned date and progress.               |
| GET    | `/api/v1/challenges/me/completions`                                  | Paginated completion history for the caller.                                 |
| GET    | `/api/v1/notifications`                                              | Paginated inbox; optional `unreadOnly`, `page`, `limit`.                     |
| GET    | `/api/v1/notifications/unread-count`                                 | Unread notification count for the caller.                                    |
| POST   | `/api/v1/notifications/:notificationId/read`                         | Mark one owned notification as read.                                         |
| POST   | `/api/v1/notifications/read-all`                                     | Mark every unread notification as read.                                      |
| POST   | `/api/v1/notifications/push-tokens`                                  | Register or reassign a device push token for the caller.                     |
| DELETE | `/api/v1/notifications/push-tokens`                                  | Remove an owned device push token.                                           |
| POST   | `/api/v1/reports`                                                    | Report an article, comment, post, message, or user.                          |
| GET    | `/api/v1/admin/overview`                                             | Queue counts for the admin console (moderator).                              |
| GET    | `/api/v1/admin/submissions`                                          | Paginated article-submission queue; `status`, `page`, `limit`.               |
| POST   | `/api/v1/admin/submissions/:submissionId/approve`                    | Publish a submission as an article (moderator).                              |
| POST   | `/api/v1/admin/submissions/:submissionId/reject`                     | Reject a submission with an optional reason (moderator).                     |
| GET    | `/api/v1/admin/reports`                                              | Paginated moderation queue; `status`, `targetType`, `page`, `limit`.         |
| POST   | `/api/v1/admin/reports/:reportId/resolve`                            | Resolve a pending report and write an audit entry.                           |
| POST   | `/api/v1/admin/reports/:reportId/dismiss`                            | Dismiss a pending report and write an audit entry.                           |
| GET    | `/api/v1/admin/users/:userId/roles`                                  | Read a user's platform roles (admin tier).                                   |
| PUT    | `/api/v1/admin/users/:userId/roles`                                  | Replace a user's platform roles (admin tier; super admin for admin roles).   |
| GET    | `/api/v1/admin/logs`                                                 | Paginated audit log; optional `action`, `targetType`, `page`, `limit`.       |
| POST   | `/api/v1/communities`                                                | Create a community; the creator becomes `OWNER` in one transaction.          |
| GET    | `/api/v1/communities`                                                | Paginated discovery; optional `search`, `page`, `limit`.                     |
| GET    | `/api/v1/communities/:communityId`                                   | Community detail with the viewer's role and status.                          |
| POST   | `/api/v1/communities/:communityId/join`                              | Join immediately as the owner's friend, or request owner approval.           |
| GET    | `/api/v1/communities/:communityId/join-requests`                     | Pending join requests (owner only).                                          |
| POST   | `/api/v1/communities/:communityId/join-requests/:userId/approve`     | Approve a join request and activate the member (owner only).                 |
| POST   | `/api/v1/communities/:communityId/join-requests/:userId/reject`      | Reject a join request and remove it (owner only).                            |
| POST   | `/api/v1/communities/:communityId/invitations`                       | Invite one of the caller's friends (owner/admin only).                       |
| GET    | `/api/v1/communities/:communityId/invitations`                       | Paginated pending invitations sent for a community (owner/admin only).       |
| GET    | `/api/v1/communities/invitations/received`                           | Paginated pending invitations for the caller.                                |
| POST   | `/api/v1/communities/invitations/:invitationId/accept`               | Accept an invitation and join as an `ACTIVE` member.                         |
| POST   | `/api/v1/communities/invitations/:invitationId/decline`              | Decline an invitation as its invitee.                                        |
| DELETE | `/api/v1/communities/invitations/:invitationId`                      | Cancel the caller's pending invitation (204).                                |
| GET    | `/api/v1/communities/:communityId/members`                           | Paginated member list with roles and statuses.                               |
| PATCH  | `/api/v1/communities/:communityId/members/:userId/role`              | Change a member role (owner/admin only).                                     |
| PATCH  | `/api/v1/communities/:communityId/members/:userId/status`            | Ban or unban a member (owner/admin only).                                    |
| POST   | `/api/v1/communities/:communityId/posts`                             | Create a post; `PENDING` when the community requires approval.               |
| GET    | `/api/v1/communities/:communityId/posts`                             | Paginated published posts.                                                   |
| GET    | `/api/v1/communities/:communityId/posts/pending`                     | Pending approval queue for moderators.                                       |
| GET    | `/api/v1/communities/:communityId/posts/:postId`                     | Post detail; pending/rejected visible to author and moderators.              |
| PATCH  | `/api/v1/communities/:communityId/posts/:postId`                     | Edit an owned post.                                                          |
| DELETE | `/api/v1/communities/:communityId/posts/:postId`                     | Soft-delete an owned post, or moderator removal.                             |
| POST   | `/api/v1/communities/:communityId/posts/:postId/approve`             | Approve a pending post (moderators).                                         |
| POST   | `/api/v1/communities/:communityId/posts/:postId/reject`              | Reject a pending post with an optional reason.                               |
| POST   | `/api/v1/communities/:communityId/posts/:postId/vote`                | Create or replace the caller's vote (active members).                        |
| DELETE | `/api/v1/communities/:communityId/posts/:postId/vote`                | Remove the caller's vote.                                                    |
| GET    | `/api/v1/communities/:communityId/posts/:postId/comments`            | Paginated comments for a published post.                                     |
| POST   | `/api/v1/communities/:communityId/posts/:postId/comments`            | Comment or reply as an active member.                                        |
| PATCH  | `/api/v1/communities/:communityId/posts/:postId/comments/:commentId` | Edit an owned comment.                                                       |
| DELETE | `/api/v1/communities/:communityId/posts/:postId/comments/:commentId` | Soft-delete an owned comment.                                                |
| GET    | `/api/v1/articles`                                                   | Paginated persisted feed; `category` (slug), `search`, `page`, `limit`.      |
| GET    | `/api/v1/articles/categories`                                        | Article categories ordered by name.                                          |
| GET    | `/api/v1/articles/bookmarks`                                         | The caller's server-backed bookmarks; requires authentication.               |
| GET    | `/api/v1/articles/:id`                                               | Published article detail with categories, tags, source, and viewer state.    |
| GET    | `/api/v1/articles/:id/comments`                                      | Paginated comments for a published article.                                  |
| POST   | `/api/v1/articles/:id/comments`                                      | Create a comment or reply; requires authentication.                          |
| PATCH  | `/api/v1/articles/:id/comments/:commentId`                           | Edit an owned comment.                                                       |
| DELETE | `/api/v1/articles/:id/comments/:commentId`                           | Soft-delete an owned comment.                                                |
| PUT    | `/api/v1/articles/:id/vote`                                          | Create or replace the caller's vote (`UPVOTE`/`DOWNVOTE`).                   |
| DELETE | `/api/v1/articles/:id/vote`                                          | Remove the caller's vote.                                                    |
| PUT    | `/api/v1/articles/:id/bookmark`                                      | Add a bookmark idempotently.                                                 |
| DELETE | `/api/v1/articles/:id/bookmark`                                      | Remove a bookmark idempotently.                                              |
| POST   | `/api/v1/articles/submissions`                                       | Submit an external article URL for review.                                   |
| GET    | `/api/v1/articles/submissions/mine`                                  | Paginated submissions created by the caller.                                 |
| POST   | `/api/v1/articles/url-preview`                                       | SSRF-safe preview of an external article URL; requires authentication.       |
| POST   | `/api/v1/articles/ingestion/run`                                     | Run ingestion now; requires the `x-ingestion-token` shared secret.           |
| GET    | `/api/v1/articles/ingestion/sources`                                 | Source health for operators; requires the `x-ingestion-token` shared secret. |

Responses: `{ "success": true, "data": ... }` and `{ "success": false, "error": { "code", "message", "details" } }`.

## Article read model

Phase 2 persists the news domain: sources, articles, categories, tags, category/tag assignments, and article views. The API always filters to `PUBLISHED` articles, sorts newest-first by publication date (then creation date and id for stable pagination), and maps every response through explicit DTOs. `category` accepts a lowercase category slug; invalid slugs, page numbers, limits, and empty search values return `VALIDATION_ERROR`.

`npm run db:seed` always upserts the six reference categories. Set `SEED_DEMO_ARTICLES=true` to also upsert the six local demo articles by canonical URL. Canonical URLs are unique at the database level. `article_views` is migrated but not yet written to.

## News ingestion and URL previews

Phase 9 populates the Phase 2 article read model from external sources and validates user-submitted links.

- Provider contracts live in `src/infrastructure/news`. `NewsSource.externalSourceKey` selects the adapter: `gnews`, `newsdata`, `guardian`, and `nasa` have provider-specific adapters, while any other key falls back to `RssNewsProvider` (RSS 2.0/Atom, no new dependency) or the generic `JsonNewsApiProvider` for `sourceType: API`. Each adapter reads its key from the environment, so no key is ever stored in the database; a missing key makes that source fail with a clear health error.
- `npm run db:seed` upserts one source per configured provider or feed URL (`externalSourceKey` is the stable identity), and `npm run ingest` runs a single ingestion pass outside the server process. `INGESTION_INTERVAL_MINUTES=10080` refreshes articles weekly. The RSS adapter retries once on `429`/`503`, and GDELT's DOC API needs the longer `INGESTION_TIMEOUT_MS=30000`.
- `startNewsIngestionScheduler()` runs once on startup and then every `INGESTION_INTERVAL_MINUTES` when `INGESTION_ENABLED=true`. Overlapping runs are skipped, a failing source never aborts the remaining sources, and the timer is unref'd and cleared on shutdown. `POST /articles/ingestion/run` triggers a run on demand with the shared `INGESTION_TRIGGER_TOKEN`.
- Ingestion normalizes each link with the Phase 3 canonicalizer, so tracking parameters, fragments, trailing slashes, and default ports collapse into one article. `Article.canonicalUrl` stays the unique dedupe key, and a unique-constraint race falls back to an update.
- Ingested articles are classified into at most two of the six reference categories by a deterministic keyword scorer over the title, summary, and excerpt (`articles.categorization.ts`). Assignments are additive, so an editorial category is never removed by a later run. `npm run backfill:categories` applies the same classifier to articles ingested before categorization existed; it is idempotent.
- Malformed items (missing title, unsupported scheme, or a canonical URL longer than the 768-character index limit) are counted and skipped instead of failing the source.
- Ingestion only writes feed-managed fields. `Article.editoriallyManaged` locks an article so later runs leave its title, summary, excerpt, image, publisher, status, and publication date untouched. Repeated weekly runs therefore refresh provider content without duplicating rows.
- Source health is persisted on `article_sources` (`lastFetchedAt`, `lastSuccessAt`, `lastFailureAt`, `consecutiveFailures`, `lastError`). A successful run resets the failure count and clears the error; `GET /articles/ingestion/sources` exposes the health for operators.
- `POST /articles/url-preview` fetches a page through the SSRF guard and returns Open Graph/HTML metadata plus an `alreadyOnEcoNews` flag. Submission validation rejects private, loopback, link-local, metadata, and single-label hosts before a submission is stored.
- SSRF protection rejects non-HTTP(S) schemes, embedded credentials, and IPv4/IPv6 private, loopback, link-local, unique-local, multicast, and documentation ranges. DNS answers are checked too, so a public hostname resolving to a private address is refused; every redirect hop is revalidated, redirects are capped, and responses are https-only, HTML-only, size-limited, and time-limited.

Ingestion and preview behavior is covered by `backend/tests/news-ingestion.test.ts` (9 tests).

## Reporting and administration

Phase 10 adds `content_reports` and `admin_logs`. A report stores a polymorphic `targetType` + `targetId` pair, a reason, an optional description, the reporter, and the review state. Because the pair cannot carry a foreign key, the service validates the target against the matching table before creating the report; message targets also require conversation participation. A reporter cannot report themselves, and a duplicate pending report for the same reporter and target returns `REPORT_ALREADY_PENDING`.

The admin API is guarded by live platform roles resolved on every request: report review needs `MODERATOR` or stronger, role and audit endpoints need `ADMIN` or stronger, and only `SUPER_ADMIN` may grant or revoke `ADMIN`/`SUPER_ADMIN`. Users cannot change their own roles. Resolving or dismissing a report and replacing roles each write an `admin_logs` row in the same database transaction as the change. The public report DTO omits the reporter, reviewer, description, and review timestamps.

Article submissions are reviewed from the same admin surface. A submission stores the author's proposed title, description, preview image, and optional feed category (validated against the reference categories), so the admin only decides. Approving a submission creates (or links) its canonical article with those author-supplied fields (an admin may still override them in the request), assigns the author's category (merged with any admin-supplied ones), marks the submission `APPROVED`, and writes an audit entry in one transaction, so the story appears under that feed filter; rejecting keeps an optional reason. Creating a submission notifies every active platform moderator and administrator with `ARTICLE_SUBMISSION_PENDING`, and the notification opens the admin submission queue. Both review decisions notify the submitter through `ARTICLE_SUBMISSION_APPROVED` / `ARTICLE_SUBMISSION_REJECTED`, and an approved notification links to the published article. `GET /admin/overview` returns the pending and reviewed counts used by the mobile admin console. Moderation behavior is covered by `backend/tests/moderation.test.ts` (17 tests) and `backend/tests/article-submission-review.test.ts` (6 tests).

## Article interactions and submissions

Phase 3 adds `article_votes`, `article_comments`, `article_bookmarks`, and `article_submissions`.

- Votes use the `(article_id, user_id)` unique constraint, so changing a vote updates the existing row. Article detail responses include aggregate stats plus the authenticated viewer's vote and bookmark state.
- Bookmarks are persisted per user and exposed through a paginated `/articles/bookmarks` listing. Add and remove operations are idempotent.
- Comments are paginated newest-first, include a public author DTO, and support one-level-or-deeper replies through `parent_comment_id`. Editing and deletion are restricted to the comment owner; deletion is a soft delete and deleted comments are excluded from reads.
- Submissions accept only absolute HTTP/HTTPS URLs without embedded credentials. The service strips fragments, default ports, trailing slashes, and common tracking parameters, then hashes the normalized URL for per-user duplicate detection. A URL that already exists as an article canonical URL is rejected with `ARTICLE_ALREADY_EXISTS`. Approval workflows remain deferred.
- Vote, bookmark, comment, and submission writes are rate-limited in-process. Submissions use a stricter bucket than other interaction writes.
- Public article list/detail endpoints accept an optional bearer token so viewer-specific state is available without making the endpoints private.

## Profiles and friendships

Phase 4 adds the social identity layer.

- `GET /users?search=` lists active public profiles matching a username or display name (two-character minimum, `page`/`limit`). The viewer and both block directions are excluded, and each result carries a `relationship` of `NONE`, `FRIEND`, `PENDING_SENT`, or `PENDING_RECEIVED` so clients can drive the add-friend action.
- `GET /users/:userId` returns an explicit public profile DTO with no email, tokens, or session metadata. It requires authentication and returns `PROFILE_NOT_FOUND` when either side has blocked the other; `GET /users/me` stays the authenticated contract.
- `PATCH /users/me/profile` updates `displayName`, `bio`, `location`, and `websiteUrl` for the authenticated `ACTIVE` account. The body is strict and an empty payload is rejected.
- `POST /users/me/avatar` accepts one `avatar` image in a multipart body (JPEG, PNG, or WebP, max 5 MB), signs the upload server-side, sends it to Cloudinary, and stores the returned `secure_url` on the profile. It answers `503 MEDIA_NOT_CONFIGURED` when the `CLOUDINARY_*` values are missing, and a failed upload keeps the previous photo.
- Friend requests are sent with `receiverId`, listed for sender and receiver, accepted or declined only by the receiver, and cancelled or deleted only by the sender. Self-requests, duplicate pending requests in either direction, requests involving a block, and requests between existing friends are rejected.

## Communities and community posts

Phase 5 is complete. It adds the eight community tables and their roles, invitations, posts, and moderation; attachment uploads remain deferred, and community notifications were wired in Phase 8.

- Community creation inserts the community and its `OWNER` membership in one transaction. Explicit slugs must be unique; generated slugs get a numeric suffix.
- Joining creates an `ACTIVE` membership for the owner's friends and a `PENDING` request for everyone else; the owner approves or rejects pending requests from a dedicated queue, and `PENDING` members are excluded from the member list and writes. Duplicate active joins return `ALREADY_MEMBER`, and `BANNED` members get `MEMBERSHIP_BANNED` on join, posts, votes, and comments.
- Posting, voting, and commenting require an `ACTIVE` membership. Only regular `MEMBER` posts wait for approval; `OWNER`, `ADMIN`, and `MODERATOR` posts publish immediately, and a moderator cannot approve or reject their own post (`SELF_MODERATION`). Rejection accepts an optional reason of up to 500 characters.
- Posts may include an optional `sourceUrl` (normalized and checked against private/reserved hosts) and an optional `imageUrl` preview image, both validated as absolute HTTP/HTTPS links and returned in every post DTO.
- Invitations are sent only by owners/admins to their own friends who are not already members. A pending invitation is unique per community and invitee; acceptance claims the invitation and inserts the `ACTIVE` membership in one transaction, banned users cannot accept, and decline/cancel keep the invitation with `DECLINED` or `CANCELLED`. Owners and admins can list a community's unanswered invitations with invitee details before cancelling one.
- Moderation requires an `ACTIVE` `OWNER`, `ADMIN`, or `MODERATOR`. Role changes and bans are limited to owners/admins, cannot target the owner, and record a moderation log. Approvals, rejections, and moderator post removals are logged too.
- Pending and rejected posts are visible to their author and to moderators, and hidden from other members.
- Comments support replies through `parentCommentId`; each reply carries the parent author for context, and only the comment owner can edit or soft-delete it.
- Members, posts, votes, comments, the sent-invitation list, and the approval queue are paginated, and community writes share the `COMMUNITY_WRITE_RATE_LIMIT_*` in-process limiter.

Community behavior is covered by `backend/tests/communities.test.ts` (29 tests).

## Messaging and real-time delivery

Phase 6 adds `conversations`, `conversation_members`, `messages`, `message_attachments`, and `message_read_receipts`.

- Direct conversations are keyed by the sorted participant pair, so either participant reopens the same conversation. Starting one requires an existing friendship and a clear block state (`NOT_FRIENDS`, `CONVERSATION_BLOCKED`).
- A community conversation is created on first use inside a transaction with its active members, then reused. Access is always derived from live `community_members` state: pending members get `COMMUNITY_NOT_MEMBER` and banned members get `MEMBERSHIP_BANNED`, so a ban also removes chat access.
- Non-participants cannot read a conversation, list its messages, send, or mark it read (`CONVERSATION_FORBIDDEN`).
- Every send requires a `clientMessageId`. The unique `(conversation_id, sender_id, client_message_id)` constraint plus a pre-check make retries return the original message instead of creating a duplicate.
- Read state advances `conversation_members.last_read_at` without moving backwards and writes one `message_read_receipts` row per message from another sender. Conversation DTOs expose the viewer's unread count and each participant's `lastReadAt` for receipt indicators.
- Writes share the `MESSAGE_WRITE_RATE_LIMIT_*` in-process limiter.

Socket.IO is attached to the same HTTP server in `src/server.ts` and authenticated with the same access token as REST (`handshake.auth.token`). Event contracts live in `src/sockets/messaging.events.ts`:

| Direction        | Event                 | Behavior                                                        |
| ---------------- | --------------------- | --------------------------------------------------------------- |
| client -> server | `conversation:join`   | Re-checks database access, joins the room, broadcasts presence. |
| client -> server | `conversation:leave`  | Leaves the room and updates presence.                           |
| client -> server | `message:send`        | Persists first, then broadcasts `message:created`; idempotent.  |
| client -> server | `conversation:typing` | Ephemeral, accepted only after an authorized join.              |
| client -> server | `conversation:read`   | Persists read state, then broadcasts `conversation:read`.       |
| server -> client | `message:created`     | The durable message DTO emitted after the database write.       |
| server -> client | `typing:update`       | Typing state for a participant, never persisted.                |
| server -> client | `presence:update`     | Online user ids in a conversation room; process-local.          |
| server -> client | `conversation:read`   | The participant and read time after a persisted receipt.        |

The socket gateway never trusts a client-supplied user id, conversation membership, or message content. Typing and presence are disposable delivery state; PostgreSQL remains the source of truth. Group conversations are representable in the schema but have no creation endpoint yet.

Messaging behavior is covered by `backend/tests/messaging.test.ts` (12 tests), including sibling-socket delivery after persistence, idempotent socket replays, unauthenticated connections, non-participant joins, refused sends receiving no broadcasts, typing, and read receipts.

- `user_friends` stores one sorted `(user_id_low, user_id_high)` row per friendship, so both participants read the same record; removal deletes that row.
- Friend-request DTOs embed the sender and receiver public summaries (`userId`, `username`, `displayName`, `avatarUrl`), so clients do not need extra profile lookups.
- The single-pending-request-per-pair invariant is enforced in the service because the database unique constraint on `(sender_id, receiver_id)` was dropped in `20261203085304_phase_4_remove_unique_friend_request_constraint`.
- Lists paginate with `page`/`limit` (limit 100 maximum), ordered newest-first with a stable id tiebreaker.

Accepting a request updates the request status and inserts the friendship in one Prisma transaction, and send, accept, decline, cancel, and remove share the `FRIEND_WRITE_RATE_LIMIT_*` in-process limiter. Remaining gap: the single-pending-request invariant is service-enforced and has no database unique constraint of its own, because a constraint on `(sender_id, receiver_id)` cannot cover both directions of an unordered pair.

## Daily challenges and gamification

Phase 7 is complete. It adds `challenge_categories`, `challenge_templates`, `daily_challenges`, `user_challenge_completions`, `challenge_proofs`, `user_points`, `point_transactions`, `badges`, `user_badges`, and `user_streaks`.

- `GET /challenges` returns a paginated list for a UTC date (today by default). When today has no rows, the first read asks Gemini (Google AI) for five JSON challenges using the date and, when available, the Open-Meteo forecast as context. The response is strictly validated (exactly five unique challenges, allowed category slugs, bounded points) before anything is written. If AI generation is unavailable or invalid, the deterministic weather selection is used; if weather is also unavailable, the day has no challenges. Generated templates and daily rows commit in one transaction, so concurrent generation conflicts roll back cleanly. A configured Open-Meteo key is attempted first; if the provider rejects it, the adapter falls back to the keyless public endpoint.
- Completion validates the challenge, writes the completion and optional proof, creates a `CHALLENGE_COMPLETED` transaction with the deterministic key `challenge:<userId>:<dailyChallengeId>`, increments the point balance, and updates the streak in one transaction. Sequential and concurrent duplicates return the stored completion with `alreadyCompleted: true` and no extra points.
- Revocation marks the completion `REVOKED`, deletes its reward transaction, recomputes the point total from the remaining transactions, and recomputes the streak. Totals cannot go negative.
- `GET /challenges/me/gamification` returns points, current and longest streak, earned badges, the full catalog with progress (`allBadges`), the next unearned badge (`nextBadge`), and recent completions; `GET /challenges/me/completions` paginates the full history.
- Badges live in `src/modules/challenges/challenges.badges.ts`: 52 `TOTAL_POINTS` badges with rising thresholds from 100 to 118,840 points. Awarding runs in the same transaction as the point change, inserts missing catalog rows by name, grants newly reached badges once (`skipDuplicates`), and sends one `BADGE_EARNED` notification per new badge. The gamification and badge reads also reconcile stored badges, so point totals that predate the catalog are covered. Revocation never removes an earned badge. `npm run db:seed` upserts the same catalog.
- Proof links accept absolute HTTP/HTTPS URLs only. Challenge writes share the `CHALLENGE_WRITE_RATE_LIMIT_*` in-process limiter.
- The in-process challenge scheduler (`CHALLENGE_SCHEDULER_ENABLED`, `CHALLENGE_GENERATION_HOUR_UTC`, `CHALLENGE_SCHEDULER_INTERVAL_MINUTES`) generates the shared selection after the configured UTC hour and fans out one `CHALLENGE_AVAILABLE` notification per active user. The fan-out is retried on later ticks with the same per-user dedupe key, so a crash or provider failure between the challenge write and the notification does not lose the badge. A lazy `GET /challenges` still generates the day immediately (and notifies) when nobody has opened the app yet.

Generation is not yet restricted to an admin role and no badge award rule engine exists; those are documented Phase 7 limitations. Badge rows already present in `user_badges` are returned. Challenge behavior is covered by `backend/tests/challenges.test.ts`, the scheduler/notification retry tests in `backend/tests/challenges-scheduler.test.ts`, and the pure weather-builder tests in `backend/tests/challenges-weather.test.ts`.

## Notifications

Phase 8 is complete. It adds `notifications` and `user_push_tokens` plus a notifications module and a replaceable push provider in `src/infrastructure/push`.

- `GET /notifications` paginates newest-first, can filter to unread rows, and returns the current unread count alongside the page. `GET /notifications/unread-count` is the lightweight badge query.
- `POST /notifications/:id/read` and `POST /notifications/read-all` only affect rows owned by the authenticated user; another user's id returns `NOTIFICATION_NOT_FOUND`.
- Push tokens are unique per device. Registering the same token again updates its platform/device metadata and assigns it to the latest authenticated owner; deletion only succeeds for the current owner. Token and notification writes share the `NOTIFICATION_WRITE_RATE_LIMIT_*` limiter.
- Notifications are emitted by the owning domain services for friend requests and acceptances; article comments and replies; article upvotes and downvotes to the submitter; community invitations; new community posts to active members; community post comments and replies to the post author and parent comment author; community post upvotes and downvotes to the post author; post approval/rejection; incoming join requests to the community owner; approved join requests to the requester; new messages; and challenge generation and completion. Self-interactions are never notified. A nullable unique `dedupe_key` makes repeated service calls idempotent, including vote changes in either direction, while `ARTICLE_UPVOTE`/`ARTICLE_DOWNVOTE` and `COMMUNITY_POST_UPVOTE`/`COMMUNITY_POST_DOWNVOTE` keep the direction visible to the client. A badge emission helper is available for a future award rule engine.
- The inbox row is written before push delivery is attempted. The FCM HTTP v1 adapter signs a service-account assertion with Node crypto, sends one request per token, retries transient failures up to `PUSH_DELIVERY_MAX_ATTEMPTS`, and deletes tokens the provider reports as unregistered. Provider errors never fail the original domain operation.
- Push payload copy is generic and contains no message, comment, or post content. `UserSettings.pushEnabled` gates push only; the in-app inbox always persists. When Firebase configuration is absent, a disabled provider reports delivery as skipped, so local development and the inbox work without push credentials.
- Push delivery is currently attempted in-process after the inbox write rather than through a durable queue; a queue and delivery tracking remain the documented scale path.

Notification behavior is covered by `backend/tests/notifications.test.ts` (25 tests), including ownership isolation, deduplication, recipient selection for comments, replies, votes, join requests, and messages, self-notification suppression, token reassignment, retry, invalid-token cleanup, disabled-provider behavior, and push-disabled settings.

## Profile analytics

`GET /users/me/analytics` summarizes the authenticated member's reading and bookmarking interests: unique articles read, all recorded views, unique bookmarked articles, unique articles read in the last 30 days, the top interest category, and a per-category breakdown with reads, bookmarks, total interactions, and a rounded share percentage.

- Authenticated article detail reads record an `article_views` row. Repeated reads of the same article within a 30-minute window are deduplicated, and anonymous reads are never recorded. The window is enforced in the service rather than by a unique constraint, so two simultaneous requests can still insert two rows.
- Only published articles contribute to the totals and the category breakdown. Views and bookmarks of archived articles remain in the database but stay out of the response.
- Reads and bookmarks are counted as distinct article ids per category, so an article assigned to two categories counts once in each. Categories are ordered by total interactions, then bookmarks, then reads, then name, and the first row is the top category.
- Analytics are computed on read from the source rows, with no rollup table. If view volume grows, aggregate the counts and partition or further index the event table.
- Behavior is covered by `backend/tests/profile-analytics.test.ts` (4 tests): authentication and suspended accounts, the empty state, authenticated view deduplication with anonymous views ignored, and per-user aggregation that excludes non-published articles and reflects bookmark removal. The adapter expects FCM registration tokens. The mobile client obtains a native device token through Expo Notifications: Android yields an FCM token, while iOS yields an APNs token that FCM HTTP v1 cannot address directly. Production iOS delivery therefore needs an APNs bridge or the Expo Push Service, and live delivery has not been exercised on a device.

## Scripts

- `npm run dev` — tsx watch mode
- `npm run build` — compile to `dist/`
- `npm start` — run compiled output
- `npm run typecheck` — TypeScript check for `src`, tests, `prisma/seed.ts`, and the Vitest config
- `npm test` — run the Vitest integration suite
- `npm run test:watch` — watch mode for tests
- `npm run prisma:generate` — regenerate Prisma Client
- `npm run db:migrate` — create/apply a development migration
- `npm run db:seed` — seed the optional local admin/test identity
- `npm run ingest` — run one news-ingestion pass
- `npm run backfill:categories` — idempotently classify existing articles into categories
- `npm run db:studio` — open Prisma Studio

## Tests

Tests run against a separate database named `econews_test`, derived from `DATABASE_URL`. Set `TEST_DATABASE_URL` to override it. The global setup creates the database if needed and applies all migrations with `prisma migrate deploy`; each test clears every migrated table in foreign-key-safe order.

Coverage includes duplicate email/username, invalid email and password, refresh rotation and old-token reuse, expired and revoked sessions, suspended-account access, missing/invalid bearer tokens, absence of password/refresh hashes from responses, article pagination and ordering, slug category filtering, title/summary/excerpt search, malformed article queries, missing/archived article details, category ordering, DTO shape, canonical-URL uniqueness, vote uniqueness and replacement, bookmark idempotency and ownership isolation, comment pagination/replies/ownership, submission URL normalization, duplication, and invalid-URL rejection, and profile/friendship behavior: public-profile field privacy, block-hidden profiles, profile updates and empty payloads, self/duplicate/reverse-direction requests, decline and cancel reopening a pair, receiver/sender ownership, friendship creation and listing from both sides, removal, friendship status, community owner insertion, slug conflicts, join and ban rules, sent-invitation listing and owner/admin authorization, approval and rejection logging, moderation authorization, vote replacement, community comment replies, edits, and ownership, source-link validation, moderator auto-publish, and self-approval refusal. Messaging coverage adds direct-conversation friendship rules, sorted direct keys, community conversation reuse and ban enforcement, non-participant read/write refusal, duplicate `clientMessageId` replay, read receipts and unread counts, unauthenticated socket rejection, socket delivery after persistence, and typing/read broadcasts. Challenge coverage adds authentication, lazy and repeated generation, completion and proof storage, duplicate and concurrent completion, revocation and derived totals, invalid dates, unknown identifiers, and HTTP(S)-only proof links. Notification coverage adds inbox ownership and pagination, unread counts, mark-all, friend/comment/message/approval emission, dedupe-key idempotency, token registration and reassignment, owner-only removal, transient retry, invalid-token cleanup, disabled-provider behavior, and push-disabled settings. Profile analytics coverage adds authentication and suspended accounts, the empty state, authenticated view deduplication with anonymous views ignored, per-user category aggregation, and reflection of bookmark removal. Password reset coverage adds the generic response for unknown emails, keyed 6-digit code hashes with expiry and attempt limits, tolerance of delivery failure, ticket issuance after verification, session revocation after a reset, replay refusal, and invalidation of earlier codes.

## Status

Phases 1-11 are implemented on the backend: identity/authentication, the persistent article read model, article interactions/submissions, profiles/mutual friendships, communities/community posts, messaging/realtime delivery, daily challenges/gamification, the notification inbox with push delivery, news ingestion with SSRF-safe previews, and reporting/moderation/administration. The seven identity tables, seven news read-model tables, four interaction tables, two social tables, eight community tables, five messaging tables, ten challenge/gamification tables, two notification tables, and two governance tables (`content_reports`, `admin_logs`) are migrated. Auth/users, profile analytics, article, interaction, friend, community, messaging, challenge, notification, ingestion, moderation, and admin endpoints are tested, category and challenge-template seeding is idempotent, and optional local demo articles are available behind `SEED_DEMO_ARTICLES=true`. The mobile profile, friend, community, messaging, challenge, notification, reporting, and admin-console flows are implemented and typecheck; see [`frontend/README.md`](../frontend/README.md). Friend-request acceptance, community creation, challenge completion, report review, role changes, and submission approval are transactional, and friendship, community, messaging, challenge, notification, reporting, and administration writes are rate-limited. The mobile screens have not been run on a device. Push delivery uses FCM when credentials are configured and degrades to inbox-only when they are absent; provider delivery has not been exercised against live Firebase/APNs credentials. Phase 11 adds request correlation, liveness/readiness/metrics probes, a global API rate limiter, and the operations and contract documentation. A PostgreSQL production baseline, a shared rate-limit store, email verification, badge award rules, a durable push queue, and additional email providers are deployment follow-ups.
