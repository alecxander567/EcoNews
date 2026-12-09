# Environmental Social Platform

A mobile-first environmental social platform for discovering environmental news, sharing trusted external articles, connecting with like-minded people, participating in public communities, and completing practical daily environmental challenges.

## Product vision

Bring environmental information and environmental action together in one community.

### Initial features

- Local and international environmental, nature, wildlife, science, space, archaeology, climate, and conservation news.
- Hybrid news ingestion through external APIs, RSS feeds, and user-submitted article links.
- User profiles, mutual friendships, article voting, comments, and bookmarks.
- Public communities with owners, admins, moderators, and members.
- Configurable community post approval.
- Direct messages, group conversations, and community chat.
- Random shared daily environmental challenges.
- Points, streaks, badges, and profile activity statistics.
- In-app notifications and mobile push notifications.
- Content reporting and platform administration.

## Technology stack

| Layer                   | Technology                                           |
| ----------------------- | ---------------------------------------------------- |
| Mobile                  | React Native, Expo, TypeScript                       |
| Navigation              | Expo Router                                          |
| Server-state management | TanStack Query                                       |
| Client-state management | Zustand (where needed)                               |
| Backend                 | Node.js, Express.js, TypeScript                      |
| Database                | PostgreSQL on Neon; local PostgreSQL for development |
| ORM/migrations          | Prisma                                               |
| Real-time               | Socket.IO                                            |
| Media                   | Cloudinary or compatible object storage              |
| Push notifications      | Firebase Cloud Messaging                             |
| Email                   | Brevo (replaceable email provider boundary)          |
| Backend hosting         | Render                                               |
| Android builds          | Expo EAS Build                                       |

The backend starts as a modular monolith. Do not introduce microservices without a demonstrated need and an approved architecture change.

## Repository layout

```text
environment-platform/
  frontend/               # Expo application (initial setup)
  backend/                # Express API (initial setup)
  docs/                   # Operations runbook and REST/Socket.IO contracts
  architecture.md         # Architecture and initial database design
  AGENTS.md               # Mandatory AI coding-agent instructions
  skills.md               # Optional task-specific skill index
  README.md
```

The exact folders may evolve as implementation begins. Keep responsibilities separated and update this document when the actual structure changes.

## Getting started

Each workspace now has an initial setup with its own `.env.example`. Never commit real secrets.

### Prerequisites

- Node.js LTS and npm
- Git
- PostgreSQL for development, and Neon (or another PostgreSQL host) for deployed environments
- Expo Go for early device testing, and/or an Android emulator
- An Expo/EAS account for APK builds

### Environment configuration

Create local environment files from the relevant `.env.example` files. Never commit real secrets.

Expected backend configuration will include values similar to:

```dotenv
NODE_ENV=development
PORT=3000
DATABASE_URL=
ACCESS_TOKEN_SECRET=
ACCESS_TOKEN_TTL_SECONDS=900
REFRESH_TOKEN_TTL_DAYS=30
AUTH_RATE_LIMIT_WINDOW_MS=900000
AUTH_RATE_LIMIT_MAX=30
ARTICLE_WRITE_RATE_LIMIT_WINDOW_MS=600000
ARTICLE_WRITE_RATE_LIMIT_MAX=120
ARTICLE_SUBMISSION_RATE_LIMIT_WINDOW_MS=3600000
ARTICLE_SUBMISSION_RATE_LIMIT_MAX=10
FRIEND_WRITE_RATE_LIMIT_WINDOW_MS=600000
FRIEND_WRITE_RATE_LIMIT_MAX=60
COMMUNITY_WRITE_RATE_LIMIT_WINDOW_MS=600000
COMMUNITY_WRITE_RATE_LIMIT_MAX=120
MESSAGE_WRITE_RATE_LIMIT_WINDOW_MS=60000
MESSAGE_WRITE_RATE_LIMIT_MAX=120
CHALLENGE_WRITE_RATE_LIMIT_WINDOW_MS=60000
CHALLENGE_WRITE_RATE_LIMIT_MAX=60
NOTIFICATION_WRITE_RATE_LIMIT_WINDOW_MS=60000
NOTIFICATION_WRITE_RATE_LIMIT_MAX=120
PUSH_DELIVERY_MAX_ATTEMPTS=2
CORS_ORIGIN=
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
CLOUDINARY_UPLOAD_FOLDER=econews/avatars
CLOUDINARY_TIMEOUT_MS=15000
FIREBASE_PROJECT_ID=
FIREBASE_CLIENT_EMAIL=
FIREBASE_PRIVATE_KEY=
BREVO_API_KEY=
BREVO_SENDER_EMAIL=
BREVO_SENDER_NAME=EcoNews
PASSWORD_RESET_CODE_TTL_MINUTES=10
PASSWORD_RESET_TOKEN_TTL_MINUTES=10
```

Use the actual variable names defined by the implementation. The backend currently requires `DATABASE_URL` and `ACCESS_TOKEN_SECRET`; `DATABASE_URL` is a PostgreSQL connection string (for example `postgresql://user:password@localhost:5432/econews?schema=public`) and `DIRECT_URL` is the direct, non-pooled connection used by Prisma migrations (Neon requires it; with a local server it can be the same URL). Local admin seed variables (`SEED_ADMIN_*`) are optional and documented in [`backend/README.md`](./backend/README.md). Set `SEED_DEMO_ARTICLES=true` to seed local demo articles for the persistent feed; never enable it in production. Push delivery is skipped when any `FIREBASE_*` value is missing, so the in-app notification inbox works without push credentials. Password reset emails a 6-digit code through Brevo when `BREVO_API_KEY` and `BREVO_SENDER_EMAIL` are set; without them the forgot-password endpoint still answers generically and the delivery is logged as skipped. Do not copy production credentials into local development.

Expected mobile configuration may include:

```dotenv
EXPO_PUBLIC_API_URL=http://localhost:3000/api/v1
```

In development, the mobile app replaces a `localhost` API URL with the Expo dev-server host so physical devices can reach port `3000`. Restart Expo with `npx expo start -c` after changing `.env`. If auto-detection cannot work (for example, with a tunnel or a remote backend), set `EXPO_PUBLIC_API_URL` to a reachable URL explicitly. Do not expose private secrets through `EXPO_PUBLIC_*` variables.

### Development commands

```bash
# Backend
cd backend
npm install
npm run db:migrate
npm run db:seed      # reference categories; demo articles with SEED_DEMO_ARTICLES=true
npm run dev

# Mobile
cd frontend
npm install
npm start
```

Backend tests use a separate `econews_test` database derived from `DATABASE_URL` (override with `TEST_DATABASE_URL`):

```bash
cd backend
npm test
```

Do not run database reset or destructive migration commands against shared or production environments.

## Architecture and database

Read [`architecture.md`](./architecture.md) for:

- Product decisions and high-level architecture.
- Mobile and backend module boundaries.
- The initial 45-entity PostgreSQL schema.
- Relationships, indexes, integrity rules, security, and scalability guidance.
- A phase-by-phase implementation roadmap for building features incrementally.
- API and deployment principles.

`backend/prisma/schema.prisma` is the implementation source of truth. It currently contains the Phase 1 identity models, the Phase 2 article read model (sources, articles, categories, tags, assignments, and views), the Phase 3 interaction models (votes, comments, bookmarks, and submissions), the Phase 4 social models (`friend_requests` and `user_friends`), the Phase 5 community models, the Phase 6 messaging models, the Phase 7 challenge/gamification models, the Phase 8 notification inbox and push-token models, and the Phase 10 governance models (`content_reports` and `admin_logs`), applied through the PostgreSQL migration chain in `prisma/migrations`. The project originally developed on MySQL; that chain is archived under `prisma/migrations-mysql` for history only. Do not maintain a second drifting schema.

## AI coding-agent instructions

All coding agents must follow [`AGENTS.md`](./AGENTS.md).

Key requirements:

- UI components and screens are presentation-only.
- Business logic belongs in hooks/use cases/services, not visual components.
- Controllers handle HTTP translation only.
- Services own business rules.
- Repositories own database queries.
- External providers are isolated behind replaceable interfaces/adapters.
- Add tests and run quality checks for every meaningful change.
- Avoid giant files, circular dependencies, duplicated logic, and unnecessary abstractions.

[`skills.md`](./skills.md) is optional. Agents should consult it only when a task matches a listed playbook; it is not required for unrelated work.

## Development principles

1. Build one coherent feature slice at a time.
2. Keep modules independently understandable.
3. Validate all untrusted input on the backend.
4. Enforce authorization server-side.
5. Keep API DTOs separate from database models.
6. Use transactions for operations that must remain consistent.
7. Make scheduled jobs and reward operations safe to retry.
8. Store uploaded media outside PostgreSQL.
9. Document material architecture and schema changes.
10. Prefer maintainability and correctness over premature optimization.

## Deployment direction

- **Database:** Neon PostgreSQL.
- **Backend:** Render web service.
- **Media:** Cloudinary or compatible object storage.
- **Push:** Firebase Cloud Messaging.
- **Android:** EAS Build APK for internal testing and distribution.

Production deployment requires configured environment variables, secure database access, migrations, health checks, logging, backups/retention planning, and end-to-end testing. An APK build alone does not publish the app to Google Play.

## Project status

**Current stage:** Phase 11 — release hardening — complete. All planned phases are implemented; the backend and mobile slices run against PostgreSQL (Neon in deployed environments), and the release checklist covers the EAS APK and device smoke test.

Phase 4 adds authenticated public profile lookup, profile updates, and the full friend-request lifecycle: send, accept, decline, cancel, received/sent lists, friend list, removal, and friendship status. Self-requests, duplicate pending requests in either direction, blocked pairs, and duplicate friendships are rejected in the service, and friendships are stored as a sorted user pair. People can be discovered through `GET /users?search=`, which excludes the viewer and blocked pairs and reports each result's relationship state. The backend is covered by `backend/tests/friends.test.ts` (27 passing tests).

Members can upload a profile photo from the edit screen. `POST /api/v1/users/me/avatar` takes one JPEG, PNG, or WebP image up to 5 MB, signs the upload on the server, stores it in Cloudinary, and saves the returned URL on the profile. Uploads answer 503 until the Cloudinary values are set, and the backend is covered by `backend/tests/profile-avatar.test.ts` (5 passing tests).

On mobile, profile editing prefills current values and refreshes the cached user after saving, and the friends screens list friends, received and sent requests, and accept/decline/cancel actions with loading, empty, and error states. A "Find people" screen searches members and sends requests from each row. Routes are registered behind authentication and linked from the profile tab. Friend-request acceptance claims the request and creates the friendship in one database transaction, and friend writes are rate-limited; the mobile screens typecheck but have not been run on a device.

Profile analytics add `GET /api/v1/users/me/analytics`, which summarizes the authenticated member's unique articles read, all recorded views, unique bookmarked articles, reads in the last 30 days, top interest category, and a per-category breakdown of reads, bookmarks, total interactions, and share percentages. Authenticated article reads write an `article_views` row and deduplicate repeated reads of the same article within a 30-minute window; anonymous reads are not recorded, only published articles count, and the counts are aggregated on read. The backend is covered by `backend/tests/profile-analytics.test.ts` (4 passing tests). On mobile, a "Reading & interests" card on the profile shows unique articles read, bookmarks, reads in the last 30 days, the top interest category, and per-category bars with loading, error/retry, and empty states; it refreshes when the profile regains focus, and bookmark changes invalidate its cache. The profile's separate bookmark and email-verification tiles were removed as redundant.

Phase 5 adds public communities with join, member roles, posts, votes, comments, and configurable post approval. Community creation inserts the creator as owner in one transaction. Joining is immediate for the owner's friends, while anyone else becomes a pending request that the owner must approve or reject; banned members are rejected, and posting, voting, and commenting require an active membership. Posts may carry an optional source link and an optional preview image, both validated as absolute HTTP/HTTPS URLs and checked against private/reserved hosts. Owners and admins can invite one of their friends, list the pending invitations they sent, and cancel an unanswered invitation; the invitation becomes an active membership only when the friend accepts, and pending invitations are also listed for the invitee to accept or decline. Authors and moderators can delete a post. When a community requires approval, only regular member posts stay pending and are visible only to their author and moderators until an owner, admin, or moderator approves or rejects them; owner, admin, and moderator posts publish immediately, a moderator cannot approve or reject a post they authored, and a rejection can include an optional reason. Every approval, rejection, role change, and ban is written to the moderation log. The backend is covered by `backend/tests/communities.test.ts` (29 passing tests). Attachment uploads remain deferred until a media storage provider exists; community invitations, join requests, and moderation decisions are delivered through the Phase 8 notification pipeline.

On mobile, a discovery screen searches communities, starts new ones, and accepts or declines received invitations, a detail screen joins, lists published posts, votes, opens post source links, opens each post's comment thread, and deletes posts as an author or moderator. A post screen shows the full discussion with a paginated comment thread where members can long-press to reply and authors can edit or delete their own comments, and additional screens cover the member list, a composer that mirrors the article sharing form with an optional source-link field, SSRF-safe link-preview fetching (title, description, and preview image with remove action) and reports the pending state, the moderator approval queue with an optional rejection reason and preview image, sent-invitation management with cancel, and an invite-friends screen for owners and admins. Preview images are rendered on the post and moderation screens. All new routes are registered behind authentication and linked from the profile tab and community detail screen; these screens also typecheck but have not been run on a device.

Phase 6 adds durable messaging with Socket.IO as the delivery mechanism. Direct conversations use a sorted participant key and require a friendship; community conversations are created transactionally for active members and re-derive access from live membership so bans remove chat access. Every send requires a client message id, making retries and duplicated socket events idempotent, and a message is persisted before it is broadcast. Read receipts advance a monotonic read cursor and expose unread counts and participant read times. The socket gateway authenticates with the same access token as REST and authorizes each join and read against the database; typing and presence are ephemeral. The backend is covered by `backend/tests/messaging.test.ts` (12 passing tests). Group conversation creation and attachment uploads remain deferred; new-message notifications were added in Phase 8.

On mobile, a conversation list shows direct and community chats with unread badges and starts new direct chats from the friend list, while the chat screen renders an inverted paginated message history with sender labels, attachment links, typing state, read/sent indicators, and explicit connecting, offline, and reconnect states. Sending falls back to REST with the same client message id when the socket is unavailable. The messaging routes are registered behind authentication, the profile screen links to messages, and an active community member can open the community chat from its detail screen. These screens typecheck but have not been run on a device.

Phase 7 adds shared daily challenges and gamification. The first challenge-list request for a UTC date lazily asks Gemini (Google AI) for five validated JSON challenges, using that day's Open-Meteo forecast as optional context, so the feature works without a scheduler. If AI generation is unavailable or invalid, a deterministic weather-aware selection is used; if weather is also unavailable, the day has no challenges. Completion writes the completion, an optional proof link, a deterministic point transaction, the point balance, and the streak update in one transaction; duplicate and concurrent retries return the stored completion without awarding points again. Revocation removes the reward transaction and recomputes the balance and streak from stored transactions, and point totals cannot go negative. The backend is covered by `backend/tests/challenges.test.ts`, `backend/tests/challenges-ai.test.ts`, and `backend/tests/challenges-weather.test.ts`. Point badges are awarded automatically: fifty-two badges sit at rising point thresholds from 100 to 118,840 points, each is earned once, and a new badge sends a `BADGE_EARNED` notification. `GET /challenges/me/badges` returns the full catalog with earned dates and progress, and the gamification profile adds `allBadges` and `nextBadge`. Admin-only generation and scheduled generation remain deferred.

On mobile, a challenges screen shows points, current and longest streak, earned badges, and today's challenge cards with completed state, per-card busy state, and loading, empty, error, and retry states. A challenge is marked complete with a single action on its card; the server enforces one reward per completion. Proof links remain accepted by the API for existing data but are no longer collected in the app. The protected challenge route is linked from the profile's Progress section. These screens typecheck but have not been run on a device. See [`architecture.md`](./architecture.md) for the full planned scope and the deferred later phases.

Phase 8 adds an in-app notification inbox backed by `notifications` and a unique device-token registry in `user_push_tokens`. The backend paginates the inbox, exposes an unread count, marks one or all notifications as read with ownership checks, and registers device tokens so the latest authenticated owner wins and only that owner can remove the token. Domain services emit notifications for friend requests and acceptances, article comments and replies, article upvotes and downvotes, community invitations, new community posts, community post comments and replies, community post upvotes and downvotes, post approval/rejection, incoming join requests, join-request approvals, new messages, and challenge generation and completion, using a unique dedupe key so retries are idempotent. Vote and comment interactions carry distinct types (`ARTICLE_UPVOTE`, `ARTICLE_DOWNVOTE`, `COMMUNITY_POST_UPVOTE`, `COMMUNITY_POST_DOWNVOTE`, `COMMUNITY_POST_COMMENT`) so the inbox can say what happened without loading the related content. A replaceable push-provider boundary lives in infrastructure with an FCM HTTP v1 adapter that signs a service-account assertion with Node crypto, retries transient failures, removes invalid tokens, and never includes message, comment, or post content in the payload. The inbox row is persisted before push is attempted, push failures never fail the originating operation, `UserSettings.pushEnabled` gates push only, and a disabled provider keeps the feature fully usable without Firebase credentials. The backend is covered by 25 notification tests in the backend test suite. A durable push queue, delivery tracking, and badge award rules remain deferred.

On mobile, a notification center renders the paginated inbox with unread styling, relative timestamps, pull-to-refresh, infinite pagination, per-row and bulk mark-as-read actions, and deep links to the related article, conversation, community, friend screen, or challenges. An unread badge appears in the feed header and on the profile link. Push registration runs after sign-in and removes the token on sign-out, permission states are explained with an enable action or a system-settings shortcut, and notification taps are routed both at runtime and on cold start. The `expo-notifications` plugin and protected route are registered, but live delivery has not been exercised on a device. Android registers an FCM device token; iOS registers an APNs token, which needs an APNs bridge or the Expo Push Service for FCM-style delivery. Expo Go cannot register remote push tokens, so the client reports push as unsupported there and the inbox remains fully usable; push requires a development build with native Firebase/APNs configuration.

Phase 9 adds scheduled news ingestion and SSRF-safe link previews. Provider contracts live in `backend/src/infrastructure/news`: an RSS 2.0/Atom adapter parsed without a new dependency, a generic JSON news API adapter, and provider-specific adapters for GNews, NewsData.io, The Guardian, and NASA APOD, each reading its own key from the environment. `npm run db:seed` upserts one source per configured provider, and `npm run ingest` runs a single pass. An opt-in in-process scheduler (`INGESTION_ENABLED`, `INGESTION_INTERVAL_MINUTES`) runs on startup and then on an interval, skips overlapping runs, isolates source failures, and shuts down with the server; `POST /api/v1/articles/ingestion/run` triggers a run on demand using the `INGESTION_TRIGGER_TOKEN` shared secret. Ingestion reuses the Phase 3 canonical-URL normalizer, so tracking parameters and fragments collapse into one article, malformed items and oversized URLs are counted and skipped, concurrent duplicates fall back to an update, and a database unique constraint keeps runs idempotent. Feed-managed fields only are written, and `Article.editoriallyManaged` protects an article from later overwrites. Source health (`lastFetchedAt`, `lastSuccessAt`, `lastFailureAt`, `consecutiveFailures`, `lastError`) is persisted on `article_sources` and exposed to operators through the token-protected `GET /api/v1/articles/ingestion/sources`. The new `POST /api/v1/articles/url-preview` endpoint returns Open Graph/HTML metadata and an `alreadyOnEcoNews` flag, and both previews and submissions reject private, loopback, link-local, metadata, and single-label hosts; the preview fetcher additionally checks DNS answers, revalidates every redirect hop, rejects non-HTML responses, and caps redirects, bytes, and time. The backend is covered by `backend/tests/news-ingestion.test.ts` (9 tests). No mobile screens changed in this phase. Live provider credentials, a durable job queue, and admin-only ingestion controls remain deferred.

Phase 10 adds the governance layer. `POST /api/v1/reports` accepts article, article comment, community post, community post comment, message, and user targets; the polymorphic pair is validated against the matching table in the service layer, self-reports and duplicate pending reports are rejected, and a message can only be reported by a conversation participant. The response is a public DTO with no reporter, reviewer, description, or review metadata. The `admin` API exposes a filtered report queue, resolve and dismiss actions, platform-role lookup and replacement, and the audit log; every review and role change writes an `admin_logs` entry in the same transaction. Report review requires `MODERATOR` or stronger, role administration requires `ADMIN` or stronger, only a `SUPER_ADMIN` may grant or revoke the admin tier, and nobody may change their own roles. Reporting and administration writes are rate limited. The backend is covered by `backend/tests/moderation.test.ts` (17 tests) and `backend/tests/article-submission-review.test.ts` (9 tests), in a 225-test suite. Article submissions carry the author's own title, description, preview image (fetched through the SSRF-safe preview endpoint), and optional feed category, and are reviewed from the same admin surface: approving publishes the story as an article with those author-supplied fields and category (creating it or linking an existing canonical URL), records an audit entry, and notifies the submitter; rejecting keeps an optional reason. The mobile feed refetches on focus and approval invalidates the article caches, so an approved story appears without a manual refresh. On mobile, `features/reports` provides a reason sheet with optional details, busy and error states, and a submitted confirmation, wired into article and community post screens, and a role-gated Admin tab (hidden from regular members) opens queue counts, reported-content review, submitted-story approval, member role management, and the audit log. Message, comment, and user reporting remain API-only. Resolving a report records the decision but does not remove the reported content.

Phase 11 hardens the accumulated system for release. Every API response carries an `x-request-id` correlation id (safe client values preserved, others replaced) that is echoed in the header, attached to error envelopes and structured logs. `/health/live` is a dependency-free liveness probe, `/health/ready` reports `503` when the database is unreachable, `/health` remains the always-200 combined status, and `/health/metrics` exposes in-process request/status/method counters, latency, and error-code counts. A broad per-IP limiter now covers every versioned API route in addition to the existing per-feature buckets, and throttled responses expose `RateLimit-*` and `Retry-After` headers; `TRUST_PROXY` must be set for the real client IP behind Render. The PostgreSQL baseline was applied to Neon and replayed on a blank database (47 tables). The backend is covered by `backend/tests/observability.test.ts` (7 tests). REST and Socket.IO contracts, backup/retention guidance, rollback/forward-fix plans, deployment variables, and the mobile release checklist are documented in [`docs/contracts`](./docs/contracts) and [`docs/operations.md`](./docs/operations.md). The EAS Android APK and on-device smoke test are operational release steps documented in the checklist.

## License

No license has been selected yet. Add a license before publishing the repository for public reuse.
