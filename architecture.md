# Environmental Social Platform — Architecture

> **Document status:** Initial architecture baseline (v1.0)
>
> **Last updated:** 2026-12-04
>
> **Status:** Proposed; subject to implementation validation and product decisions.
>
> **Implementation roadmap:** See section 14 for the phase-by-phase delivery plan.

## 1. Product overview

The Environmental Social Platform is a mobile-first environmental information and community network. It combines:

- Local and international environmental, nature, wildlife, science, space, archaeology, climate, and conservation news.
- User-submitted links to external articles, with moderation.
- Mutual friendships, profiles, voting, bookmarks, and comments.
- Public interest-based communities with configurable post approval and community roles.
- Direct, group, and community messaging.
- Random daily environmental challenges.
- Points, streaks, badges, and profile activity analytics.
- In-app and push notifications.
- Platform-wide reporting and administration.

The platform should encourage reliable environmental information and practical environmental action. It should not imply that an external article is owned by the platform or reproduce copyrighted publisher content without permission.

## 2. Product decisions

These are the agreed initial decisions, not permanent technical limitations.

| Area                 | Initial decision                                   |
| -------------------- | -------------------------------------------------- |
| Mobile client        | React Native + Expo + TypeScript                   |
| Backend              | Node.js + Express.js + TypeScript                  |
| Database             | PostgreSQL hosted on Neon                          |
| ORM and migrations   | Prisma                                             |
| News ingestion       | Hybrid: APIs + RSS + user-submitted external links |
| Friend model         | Mutual friendship request and acceptance           |
| Communities          | Public and discoverable; joining is immediate      |
| Community moderation | Per-community configurable post approval           |
| Daily challenges     | Shared platform-wide random selection              |
| Real-time messaging  | Socket.IO                                          |
| Media storage        | Cloudinary or compatible object storage            |
| Push notifications   | Firebase Cloud Messaging                           |
| Backend deployment   | Render                                             |
| Android distribution | EAS Build APK for testing/distribution             |
| API style            | REST initially; Socket.IO for real-time events     |

The architecture is a **modular monolith**, not microservices. Keep modules independently organized so they can be extracted later only if scale and operational needs justify it.

## 3. High-level architecture

```mermaid
flowchart TB
    Mobile[React Native + Expo app]
    Admin[Future web administration client]
    API[Express + TypeScript API]
    Socket[Socket.IO gateway]
    Jobs[Background jobs / scheduled tasks]
    DB[(Neon PostgreSQL)]
    Media[Cloudinary / object storage]
    FCM[Firebase Cloud Messaging]
    News[External news APIs and RSS feeds]
    Email[Email provider]

    Mobile --> API
    Mobile <--> Socket
    Admin --> API
    API --> DB
    API --> Media
    API --> FCM
    API --> Email
    Socket --> DB
    Jobs --> News
    Jobs --> DB
    Jobs --> FCM
```

### Runtime responsibilities

- **Mobile app:** rendering, navigation, local interaction state, form validation for user experience, API calls, secure token handling, and presentation.
- **REST API:** authentication, authorization, validation, business rules, persistence, and response shaping.
- **Socket.IO:** real-time message delivery, typing indicators, presence, and relevant live updates. PostgreSQL remains the durable source of truth.
- **Background jobs:** news ingestion, daily challenge generation, notification dispatch/retries, cleanup, and aggregate refreshes.
- **PostgreSQL:** authoritative structured data and transactional consistency.
- **Object storage:** images and files. Store URLs and metadata in PostgreSQL, not file binaries.
- **External providers:** news sources, FCM, email, and media services. Integrations must be behind adapters/services so providers can be replaced.

## 4. Technology choices and boundaries

### Mobile

- React Native, Expo, TypeScript, Expo Router.
- TanStack Query for server state and caching.
- Zustand only for small cross-screen client state where needed.
- React Hook Form + Zod for forms and client-side validation.
- Keep UI components presentational. They must not contain API requests, database concepts, permission decisions, or business workflows.

### Backend

- Node.js + Express.js + TypeScript.
- Prisma for schema management, migrations, and database access.
- Zod (or a consistently selected validation library) for request validation.
- Socket.IO for real-time features.
- A job scheduler/queue abstraction for recurring and retryable work. Start with a simple scheduler if appropriate; introduce a durable queue such as BullMQ only when Redis and operational requirements justify it.
- Use structured logging and centralized error handling.

### Infrastructure

- Neon PostgreSQL.
- Render backend service.
- Cloudinary or compatible object storage.
- Firebase Cloud Messaging.
- Brevo (transactional email), behind a replaceable email provider boundary.
- EAS Build for Android APK generation.

Do not commit secrets. Use environment variables and separate development, staging, and production configuration.

## 5. Backend module boundaries

Recommended structure:

```text
backend/
  prisma/
    schema.prisma
    migrations/
    seed.ts
  src/
    app.ts
    server.ts
    config/
    shared/
      errors/
      middleware/
      validation/
      types/
      utils/
    infrastructure/
      database/
      storage/
      email/
      push/
      news-providers/
      jobs/
    modules/
      auth/
        auth.routes.ts
        auth.controller.ts
        auth.service.ts
        auth.repository.ts
        auth.validation.ts
        auth.types.ts
      users/
      friends/
      articles/
      news-ingestion/
      communities/
      messaging/
      challenges/
      gamification/
      notifications/
      reports/
      administration/
    sockets/
    jobs/
  tests/
```

Each module owns its routes, controller, service, repository, validation, and module-specific types where applicable.

**Dependency direction:**

```text
Routes -> Controllers -> Services -> Repositories -> Database
                         |
                         +-> provider interfaces -> infrastructure adapters
```

- Routes define HTTP endpoints and middleware composition.
- Controllers translate HTTP input/output; they do not implement business rules.
- Services implement use cases and business rules.
- Repositories encapsulate persistence queries.
- Provider interfaces isolate external services.
- Infrastructure adapters implement provider interfaces.
- Shared code must remain genuinely cross-cutting; do not use `shared/` as a dumping ground.

Avoid circular module dependencies. Cross-module operations should call an exported service interface or publish a domain event, not reach into another module's private files.

## 6. Mobile module boundaries

Recommended structure:

```text
mobile/
  app/                         # Expo Router route files/layouts only
  src/
    components/
      ui/                      # Generic reusable visual components
      layout/                  # Shared visual layouts
    features/
      auth/
        screens/               # Screen composition
        components/            # Feature-specific presentational UI
        hooks/                 # Feature orchestration and view state
        services/              # API client calls
        schemas/               # Form/input schemas
        types/
      news/
      friends/
      communities/
      messaging/
      challenges/
      gamification/
      profile/
      notifications/
    navigation/
    lib/
      api/
      query/
      storage/
    stores/                    # Small client-only state
    theme/
    assets/
```

**UI-only rule:** `components/` and `screens/` render props/state and forward user actions. They must not fetch data directly, call `fetch`/Axios, access AsyncStorage directly, contain business calculations, or decide authorization.

- API calls belong in feature `services/` or a shared typed API client.
- Reusable orchestration belongs in feature hooks.
- Server state belongs in TanStack Query.
- Client-only state belongs in a small store or local component state.
- Theme tokens and visual primitives belong in `theme/` and `components/ui/`.
- Expo Router files should be thin route declarations that compose feature screens.

### 6.1 Visual design system

The mobile app supports light and dark appearance. Semantic tokens live in `frontend/src/theme/colors.ts` (`lightColors` and `darkColors`); `frontend/src/theme/useTheme.ts` resolves the active palette from the persisted `ThemeMode` (`LIGHT`, `DARK`, or `SYSTEM`) and the device color scheme. Feature components and screens must not hardcode hex values: they read `useTheme().colors` or build their file-local StyleSheet through `useThemedStyles`.

The preference is stored per device in `frontend/src/stores/theme.store.ts` (AsyncStorage). The backend `user_settings.theme` column exists but is not written yet because no settings-update endpoint exists.

**Brand palette**

| Token                     | Hex       | Role                                                       |
| ------------------------- | --------- | ---------------------------------------------------------- |
| Forest (`primary`)        | `#135E4B` | Primary actions, active navigation, links, focus states    |
| Leaf (`secondary`)        | `#4CB572` | Secondary emphasis and decorative accents                  |
| Mint (`accent`, `border`) | `#A1D8B5` | Tinted surfaces, borders, dividers, active tab backgrounds |
| Mist (`background`)       | `#CCDCDB` | App screen background                                      |

**Supporting neutrals and semantics**

| Token       | Hex       | Role                                      |
| ----------- | --------- | ----------------------------------------- |
| `surface`   | `#FFFFFF` | Cards, inputs, headers, tab bar           |
| `text`      | `#14231C` | Primary text                              |
| `textMuted` | `#3F5A4F` | Secondary text and placeholders           |
| `danger`    | `#A93226` | Validation errors and destructive actions |

**Dark theme**

`darkColors` keeps the same semantic token names so screens do not branch on the scheme: `background` `#08130F`, `surface` `#0F1F18`, `surfaceMuted` `#14291F`, `text` `#E9F3ED`, `textMuted` `#A3BCAE`, `border` `#24412F`, `accent` `#1C3B2D`, `primary` `#6DD695`, `secondary` `#A1D8B5`, `danger` `#FF7A6E`.

Every colored background pairs with an explicit foreground token: `onPrimary`, `onSecondary`, and `onDanger`. Never use `surface` as text on a colored background, because `surface` is dark in the dark theme.

The appearance control lives in the Profile screen and offers System, Light, and Dark. `frontend/app.json` sets `userInterfaceStyle` to `automatic` so the OS can drive `SYSTEM` mode.

**Contrast rules**

- In the light theme, `onPrimary` text on `primary` measures 7.7:1 and meets AA for normal text; the dark palette uses a dark `onPrimary` on the lighter green for the same reason.
- `text` on `background` measures 11.5:1; `textMuted` on `background` measures 5.3:1.
- `primary` on `accent` measures 4.8:1, which is why active tabs and avatar letters use dark text/icons.
- `danger` on `background` measures 4.7:1 and remains usable for validation messages.
- `secondary` has insufficient contrast against white (about 2.6:1), so it is reserved for decorative accents and must never be the sole indicator of state or used for text on light surfaces.
- Validate contrast whenever a new color pairing is introduced.
- If the product needs a new color, add a named token here and document it in this table rather than scattering hex values.

**Brand mark**

- Source artwork: `frontend/econews-icon.svg`.
- Rasterized derivatives live in `frontend/assets/`: `icon.png`, `adaptive-icon.png`, `splash-icon.png`, `favicon.png`, and `logo.png`.
- In-app rendering must go through `frontend/src/components/ui/AppLogo.tsx`; feature screens should not import the logo asset directly.
- App icon, Android adaptive icon, splash screen, and web favicon are configured in `frontend/app.json`.

## 7. Initial database design

### 7.1 Database conventions

- PostgreSQL.
- UUID primary keys (`gen_random_uuid()`).
- `TIMESTAMPTZ` for instants; store and process timestamps in UTC.
- `snake_case` table and column names.
- Explicit foreign keys, unique constraints, and indexes.
- Use transactions for multi-record business operations.
- Prefer `ON DELETE RESTRICT` or soft deletion for valuable/auditable content. Cascade only for dependent records whose lifecycle is truly owned by the parent.
- Use JSONB only for genuinely flexible metadata, not as a substitute for relational columns.
- Keep uploaded files in object storage; database rows store URLs, provider keys, and metadata.
- Enum values below are an initial contract. They can be changed through migrations as product requirements evolve.

### 7.2 Entity inventory

The baseline contains 46 entities across nine domains.

| Domain        | Entities                                                                                                                                                                                                                         |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identity      | `users`, `user_profiles`, `user_settings`, `user_sessions`, `user_blocks`                                                                                                                                                        |
| Social        | `friend_requests`, `user_friends`                                                                                                                                                                                                |
| News          | `articles`, `article_sources`, `article_categories`, `article_tags`, `article_category_assignments`, `article_tag_assignments`, `article_votes`, `article_comments`, `article_bookmarks`, `article_submissions`, `article_views` |
| Communities   | `communities`, `community_members`, `community_invitations`, `community_posts`, `community_post_attachments`, `community_post_votes`, `community_post_comments`, `community_moderation_logs`                                     |
| Messaging     | `conversations`, `conversation_members`, `messages`, `message_attachments`, `message_read_receipts`                                                                                                                              |
| Challenges    | `challenge_categories`, `challenge_templates`, `daily_challenges`, `user_challenge_completions`, `challenge_proofs`                                                                                                              |
| Gamification  | `user_points`, `point_transactions`, `badges`, `user_badges`, `user_streaks`                                                                                                                                                     |
| Notifications | `notifications`, `user_push_tokens`                                                                                                                                                                                              |
| Governance    | `user_roles`, `content_reports`, `admin_logs`                                                                                                                                                                                    |

### 7.3 Initial PostgreSQL schema (DDL baseline)

This is a starting schema, not a generated migration. Review it, add any product-specific fields, and test it against the selected Prisma version before applying it to a shared or production database. Prisma models should be the canonical schema once adopted; do not maintain independent conflicting DDL and Prisma definitions.

```sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Enums
CREATE TYPE account_status AS ENUM ('ACTIVE', 'SUSPENDED', 'DEACTIVATED');
CREATE TYPE theme_preference AS ENUM ('LIGHT', 'DARK', 'SYSTEM');
CREATE TYPE friend_request_status AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED');
CREATE TYPE article_origin AS ENUM ('API', 'RSS', 'USER_SUBMITTED', 'EDITORIAL');
CREATE TYPE article_status AS ENUM ('PUBLISHED', 'ARCHIVED', 'REMOVED');
CREATE TYPE submission_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE vote_type AS ENUM ('UPVOTE', 'DOWNVOTE');
CREATE TYPE community_role AS ENUM ('OWNER', 'ADMIN', 'MODERATOR', 'MEMBER');
CREATE TYPE membership_status AS ENUM ('PENDING', 'ACTIVE', 'BANNED');
CREATE TYPE community_post_status AS ENUM ('PENDING', 'PUBLISHED', 'REJECTED', 'REMOVED');
CREATE TYPE community_invitation_status AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED');
CREATE TYPE conversation_type AS ENUM ('DIRECT', 'GROUP', 'COMMUNITY');
CREATE TYPE message_type AS ENUM ('TEXT', 'IMAGE', 'FILE', 'SYSTEM');
CREATE TYPE challenge_completion_status AS ENUM ('COMPLETED', 'REVOKED');
CREATE TYPE point_transaction_type AS ENUM ('CHALLENGE_COMPLETED', 'BADGE_REWARD', 'ADMIN_ADJUSTMENT');
CREATE TYPE notification_type AS ENUM (
  'FRIEND_REQUEST', 'FRIEND_ACCEPTED', 'ARTICLE_VOTE', 'ARTICLE_COMMENT',
  'COMMUNITY_INVITATION', 'COMMUNITY_POST_APPROVED', 'COMMUNITY_POST_REJECTED',
  'NEW_MESSAGE', 'CHALLENGE_AVAILABLE', 'CHALLENGE_COMPLETED', 'BADGE_EARNED', 'SYSTEM'
);
CREATE TYPE platform_role AS ENUM ('USER', 'MODERATOR', 'ADMIN', 'SUPER_ADMIN');
CREATE TYPE report_status AS ENUM ('PENDING', 'REVIEWING', 'RESOLVED', 'DISMISSED');

-- 1. Identity and profiles
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(320) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  email_verified_at TIMESTAMPTZ,
  account_status account_status NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE user_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  username VARCHAR(30) NOT NULL UNIQUE,
  display_name VARCHAR(80) NOT NULL,
  bio VARCHAR(500),
  avatar_url TEXT,
  location VARCHAR(160),
  website_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE user_settings (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  theme theme_preference NOT NULL DEFAULT 'SYSTEM',
  language VARCHAR(12) NOT NULL DEFAULT 'en',
  push_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  email_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE user_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  refresh_token_hash TEXT NOT NULL UNIQUE,
  device_name VARCHAR(160),
  device_id VARCHAR(200),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE user_blocks (
  blocker_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);

-- 2. Mutual friendships
CREATE TABLE friend_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  receiver_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status friend_request_status NOT NULL DEFAULT 'PENDING',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  responded_at TIMESTAMPTZ,
  CHECK (sender_id <> receiver_id)
);
CREATE UNIQUE INDEX friend_requests_one_pending_pair
  ON friend_requests (LEAST(sender_id, receiver_id), GREATEST(sender_id, receiver_id))
  WHERE status = 'PENDING';

CREATE TABLE user_friends (
  user_id_low UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_id_high UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id_low, user_id_high),
  CHECK (user_id_low < user_id_high)
);

-- 3. News and articles
CREATE TABLE article_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(200) NOT NULL,
  source_type VARCHAR(30) NOT NULL CHECK (source_type IN ('API', 'RSS', 'PUBLISHER', 'USER_SUBMITTED')),
  website_url TEXT,
  feed_url TEXT,
  external_source_key VARCHAR(300),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id UUID REFERENCES article_sources(id) ON DELETE SET NULL,
  submitted_by UUID REFERENCES users(id) ON DELETE SET NULL,
  origin article_origin NOT NULL,
  title VARCHAR(500) NOT NULL,
  summary TEXT,
  content_excerpt TEXT,
  canonical_url TEXT NOT NULL UNIQUE,
  image_url TEXT,
  publisher_name VARCHAR(200),
  published_at TIMESTAMPTZ,
  action_note TEXT,
  action_sources JSON,
  status article_status NOT NULL DEFAULT 'PUBLISHED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE article_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(120) NOT NULL UNIQUE,
  description TEXT
);

CREATE TABLE article_tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(80) NOT NULL,
  slug VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE article_category_assignments (
  article_id UUID NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES article_categories(id) ON DELETE CASCADE,
  PRIMARY KEY (article_id, category_id)
);

CREATE TABLE article_tag_assignments (
  article_id UUID NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  tag_id UUID NOT NULL REFERENCES article_tags(id) ON DELETE CASCADE,
  PRIMARY KEY (article_id, tag_id)
);

CREATE TABLE article_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id UUID NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vote vote_type NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (article_id, user_id)
);

CREATE TABLE article_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id UUID NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  parent_comment_id UUID REFERENCES article_comments(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE article_bookmarks (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  article_id UUID NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, article_id)
);

CREATE TABLE article_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submitted_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  source_url TEXT NOT NULL,
  proposed_title VARCHAR(500),
  status submission_status NOT NULL DEFAULT 'PENDING',
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  review_reason TEXT,
  article_id UUID UNIQUE REFERENCES articles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ
);

CREATE TABLE article_views (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id UUID NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  viewed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Public communities
CREATE TABLE communities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  slug VARCHAR(140) NOT NULL UNIQUE,
  description TEXT,
  icon_url TEXT,
  cover_url TEXT,
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  requires_post_approval BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE community_members (
  community_id UUID NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role community_role NOT NULL DEFAULT 'MEMBER',
  status membership_status NOT NULL DEFAULT 'ACTIVE',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (community_id, user_id)
);

CREATE TABLE community_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id UUID NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  inviter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  invitee_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status community_invitation_status NOT NULL DEFAULT 'PENDING',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  responded_at TIMESTAMPTZ
);

CREATE INDEX community_invitations_invitee_status_idx ON community_invitations (invitee_id, status);
CREATE INDEX community_invitations_community_status_idx ON community_invitations (community_id, status);

CREATE TABLE community_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id UUID NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  author_id UUID REFERENCES users(id) ON DELETE SET NULL,
  title VARCHAR(240),
  source_url VARCHAR(2048),
  content TEXT NOT NULL,
  status community_post_status NOT NULL DEFAULT 'PUBLISHED',
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE community_post_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  file_url TEXT NOT NULL,
  media_type VARCHAR(80) NOT NULL,
  position SMALLINT NOT NULL DEFAULT 0
);

CREATE TABLE community_post_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vote vote_type NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (post_id, user_id)
);

CREATE TABLE community_post_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  parent_comment_id UUID REFERENCES community_post_comments(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE community_moderation_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id UUID NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  moderator_id UUID REFERENCES users(id) ON DELETE SET NULL,
  post_id UUID REFERENCES community_posts(id) ON DELETE SET NULL,
  action VARCHAR(40) NOT NULL,
  reason TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Messaging
CREATE TABLE conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_type conversation_type NOT NULL,
  community_id UUID UNIQUE REFERENCES communities(id) ON DELETE CASCADE,
  direct_key VARCHAR(100) UNIQUE,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (
    (conversation_type = 'COMMUNITY' AND community_id IS NOT NULL AND direct_key IS NULL)
    OR (conversation_type = 'DIRECT' AND community_id IS NULL AND direct_key IS NOT NULL)
    OR (conversation_type = 'GROUP' AND community_id IS NULL AND direct_key IS NULL)
  )
);

CREATE TABLE conversation_members (
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_read_at TIMESTAMPTZ,
  PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id UUID REFERENCES users(id) ON DELETE SET NULL,
  content TEXT,
  message_type message_type NOT NULL DEFAULT 'TEXT',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  edited_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ
);

CREATE TABLE message_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  file_url TEXT NOT NULL,
  media_type VARCHAR(80) NOT NULL,
  file_size BIGINT
);

CREATE TABLE message_read_receipts (
  message_id UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  read_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id, user_id)
);

-- 6. Daily challenges
CREATE TABLE challenge_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL UNIQUE,
  description TEXT
);

CREATE TABLE challenge_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID REFERENCES challenge_categories(id) ON DELETE SET NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  difficulty VARCHAR(20) NOT NULL DEFAULT 'EASY'
    CHECK (difficulty IN ('EASY', 'MEDIUM', 'HARD')),
  points_reward INTEGER NOT NULL DEFAULT 10 CHECK (points_reward >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE daily_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES challenge_templates(id) ON DELETE RESTRICT,
  challenge_date DATE NOT NULL,
  display_order SMALLINT NOT NULL DEFAULT 1,
  UNIQUE (template_id, challenge_date),
  UNIQUE (challenge_date, display_order)
);

CREATE TABLE user_challenge_completions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  daily_challenge_id UUID NOT NULL REFERENCES daily_challenges(id) ON DELETE RESTRICT,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status challenge_completion_status NOT NULL DEFAULT 'COMPLETED',
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, daily_challenge_id)
);

CREATE TABLE challenge_proofs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  completion_id UUID NOT NULL REFERENCES user_challenge_completions(id) ON DELETE CASCADE,
  file_url TEXT NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Gamification
CREATE TABLE user_points (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  total_points BIGINT NOT NULL DEFAULT 0 CHECK (total_points >= 0),
  current_level INTEGER NOT NULL DEFAULT 1 CHECK (current_level >= 1),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE point_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  points INTEGER NOT NULL,
  transaction_type point_transaction_type NOT NULL,
  reference_type VARCHAR(60),
  reference_id UUID,
  idempotency_key VARCHAR(200) UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE badges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL UNIQUE,
  description TEXT NOT NULL,
  icon_url TEXT,
  criteria_type VARCHAR(80) NOT NULL,
  criteria_value INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE user_badges (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  badge_id UUID NOT NULL REFERENCES badges(id) ON DELETE CASCADE,
  earned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, badge_id)
);

CREATE TABLE user_streaks (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  current_streak INTEGER NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
  longest_streak INTEGER NOT NULL DEFAULT 0 CHECK (longest_streak >= 0),
  last_activity_date DATE
);

-- 8. Notifications
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  notification_type notification_type NOT NULL,
  reference_type VARCHAR(60),
  reference_id UUID,
  dedupe_key VARCHAR(200) UNIQUE,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE user_push_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  platform VARCHAR(20) NOT NULL CHECK (platform IN ('ANDROID', 'IOS')),
  device_id VARCHAR(200),
  last_used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. Platform governance
CREATE TABLE user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role platform_role NOT NULL DEFAULT 'USER',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

CREATE TABLE content_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID REFERENCES users(id) ON DELETE SET NULL,
  target_type VARCHAR(40) NOT NULL,
  target_id UUID NOT NULL,
  reason VARCHAR(100) NOT NULL,
  description TEXT,
  status report_status NOT NULL DEFAULT 'PENDING',
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE admin_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(120) NOT NULL,
  target_type VARCHAR(60),
  target_id UUID,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- High-value query indexes
CREATE INDEX idx_articles_feed ON articles (status, published_at DESC);
CREATE INDEX idx_articles_source ON articles (source_id);
CREATE INDEX idx_article_votes_article ON article_votes (article_id);
CREATE INDEX idx_article_comments_thread ON article_comments (article_id, created_at);
CREATE INDEX idx_article_views_article_date ON article_views (article_id, viewed_at);
CREATE INDEX idx_community_posts_feed ON community_posts (community_id, status, created_at DESC);
CREATE INDEX idx_community_members_user ON community_members (user_id, status);
CREATE INDEX idx_messages_conversation_date ON messages (conversation_id, created_at DESC);
CREATE INDEX idx_notifications_inbox ON notifications (user_id, is_read, created_at DESC);
CREATE INDEX idx_daily_challenges_date ON daily_challenges (challenge_date);
CREATE INDEX idx_completions_user_date ON user_challenge_completions (user_id, completed_at DESC);
CREATE INDEX idx_reports_queue ON content_reports (status, created_at);
CREATE INDEX idx_friend_requests_receiver ON friend_requests (receiver_id, status, created_at DESC);
```

### 7.4 Important schema notes and safeguards

The DDL is intentionally an initial baseline. Before production, implement and test the following in services and/or database constraints:

1. **Friend request lifecycle:** prevent self-requests, prevent duplicate pending requests in either direction, handle reverse-direction pending requests, and create/delete the sorted friendship row atomically on acceptance/removal.
2. **Friendship key generation:** sort the two UUIDs consistently in the service before inserting `user_friends`.
3. **Community authorization:** only active members can post or access community chat; only authorized OWNER/ADMIN/MODERATOR roles can moderate. Ensure the creator is inserted as OWNER in the same transaction as community creation.
4. **Community conversation:** create its conversation transactionally with the community, and synchronize membership/bans with conversation access.
5. **Direct conversations:** create `direct_key` from the two sorted user IDs; ensure the participants are friends if that is the product rule.
6. **Article submission approval:** approval must create/link the canonical article and update submission status in one transaction. Validate and normalize URLs and deduplicate canonical URLs.
7. **Article source types:** keep source metadata and external provider identifiers; never store API keys in source rows.
8. **Challenge generation:** run once per platform date in the chosen product timezone; use a transaction and the unique constraints to make retries safe.
9. **Challenge completion and points:** create completion, point transaction, update point balance, and update streak atomically. Enforce one reward per completion with a deterministic idempotency key.
10. **Notification emission:** persist the inbox row before attempting push, and derive `dedupe_key` from the source event (for example `message:<messageId>:<recipientId>`) so retries cannot duplicate notifications. Push delivery is best-effort and must never fail the originating domain operation. Token values are provider secrets: store them only in `user_push_tokens`, reassign them to the latest authenticated owner, and delete them when the provider reports them invalid.
11. **Content reports:** `target_type` + `target_id` is polymorphic and cannot use a normal foreign key. Validate target existence/type in the service layer; consider dedicated report tables if strict FK enforcement is required.
12. **Views and analytics:** avoid recording every repeated refresh as a meaningful unique view. Authenticated article reads are deduplicated within a 30-minute window; consider partitioning or pre-aggregation if view volume grows.
13. **Soft deletion and retention:** define account deletion, article removal, message deletion, and audit retention policies before launch.
14. **Updated timestamps:** Prisma `@updatedAt` handles application writes; raw SQL/background writes must also maintain timestamps or use triggers consistently.
15. **Privacy:** do not expose email, token hashes, session data, private messages, or internal moderation metadata in public API responses.

The original entity inventory includes `user_roles` as platform roles. Community roles remain in `community_members.role`; these are separate authorization domains.

## 8. Core relationship rules

- One user has one profile and one settings record.
- A user can send and receive many friend requests.
- A friendship is mutual and represented by one sorted user pair.
- Articles can have one source and many categories/tags.
- Users can vote once per article and once per community post; changing a vote updates the existing row.
- Article comments and community post comments support threaded replies through `parent_comment_id`.
- Communities have many members and posts.
- A community may have one shared community conversation.
- Direct conversations have exactly two participants in the initial product; group conversations have multiple participants.
- A challenge template can be selected for many dates; a daily challenge can have many user completions.
- A user can earn each badge once. Badges use the `TOTAL_POINTS` criterion; the 52 badge thresholds live in `backend/src/modules/challenges/challenges.badges.ts` and are never revoked once earned.
- Notifications belong to a recipient and may optionally reference an actor and target.

## 9. API design principles

Use versioned REST endpoints, for example `/api/v1/...`.

Suggested resource groups:

```text
/api/v1/auth
/api/v1/users
/api/v1/friends
/api/v1/articles
/api/v1/article-submissions
/api/v1/communities
/api/v1/community-posts
/api/v1/conversations
/api/v1/messages
/api/v1/challenges
/api/v1/me/points
/api/v1/me/badges
/api/v1/notifications
/api/v1/reports
/api/v1/admin
```

Principles:

- Use pagination for feeds, comments, messages, and member lists.
- Prefer cursor pagination for frequently changing feeds.
- Validate all request bodies, parameters, and query strings.
- Use consistent response and error formats.
- Apply authorization in backend middleware/services, never only in the mobile UI.
- Rate-limit authentication, submission, voting, reporting, and messaging endpoints.
- Make retryable write operations idempotent where practical.
- Keep API DTOs separate from Prisma model types.

## 10. Security and privacy

- Hash passwords with Argon2id or bcrypt using a current secure configuration.
- Use short-lived access tokens and rotated, hashed refresh tokens.
- Store secrets only in environment variables or a secret manager.
- Validate ownership and permissions for every private resource.
- Sanitize and validate external URLs; defend against SSRF in URL preview/news ingestion services.
- Limit upload size, MIME types, and file count; use provider-side upload policies.
- Apply rate limits and abuse controls.
- Use TLS for all production traffic.
- Avoid logging credentials, tokens, message contents, or sensitive personal data.
- Provide account export/deletion and clear retention policies before public launch.

## 11. Scalability and change strategy

Start simple and scale from evidence.

| Concern        | Start with                                 | Scale path                                                   |
| -------------- | ------------------------------------------ | ------------------------------------------------------------ |
| Backend        | One modular Express service                | Extract independently deployable modules only when justified |
| Database       | Neon PostgreSQL                            | Query tuning, indexes, read replicas/plan upgrades           |
| News ingestion | Scheduled worker                           | Durable queue, retries, provider-specific workers            |
| Real-time      | Socket.IO on one instance                  | Redis adapter and horizontally scaled socket nodes           |
| Media          | Cloudinary                                 | CDN/object-storage strategy                                  |
| Analytics      | Indexed event tables and aggregate queries | Materialized views, rollups, analytics store                 |
| Search         | PostgreSQL full-text search                | Dedicated search service if justified                        |
| Notifications  | FCM + database inbox                       | Queue, retry workers, delivery tracking                      |

### Schema evolution rules

- Every schema change must be a reviewed migration.
- Never edit an already-applied production migration.
- Prefer additive changes: add nullable fields/tables first, deploy compatible code, backfill, then enforce constraints.
- Avoid destructive renames/drops in the same release as application code changes.
- Seed reference data idempotently.
- Keep a rollback or forward-fix plan for each production migration.
- Update this document when an architectural decision materially changes.

## 12. Out of scope for initial release

These can be added later without blocking the baseline:

- Personalized recommendation engine.
- Follow/follower model (current decision is mutual friendship).
- Private communities (current decision is public communities).
- User-specific personalized daily challenge generation.
- Environmental impact estimates and carbon accounting.
- Location-based cleanup events and event attendance.
- AI article summarization or classification.
- Web client and standalone admin dashboard.
- Advanced moderation automation and reputation scoring.

## 13. Definition of done for the architecture baseline

- [ ] Prisma schema represents the approved entities and relationships.
- [ ] Migrations apply cleanly to a fresh PostgreSQL database.
- [ ] Seed data is repeatable.
- [ ] Foreign keys, unique constraints, and indexes are tested.
- [ ] Authorization rules are covered by tests.
- [ ] News ingestion handles duplicates and provider failures.
- [ ] Challenge generation and point awards are idempotent.
- [ ] Community and direct-chat membership rules are enforced server-side.
- [ ] Environment variables and deployment secrets are documented.
- [ ] API and Socket.IO contracts are documented.

## 14. Phased implementation roadmap

This roadmap is the execution plan for the baseline above. The full 45-entity design is the target state, not a single build task. Implement one coherent phase at a time, review it, and only then start the next phase.

### 14.1 Phase rules

- One phase should normally produce one reviewable pull request: a migration, one backend module slice, one mobile feature slice, and tests.
- Do not introduce Prisma models that no service uses. Add tables when the owning phase needs them.
- Every schema change requires a Prisma migration. Never edit an applied migration.
- Backend authorization, validation, and ownership checks ship with the endpoint in the same phase. Mobile-only guards do not count.
- TanStack Query owns server state. Do not move server-owned records into a persistent Zustand store.
- Each phase ends with: `npm run typecheck`, backend `npm run build`, relevant tests, an updated `.env.example` if variables changed, and updated README/architecture notes if contracts changed.
- If a phase becomes too large, split it into backend-first and mobile-follow-up slices, but do not leave the backend slice without tests.

### 14.2 Current status

| Phase | Area                                              | Status   |
| ----- | ------------------------------------------------- | -------- |
| 0     | Initial scaffold                                  | Complete |
| 1     | Database foundation, identity, and authentication | Complete |
| 2     | Persistent article read model                     | Complete |
| 3     | Article interactions and submissions              | Complete |
| 4     | Profiles and mutual friendships                   | Complete |
| 5     | Communities and community posts                   | Complete |
| 6     | Messaging and real-time delivery                  | Complete |
| 7     | Daily challenges and gamification                 | Complete |
| 8     | In-app and push notifications                     | Complete |
| 9     | News ingestion and URL previews                   | Complete |
| 10    | Reporting, moderation, and administration         | Complete |
| 11    | Release hardening                                 | Complete |

### Phase 0 — Initial scaffold (complete)

**Delivered:**

- Expo Router app with feature folders, TanStack Query, small Zustand store, API client, theme tokens, and placeholder screens.
- Express modular monolith with shared error handling, validation, structured logging, `/api/v1`, and health check.
- Database connection via `DATABASE_URL` and Prisma Client generation (originally MySQL; now PostgreSQL).
- Git repository with `.env` files ignored.

**Not included:** Prisma models, migrations, auth, real persistence, Socket.IO, jobs, or provider integrations.

### Phase 1 — Database foundation, identity, and authentication

**Goal:** Establish the first real persisted domain and a trustworthy authentication context that later phases can use.

**Schema/models:** `users`, `user_profiles`, `user_settings`, `user_sessions`, `password_reset_codes`, `user_roles`, `user_blocks`.

**Backend:**

- Add the Prisma models and first migration.
- Implement `auth` and `users` modules: signup, login, logout, refresh-token rotation, and current-user endpoint.
- Hash passwords with Argon2id or bcrypt; hash refresh tokens before storage.
- Add authentication middleware that derives the user from verified server-side context.
- Add initial seed for a local admin/test user; keep it idempotent.

**Mobile:**

- Add auth feature screens, form schemas, token storage appropriate for mobile, and protected route groups.
- Replace the placeholder profile with the authenticated profile shell.

**Schema/provider (resolved):** one Prisma schema is the implementation source of truth, now targeting PostgreSQL. Models use portable UUID string IDs, named relations, indexes, and Prisma enums. The project was initially developed on MySQL; that migration chain is archived under `prisma/migrations-mysql` and the active PostgreSQL chain starts from a baseline generated from the schema. Neon hosts the deployed database and a local PostgreSQL server is used for development. Do not maintain two drifting schemas.

**Delivered:**

- First migration for `users`, `user_profiles`, `user_settings`, `user_sessions`, `user_roles`, and `user_blocks`.
- `auth` and `users` modules with signup, login, logout, refresh-token rotation, and current-user lookup.
- bcrypt password hashing, hashed opaque refresh tokens, atomic session rotation, and account-status enforcement in middleware and refresh.
- Password reset through `password_reset_codes`: a 6-digit code with a 10-minute lifetime, HMAC-SHA256 under the server secret, and a five-attempt limit; verification exchanges the code for a short-lived opaque ticket, and redeeming the ticket changes the password and revokes all sessions in one transaction. The request endpoint returns a generic `202` for every address and invalidates earlier codes. Email goes through a replaceable provider boundary with a Brevo adapter; an unconfigured or failing provider is logged and never changes the response.
- Idempotent local admin/test seed behind optional `SEED_ADMIN_*` variables.
- Mobile auth screens with React Hook Form + Zod validation, SecureStore refresh-token persistence, in-memory access tokens, API refresh-and-retry, protected route groups, and the authenticated profile shell, plus a two-step password-reset flow: forgot-password requests a code, a modal verifies the code, and a second modal sets the new password. Both modals are available without a session, and a successful reset clears the stored session before returning to sign-in.
- Integration tests against a separate `econews_test` database.

**Exit criteria:**

- Migration applies cleanly to a fresh database. Verified against the separate test database.
- Duplicate email/username, invalid credentials, refresh rotation/revocation, expired sessions, and suspended-account access are tested.
- No password hash, refresh-token hash, or private session metadata is returned by any endpoint; response-shape tests guard this.
- `user_blocks` persistence is in place, but block-enforcement endpoints belong to the phases that introduce friend/community interactions.

### Phase 2 — Persistent article read model

**Goal:** Replace the in-memory article repository with real persisted articles and categories.

**Schema/models:** `article_sources`, `articles`, `article_categories`, `article_tags`, `article_category_assignments`, `article_tag_assignments`, `article_views`.

**Backend:**

- Add models and migration.
- Keep `articles` module boundaries unchanged; replace only the repository implementation.
- Implement paginated list, detail, category list, category filtering, and search.
- Return explicit API DTOs; do not expose Prisma models directly.

**Delivered:**

- Migration for `article_sources`, `articles`, `article_categories`, `article_tags`, `article_category_assignments`, `article_tag_assignments`, and `article_views`.
- Prisma-backed article repository with page/limit pagination, slug category filtering, title/summary/excerpt search, published-only detail lookup, and category listing.
- Explicit article list/detail DTO mappers that compute read time and never expose Prisma relationship fields.
- The in-memory data source and the unauthenticated placeholder article-create endpoint are removed; user submissions belong to Phase 3.
- Idempotent category seed data plus optional local demo articles behind `SEED_DEMO_ARTICLES=true`.
- Mobile feed, search, and article detail screens wired to the persisted DTOs, with local bookmarks unchanged and an external "Read full story" action.
- Integration tests for pagination, category filtering, search, malformed queries, missing/archived detail, category ordering, DTO shape, and canonical-URL uniqueness.
- `article_views` is migrated; authenticated view recording and the analytics aggregation shipped with the profile analytics work described under Phase 4.

**Mobile:**

- Wire the existing feed, search, and article detail screens to persistent data.
- Keep bookmarks local for now; they move server-side in Phase 3.

**Exit criteria:**

- Pagination, filtering, empty states, and malformed query parameters are tested.
- Canonical URL uniqueness and missing-article responses are tested.
- The placeholder in-memory data source is removed.

### Phase 3 — Article interactions and submissions

**Goal:** Add user interactions around articles without adding a separate feature module for every small table.

**Schema/models:** `article_votes`, `article_comments`, `article_bookmarks`, `article_submissions`.

**Backend:**

- Add vote, comment, bookmark, and submission endpoints in the `articles` module.
- Enforce one vote per user per article, ownership for comment edits/deletes, and authenticated bookmarks.
- Validate and normalize submitted URLs; prevent duplicate canonical articles.
- Add rate limits for submissions and comments.

**Mobile:**

- Add vote/comment controls, server-backed bookmarks, and article submission form.
- Replace the local bookmark store with TanStack Query state plus a small optimistic UI layer.

**Delivered:**

- Migration for `article_votes`, `article_comments`, `article_bookmarks`, and `article_submissions`, including per-user vote uniqueness, comment threading/soft deletion, bookmark ownership, submission URL hashing, and status-specific submission uniqueness.
- Article endpoints for vote upsert/removal, bookmark add/remove/list, paginated comment read/create/update/delete with ownership checks, and authenticated submission create/list.
- Optional bearer authentication on public article reads so list/detail responses can include the viewer's vote and bookmark state without making the feed private.
- Submission URL normalization (HTTP/HTTPS only, no credentials/fragments/tracking parameters) plus duplicate detection against existing canonical articles and the caller's pending/approved submissions.
- In-process rate limits for interaction writes and a stricter submission bucket.
- Mobile feed/search/detail bookmark state, optimistic bookmark toggles, vote controls with live stats, paginated comments with create/delete, and a submission form with recent-submission statuses.
- The local Zustand bookmark store was deleted; bookmarks now come from TanStack Query and the API.
- Integration tests for duplicate/changed votes, vote removal, bookmark idempotency and isolation, comment pagination/replies/ownership, URL normalization, duplicate submissions, and invalid URLs.

**Exit criteria:**

- Duplicate votes, repeated submissions, comment ownership, and invalid URLs are tested. Verified.
- Server bookmarks survive reinstall; local-only bookmark state is removed. Verified.

### Phase 4 — Profiles and mutual friendships

**Goal:** Complete the social identity layer before communities and conversations depend on it.

**Schema/models:** `friend_requests`, `user_friends` (plus profile fields already added in Phase 1).

**Backend:**

- Implement profile read/update and friend-request send/accept/decline/cancel/list flows.
- Store friendships as a sorted user pair and apply it atomically on acceptance.
- Enforce self-request prevention and one pending request per unordered pair.
- Add user-block enforcement where visibility is affected.

**Mobile:**

- Add profile editing, friend list, and friend request screens.
- Use the authenticated user from Phase 1; never trust a client-supplied user ID.

**Delivered (backend):**

- Migration `20261203084009_phase_4_profiles_and_friendships` for `friend_requests` and `user_friends`, followed by `20261203085304_phase_4_remove_unique_friend_request_constraint`.
- `users` module additions: `GET /users/:userId` returns an explicit public profile DTO and hides it with `PROFILE_NOT_FOUND` when either user has blocked the other; `PATCH /users/me/profile` updates display name, bio, location, and website URL for the authenticated `ACTIVE` account and rejects an empty or non-strict payload. `POST /users/me/avatar` accepts one JPEG, PNG, or WebP image up to 5 MB, uploads it through the media storage provider, and stores the returned CDN URL on `user_profiles.avatar_url`.
- `friends` module with send, accept, decline, cancel, received list, sent list, friend list, remove friend, and friendship-status endpoints. All are authenticated from server-side context and paginated with `page`/`limit`.
- `GET /users?search=` discovers people: it matches `ACTIVE` public profiles by username or display name, excludes the viewer and both directions of a block, paginates, and adds a `relationship` field (`NONE`, `FRIEND`, `PENDING_SENT`, `PENDING_RECEIVED`) from two batched lookups so the client can disable or redirect the add action.
- Service-enforced invariants: no self-requests, one pending request per unordered pair in either direction, no request between blocked users, no duplicate friendship, and only the receiver responds or the sender cancels. Friendships store a sorted `(user_id_low, user_id_high)` pair.
- Acceptance is a single Prisma transaction: a conditional update claims the pending request and the sorted friendship row is upserted in the same transaction, so a failure cannot leave an accepted request without its friendship and concurrent accepts are idempotent.
- Friend-request and friendship writes (send, accept, decline, cancel, remove) are rate-limited with the in-process `FRIEND_WRITE_RATE_LIMIT_*` bucket.
- Integration tests in `backend/tests/friends.test.ts` cover public-profile shape and field privacy, block-hidden profiles, profile updates and empty payloads, user search and its relationship states, self-requests, duplicate and reverse-direction requests, decline/cancel reopening the pair, receiver/sender ownership, friendship creation and listing from both sides, removal, and friendship status.
- Profile analytics: `GET /users/me/analytics` returns unique articles read, all recorded views, unique bookmarked articles, unique articles read in the last 30 days, the top interest category, and a per-category breakdown with reads, bookmarks, total interactions, and a rounded share percentage. Authenticated article detail reads write an `article_views` row and deduplicate repeated reads of the same article within a 30-minute window; anonymous reads are never recorded. Only published articles contribute to totals and categories, and rows are aggregated on read rather than from a rollup table. `backend/tests/profile-analytics.test.ts` covers authentication, suspended accounts, the empty state, view deduplication, per-user isolation, published-only aggregation, and bookmark removal.

**Delivered (mobile):**

- Profile editing: `EditProfileScreen` prefills the current profile, validates with `editProfileSchema`, invalidates `["auth", "me"]` after saving, and returns to the profile.
- Friends feature slice: `friends.service.ts`, `types/friends.ts`, and `hooks/useFriends.ts` (friends, received/sent requests, send/accept/decline/cancel/remove, friendship status, profile update) with typed mutations.
- `FriendsScreen` lists friends with loading, empty, and error states plus a confirmed remove action; `FriendRequestsScreen` shows received and sent requests with counterpart names, per-row busy states, accept/decline/cancel, and inline retry states.
- `FindFriendsScreen` searches members by username or display name with a debounced input, shows each result's handle, location, and relationship state, and sends a friend request from the row (`Add`, `Request sent`, `Respond`, or `Friends`).
- The `friends`, `friend-requests`, `find-friends`, and `profile/edit` routes are registered in the protected root stack, the profile screen links to friends, requests, and editing, and the friends screen links to discovery and requests.
- Profile analytics: `features/profile` adds the analytics DTOs, an API service, and a TanStack Query hook for `GET /users/me/analytics`, plus a presentational `ProfileAnalyticsCard` under a "Reading & interests" section. The card shows unique articles read, bookmarks, reads in the last 30 days, the top interest category, and a per-category bar breakdown with loading, error/retry, and empty states. It refetches when the profile regains focus, and toggling a bookmark invalidates `["profile", "analytics"]`. The profile's separate bookmark and email-verification tiles were removed as redundant.

**Known Phase 4 gaps:**

- The friend and profile screens typecheck but have not been exercised on a device or emulator.
- The single-pending-request invariant is service-enforced; it has no database unique constraint of its own because the constraint on `(sender_id, receiver_id)` cannot express both directions of an unordered pair.

**Exit criteria:**

- Self-requests, duplicate pending requests, reverse-direction requests, acceptance atomicity, and block behavior are tested. Backend coverage in `backend/tests/friends.test.ts` passes (27 tests) and acceptance uses one transaction, including a concurrent-accept test; the mobile screens are verified by typecheck only because they have not been run on a device.

### Phase 5 — Communities and community posts (complete)

**Status:** Complete. The delivered slices are listed below; attachment uploads remain deferred, and community notifications were wired into the Phase 8 pipeline.

**Goal:** Deliver public communities with membership, roles, posts, and configurable approval.

**Schema/models:** `communities`, `community_members`, `community_invitations`, `community_posts`, `community_post_attachments`, `community_post_votes`, `community_post_comments`, `community_moderation_logs`.

**Backend:**

- Implement community create/list/detail/join, member roles, post CRUD, voting, comments, and attachment metadata.
- Insert the creator as OWNER in the same transaction as community creation.
- Enforce active membership for posting and OWNER/ADMIN/MODERATOR checks for moderation and approval.
- Apply the community's `requires_post_approval` setting when publishing posts.

**Mobile:**

- Add community discovery, detail, member list, post composer, and moderation actions for authorized roles.
- Handle pending/rejected post states clearly in the UI.

**Delivered (backend):**

- Migrations `20261203120000_phase_5_communities` and `20261203140000_phase_5_community_invitations` add the eight community tables. The Prisma models use the full `PENDING`/`PUBLISHED`/`REJECTED`/`REMOVED` post status, explicit relation names, and explicit foreign-key names so the model graph validates.
- `communities` module with create, discover/search, detail, join, member list, member role change, ban/unban, and invitation endpoints (send, received list, accept, decline, cancel). Creation inserts the community and its `OWNER` membership in one transaction, and generated slugs receive a numeric suffix on collision.
- Post endpoints: create, read, update, soft-delete, published feed, moderator pending queue, approve, and reject with an optional reason. `requires_post_approval` decides whether a new post starts `PUBLISHED` or `PENDING`.
- Vote endpoints create, replace, and remove one vote per member; comment endpoints create replies, paginate, validate the parent post, edit or soft-delete for the owner only, and return the parent author on replies. Attachments are stored as metadata on post creation.
- Joining is immediate for the owner's friends and creates an `ACTIVE` membership; anyone else becomes `PENDING` and is hidden from the member list until the owner approves or rejects the request. A pending request is idempotent, and approval switches it to `ACTIVE` while rejection deletes it so the user can ask again.
- Active membership is required for posting, voting, and commenting; `OWNER`/`ADMIN`/`MODERATOR` is required for the approval queue and moderator removals; role changes and bans are limited to owners/admins, and the owner is immutable. Pending and rejected posts are visible only to their author and to moderators.
- Approvals, rejections, moderator removals, role changes, bans, and unbans write `community_moderation_logs`. Community writes share the in-process `COMMUNITY_WRITE_RATE_LIMIT_*` bucket.
- Posts accept an optional `sourceUrl` and an optional preview `imageUrl`. Both must be absolute HTTP/HTTPS links, are normalized and checked against private/reserved hosts, are stored on `community_posts.source_url` and `community_posts.image_url`, and are returned in every post DTO.
- Only owners and admins invite, and only their own friends. Invitations are unique while pending, accepting claims the invitation and inserts the `ACTIVE` membership in one transaction, banned users cannot accept, and decline/cancel keep the invitation record with `DECLINED` or `CANCELLED`.
- Owners and admins can list the pending invitations they sent for a community (with invitee details) so they can review and cancel unanswered invitations.
- Only regular `MEMBER` posts wait for approval. `OWNER`, `ADMIN`, and `MODERATOR` posts publish immediately, and a moderator cannot approve or reject a post they authored (`SELF_MODERATION`).
- The owner lists pending join requests and approves or rejects them; both decisions write `community_moderation_logs`, and other roles get `OWNER_ONLY`.
- `backend/tests/communities.test.ts` adds 29 tests, including sent-invitation listing and cancellation visibility, comment replies, and comment-edit ownership, and the full backend suite passes against a freshly migrated test database.

**Delivered (mobile):**

- `features/communities` with types, service, and TanStack Query hooks for discovery, detail, membership, members, published posts, the pending queue, post creation, approval, rejection, sent invitations, post detail, and the comment thread.
- `CommunitiesScreen` searches communities with a debounced input, creates communities from an inline form, and lists received invitations with accept/decline actions; `CommunityDetailScreen` joins, lists published posts, votes, opens each post's source link, navigates to the post's comment thread, deletes posts as an author or moderator, and links to members, the composer, invite, sent invitations, and the moderator queue.
- `CommunityPostScreen` opens a single post with its vote state and a paginated comment thread. Active members can long-press any comment to reply with the target author highlighted, and comment authors can edit or soft-delete their own comments; comment controls are hidden until a post is published.
- `CommunityInvitationsScreen` lists the pending invitations an owner or admin sent, shows the invitee, and lets the inviter cancel an unanswered invitation after confirmation.
- `CommunityMembersScreen` lists roles and banned state, `CommunityPostComposerScreen` mirrors the article sharing form with an optional source-link field, SSRF-safe link-preview fetching (title, description, and preview image with a remove action), and reports the pending or published outcome. `CommunityPendingPostsScreen` shows the source link and preview image, approves, and rejects with an optional reason captured in a modal; the shared `CommunityPostMedia` component renders the preview image on the detail and post screens.
- `CommunityInviteFriendsScreen` lists the viewer's friends who are not yet members and invites them one at a time, and `CommunityJoinRequestsScreen` gives the owner a pending join queue with approve and reject actions.
- A pending join shows a waiting-for-owner banner and a "Request pending" row state instead of the join action.
- The `communities`, `communities/[communityId]`, `members`, `new-post`, `pending`, `invite`, `join-requests`, `invitations`, and `posts/[postId]` routes are registered in the protected root stack and linked from the profile tab and community detail screen.

**Known Phase 5 limitations:**

- The mobile screens typecheck and bundle but have not been exercised on a device or emulator.
- The composer sends text only. Attachment metadata is accepted by the API, so community and message file uploads remain deferred; Cloudinary now stores profile photos only.

**Exit criteria:**

- Non-members, banned members, and unauthorized moderators are tested.
- Approval flow, ownership checks, and transaction behavior are tested.

### Phase 6 — Messaging and real-time delivery (complete)

**Status:** Complete. The delivered slices and known limitations are listed below.

**Goal:** Add durable messaging first, then Socket.IO as the delivery mechanism.

**Schema/models:** `conversations`, `conversation_members`, `messages`, `message_attachments`, `message_read_receipts`.

**Backend:**

- Implement REST endpoints for conversation creation, participant lists, message history, and read receipts.
- Create direct conversations from sorted user IDs and only when the friendship rule allows it.
- Create community conversations transactionally with community membership rules from Phase 5.
- Add authenticated Socket.IO handlers for send, typing, presence, and read events.
- Persist messages before broadcasting them as successfully sent.

**Mobile:**

- Add conversation list, chat screen, attachment display, and read receipt indicators.
- Reconnect, offline, loading, and retry states are explicit.

**Delivered (backend):**

- Migration `20261204090000_phase_6_messaging` adds `conversations`, `conversation_members`, `messages`, `message_attachments`, and `message_read_receipts`. The Phase 6 Prisma models were already in the schema; the client id column and its per-conversation/per-sender unique constraint make sends retry-safe.
- `messages` module with create/list detail, participant lists, paginated history, idempotent sends, and read receipts. Direct conversations use a sorted participant key, require an existing friendship, and refuse block-hidden pairs. Community conversations are created transactionally with active members and reused; access is re-derived from live `community_members` state so pending and banned users are refused.
- Non-participants receive `CONVERSATION_FORBIDDEN` on reads, sends, and read receipts. `last_read_at` is monotonic and each read writes one `message_read_receipts` row per message from another sender.
- Socket.IO is attached to the same HTTP server with access-token handshake authentication. Handlers cover join/leave, send, typing, presence, and read events; every join and read is authorized against the database. A message is persisted before `message:created` is broadcast. Typing and presence are process-local, ephemeral delivery state.
- Messaging writes share the `MESSAGE_WRITE_RATE_LIMIT_*` in-process limiter. `backend/tests/messaging.test.ts` adds 12 tests for REST and sockets, including delivery only after persistence, duplicate socket replay, unauthenticated connections, non-participant joins and refused sends receiving no broadcasts, typing, and receipts.

**Delivered (mobile):**

- `features/messaging` with DTOs, API service, TanStack Query hooks, and `useConversationChat`, which owns socket connection, typing, read marking, and a REST fallback that reuses the same client message id after a socket failure.
- `ConversationsScreen` lists direct and community conversations with unread badges, pull-to-refresh, and a friend picker for starting direct chats. `ChatScreen` renders an inverted paginated message list, sender labels, attachment links, read/sent indicators for the newest own message, typing state, and explicit connecting/offline/reconnect banners.
- `messages/index` and `messages/[conversationId]` routes are registered behind authentication; the profile screen links to messages and an active community member can open the community chat from its detail screen.

**Known Phase 6 limitations:**

- The mobile screens typecheck but have not been exercised on a device or emulator.
- Group conversations are representable in the schema but have no creation endpoint or UI yet.
- A community conversation's participant list starts with the active members at creation time and adds later members when they open the chat. Membership authorization itself is always live.
- Message attachments are metadata-only. No media storage provider exists, so there is no upload flow; attachment links are displayed when a URL is supplied.
- Presence and typing are instance-local, and Socket.IO would need the Redis adapter before running more than one API instance.
- Each new message creates a `NEW_MESSAGE` notification for the other participants (Phase 8). There is no per-conversation mute, and no message deletion or edit endpoint; moderation belongs to Phase 10.

**Exit criteria:**

- Non-participants cannot read or send messages.
- Persistence happens before broadcast; socket events are not the source of truth.
- Replayed or duplicate send events do not create duplicate messages.

### Phase 7 — Daily challenges and gamification (complete)

**Status:** Complete. The delivered slices and known limitations are listed below.

**Goal:** Add shared daily challenges and reward bookkeeping with strict idempotency.

**Schema/models:** `challenge_categories`, `challenge_templates`, `daily_challenges`, `user_challenge_completions`, `challenge_proofs`, `user_points`, `point_transactions`, `badges`, `user_badges`, `user_streaks`.

**Backend:**

- Implement challenge admin/reference endpoints and the current day's challenge list.
- Generate the shared daily selection once per platform date using the unique constraints for retry safety.
- Complete challenges in one transaction: completion row, point transaction, point balance, and streak update.
- Use a deterministic idempotency key so a completion can only reward once.

**Mobile:**

- Add daily challenge list, proof upload, completion state, points, streak, and badge views.
- Show already-completed state and prevent duplicate submissions in the UI, while relying on the server for enforcement.

**Delivered (backend):**

- Migration `20261204100000_phase_7_challenges_and_gamification` adds `challenge_categories`, `challenge_templates`, `daily_challenges`, `user_challenge_completions`, `challenge_proofs`, `user_points`, `point_transactions`, `badges`, `user_badges`, and `user_streaks`.
- The `challenges` module exposes the paginated daily list, generation, completion, revocation, the caller's gamification profile, and completion history. `GET /challenges` lazily creates today's selection on the first read as a fallback, and the in-process daily scheduler (`CHALLENGE_SCHEDULER_ENABLED`, `CHALLENGE_GENERATION_HOUR_UTC`, `CHALLENGE_SCHEDULER_INTERVAL_MINUTES`) generates the selection after the configured UTC hour (default 00:00 UTC, the start of the challenge day) and sends the `CHALLENGE_AVAILABLE` notification on time. Generation asks Gemini (Google AI) for five JSON challenges, using the day's Open-Meteo forecast as optional context, validates the response strictly, and persists the generated templates and daily rows in one transaction. Invalid or unavailable AI output falls back to the deterministic weather-aware selection; when weather is also unavailable, no challenges are generated. Concurrent unique-constraint conflicts are absorbed.
- Completion runs in one transaction that writes the completion, an optional proof, a `CHALLENGE_COMPLETED` point transaction with the deterministic key `challenge:<userId>:<dailyChallengeId>`, the point-balance increment, and the streak update. Duplicate and concurrent retries return the stored completion with `alreadyCompleted: true` and award no extra points. Revocation marks the completion `REVOKED`, removes its reward transaction, recomputes the balance from transactions, and recomputes the streak.
- Challenge writes share the `CHALLENGE_WRITE_RATE_LIMIT_*` in-process limiter. `backend/tests/challenges.test.ts` covers authentication, lazy and repeated generation, AI generation, completion, duplicate and concurrent completion, revocation, non-negative derived totals, invalid dates, unknown identifiers, and HTTP(S)-only proof links; `backend/tests/challenges-ai.test.ts` covers prompt and response validation; `backend/tests/challenges-weather.test.ts` covers deterministic weather-driven selection; `backend/tests/challenges-scheduler.test.ts` covers the UTC hour gate and one-notification-per-user-per-day guarantee.

**Delivered (mobile):**

- `features/challenges` with DTOs, API service, TanStack Query hooks, and pure formatting helpers. `ChallengesScreen` shows points, current and longest streak, earned badges, and today's challenge cards with completed state, per-card busy state, and explicit loading, empty, error, and retry states.
- A challenge is completed with a single mark-complete action on its card; the app no longer collects a proof link, though the API continues to accept an optional `proofUrl` for existing data. The server validates it and enforces one reward. Completed challenges hide their actions, and every action is disabled while a completion is in flight.
- The `/challenges` route is registered behind authentication, and the profile screen links to it from a Progress section.

**Known Phase 7 limitations:**

- The mobile screens typecheck but have not been exercised on a device or emulator.
- The daily scheduler is in-process, so every API instance runs it; generation and notifications are idempotent, but a durable queue and leader election are deferred to release hardening. `GET /challenges` remains a lazy fallback when the scheduler is disabled.
- AI generation depends on `GOOGLE_AI_API_KEY` and the configured Gemini model; when it fails, deterministic weather generation is the fallback. Weather context requires `OPEN_METEO_LATITUDE` and `OPEN_METEO_LONGITUDE`, and the Open-Meteo key is optional for the public endpoint (a rejected key falls back to the keyless endpoint). Without AI and weather, the day has no challenges.
- The generation endpoint is authenticated but not restricted to an admin role. Platform-role enforcement belongs to Phase 10.
- Proof is a URL only. No media storage provider exists, so there is no upload flow.
- Revocation is a self-service API for the caller's own completion and is not exposed in the mobile app; moderation-driven revocation belongs to a later phase.
- There is no badge award rule engine yet, so the badge view only displays rows already present in `user_badges`.
- `user_points.current_level` is stored but remains `1`; no level formula has been defined.

**Exit criteria:**

- Repeated generation, duplicate completion, revoked completion, and repeated reward requests are tested.
- Point totals cannot go negative and are derived from point transactions.

### Phase 8 - In-app and push notifications (complete)

**Goal:** Add notification inbox and provider-backed delivery without putting provider logic in feature code.

**Schema/models:** `notifications`, `user_push_tokens`.

**Delivered:** the inbox and token registry, ownership-checked read state, unique `dedupe_key` emission from friend, article-interaction, community, messaging, and challenge services, a replaceable push boundary with an FCM HTTP v1 adapter and a disabled fallback, bounded retry and invalid-token cleanup, a mobile notification center with unread badges, permission states, token registration, and deep links.

Emitted events: friend requests and acceptances; article comments (author and parent comment author, never self); article upvotes and downvotes (article submitter); community invitations; new community posts (active members); community post comments and replies (post author and parent comment author, never self); community post upvotes and downvotes (post author); post approval and rejection (post author); incoming join requests (community owner only, since only owners review them); approved join requests (requester); new messages; and challenge generation and completion. `NotificationType` gained `COMMUNITY_JOIN_APPROVED`, `COMMUNITY_POST_CREATED`, `ARTICLE_UPVOTE`, `ARTICLE_DOWNVOTE`, `COMMUNITY_POST_UPVOTE`, `COMMUNITY_POST_DOWNVOTE`, `COMMUNITY_POST_COMMENT`, and `COMMUNITY_JOIN_REQUEST` across migrations `20261205100000_phase_8_community_challenge_notifications` and `20261205120000_phase_8_social_interaction_notifications`; new enum values are appended so existing rows stay valid.

**Known Phase 8 limitations:**

- Push delivery is attempted in-process after the inbox write; there is no durable queue or delivery tracking yet.
- Badge award rules do not exist, so `BADGE_EARNED` is only reachable through the emission helper.
- Live push delivery has not been exercised against Firebase or APNs credentials; the mobile screens typecheck but have not been run on a device.
- iOS receives an APNs token, which the FCM HTTP v1 adapter cannot address directly and needs an APNs bridge or the Expo Push Service.

**Backend:**

- Implement paginated notification inbox, mark-as-read, and push-token registration.
- Emit notifications from domain services in earlier phases: friend requests, comments, approvals, messages, challenges, badges.
- Add a replaceable push provider interface and FCM adapter behind infrastructure.
- Never log notification or message content.

**Mobile:**

- Add notification center, unread badge, and push-token registration.
- Handle notification permission states and deep links to the relevant screen.

**Exit criteria:**

- Token ownership, provider failure, retry, and deduplicated notification delivery are tested.
- In-app inbox works even when push is unavailable.

### Phase 9 — News ingestion and URL previews (complete)

**Goal:** Populate articles from external sources safely and predictably.

**Schema/models:** reused the Phase 2 `articles` and `article_sources` tables; no new core tables. Migration `20261205140000_phase_9_ingestion_health` adds source-health columns (`last_fetched_at`, `last_success_at`, `last_failure_at`, `consecutive_failures`, `last_error`) and `articles.editorially_managed`.

**Delivered:** a replaceable `NewsProvider` boundary in `src/infrastructure/news` with an RSS 2.0/Atom adapter (parsed without a new dependency), a generic JSON news API adapter (`NEWS_API_KEY`), and provider-specific adapters for GNews (`GNEWS_API_KEY`), NewsData.io (`NEWS_DATA_IO_API_KEY`), The Guardian (`THE_GUARDIAN_KEY`), and NASA APOD (`NASA_API_KEY`), selected by `ArticleSource.externalSourceKey`; an opt-in in-process scheduler (`INGESTION_ENABLED`, `INGESTION_INTERVAL_MINUTES`) that skips overlapping runs and is cleared on shutdown; `POST /api/v1/articles/ingestion/run` and `GET /api/v1/articles/ingestion/sources` behind the `INGESTION_TRIGGER_TOKEN` shared secret; canonical-URL normalization and unique-constraint deduplication with a create-race fallback to update; malformed-item skipping; per-source health persistence; and `POST /api/v1/articles/url-preview`, which returns Open Graph/HTML metadata plus an `alreadyOnEcoNews` flag. Submission validation and previews reject non-HTTP(S) schemes, embedded credentials, and private, loopback, link-local, metadata, multicast, and documentation addresses, including public hostnames whose DNS answers are private. Preview fetches revalidate every redirect hop, cap redirects, require HTML, and limit bytes and time. Ingestion writes only feed-managed fields and skips any article with `editorially_managed = true`. A deterministic keyword classifier assigns up to two of the seeded reference categories to each ingested article; assignments are additive so editorial categories survive, and `npm run backfill:categories` applies the classifier idempotently to older articles.

**Known Phase 9 limitations:**

- The scheduler is in-process and runs on every API instance; a durable job queue and leader election are deferred to release hardening.
- Supported adapters are GNews, NewsData.io, The Guardian, NASA APOD, generic JSON, and RSS/Atom. Adding another provider needs a new adapter and a seeded source row.
- The adapter is selected by `externalSourceKey`, so one source row polls exactly one provider; the same publisher reached through two providers is deduplicated only by canonical URL.
- NASA APOD contributes a daily space image article rather than a news feed, and its API is unavailable during some upstream outages.
- Source health is stored but not alerted on; there is no automatic disable after repeated failures.
- The ingestion endpoints are protected by a shared token rather than a platform admin role, which belongs to Phase 10.
- URL preview is a server-side fetch with SSRF checks but no caching layer, so repeated previews refetch the page.
- There is no image download or media storage; previewed and ingested image URLs are stored as external links.

### Phase 10 — Reporting, moderation, and administration (complete)

**Goal:** Close the governance loop after all content types exist.

**Schema/models:** `content_reports`, `admin_logs` (plus `user_roles` from Phase 1).

**Backend:**

- Implement report creation for articles, comments, posts, messages, and users.
- Validate polymorphic `target_type` + `target_id` in the service layer.
- Implement admin queues, resolve/dismiss actions, role management, and audit logging.
- Add strict platform-role guards and rate limits for reporting.

**Mobile:**

- Add report actions on content and a clear submitted state.
- Add a role-gated admin console for the moderation queues, submission review, role management, and the audit log.

**Delivered (backend):**

- Migration `20261206100000_phase_10_moderation_and_administration` adds `content_reports` (`ReportStatus` enum) and `admin_logs` with queue, target, reviewer, actor, and audit indexes.
- `POST /api/v1/reports` accepts `ARTICLE`, `ARTICLE_COMMENT`, `COMMUNITY_POST`, `COMMUNITY_POST_COMMENT`, `MESSAGE`, and `USER` targets, validates the polymorphic pair against the corresponding table in the service layer, rejects self-reports and duplicate pending reports from the same reporter, and requires a message reporter to be a conversation participant. The response is a public DTO with no reporter, reviewer, description, or review metadata.
- The `admin` API exposes queue counts, the paginated report queue with status and target-type filters, `resolve` and `dismiss` actions that write an `admin_logs` entry in the same transaction as the review, role lookup and replacement, and the paginated audit log. It also reviews non-community article submissions: the author supplies the proposed title, description, preview image, and optional feed category, and approve creates or links the canonical article with those fields (admin overrides remain optional), assigns the author's category, and marks the submission `APPROVED`; reject keeps an optional reason; both write audit entries and notify the submitter. A new submission also notifies every active moderator and administrator (`ARTICLE_SUBMISSION_PENDING`) with a link to the review queue. Report review and submission review require `MODERATOR` or stronger; role and audit endpoints require `ADMIN` or stronger; only a `SUPER_ADMIN` may grant or revoke the admin tier, and nobody may change their own roles.
- Reporting and administrative writes use dedicated in-process rate limiters. `backend/tests/moderation.test.ts` (17 tests) covers authentication, invalid and mismatched targets, message participation, duplicate pending reports, self-reports, queue authorization and filters, resolve/dismiss idempotency, audit entries, role escalation, self-role changes, and DTO leakage. `backend/tests/article-submission-review.test.ts` (6 tests) covers submission queue authorization, approval, article linking, rejection, and overview counts.

**Delivered (mobile):**

- `features/reports` with DTOs, an API service, a TanStack Query mutation hook, and a presentational report sheet with reason selection, optional details, busy state, error text, and a submitted confirmation.
- Article and community post screens expose a report action.
- An admin console is available only to platform staff: a role-gated Admin tab (hidden for regular members) opens queue counts and links to reported-content review, submitted-story approval/rejection, member role management, and the audit log. Each route is guarded in the client and re-enforced by the backend; the admin area is separate from the member feed.

**Known Phase 10 limitations:**

- Mobile report actions are wired on articles and community posts; message, comment, and user reporting are supported by the API but have no dedicated mobile entry point yet.
- Duplicate pending reports are rejected in the service layer but have no database uniqueness constraint, so two simultaneous submissions could both create a pending row.
- Resolving or dismissing a report records the decision and audit entry; it does not remove, hide, or otherwise act on the reported content. Content takedown and account actions remain future moderation work.
- There is no reporter feedback or appeal flow, and no notification is emitted when a report is reviewed.
- The mobile admin console covers the queues, roles, and audit log; it is not a full analytics or content-takedown dashboard.
- Rate limiting remains instance-local.

**Exit criteria:**

- Invalid targets, duplicate reports, unauthorized role changes, and audit entries are tested.
- No internal moderation metadata leaks into public DTOs.

### Phase 11 — Release hardening (complete)

**Goal:** Make the accumulated system safe and operable before a public release.

**Backend/ops:**

- Add global rate-limit policy for auth, messaging, voting, reporting, and submission endpoints.
- Add request correlation IDs, structured error metrics, health/readiness checks, and backup/retention documentation.
- Verify migration order on a fresh database and document rollback/forward-fix plans.
- Document Socket.IO event contracts and REST response contracts.

**Mobile/ops:**

- Verify offline, empty, error, loading, and retry states for every screen.
- Produce an EAS Android APK for internal testing.
- Confirm no secret is shipped in `EXPO_PUBLIC_*` variables.

**Delivered (backend/ops):**

- Request correlation: `x-request-id` is sanitized and echoed, included as `error.requestId`, and attached to logs (`request-context.middleware.ts`).
- A dependency-free metrics registry records request method/status/latency and error codes; `/health/metrics` exposes a snapshot.
- Health split into `/health/live` (liveness), `/health/ready` (readiness, 503 when the database is down), and the always-200 `/health` compatibility response.
- A global per-IP rate limiter covers every versioned API route (health excluded) on top of the per-feature buckets, with `RateLimit-*` and `Retry-After` headers and a configurable `TRUST_PROXY` hop count.
- The PostgreSQL baseline was applied to Neon and replayed on a blank database (47 tables), verified with `prisma migrate status`.
- REST and Socket.IO contracts are documented in `docs/contracts`, and backups, retention, rollback/forward-fix, deployment variables, and the mobile release checklist in `docs/operations.md`.
- `backend/tests/observability.test.ts` covers correlation ids, probe responses, error request ids, and metric counters.

**Known Phase 11 limitations:**

- The rate limiter and metrics registry are in-memory and per instance; a shared limiter store and a metrics backend are deployment follow-ups.
- The production PostgreSQL baseline, the EAS Android APK, and the on-device smoke test require credentials, infrastructure, or a device and were not produced in this repository change.
- Backup/retention and rollback steps are documented plans; the restore path has not been exercised against Neon.

**Exit criteria:**

- Full typecheck, lint, tests, backend build, migration replay, and device smoke test pass.
- Deployment environment variables are documented and secrets are not committed.

### 14.3 Dependency order

```text
Phase 0 -> Phase 1 -> Phase 2 -> Phase 3
                 \
                  -> Phase 4 -> Phase 5 -> Phase 6
                                      \
                                       -> Phase 10
Phase 1 -> Phase 7 -> Phase 8
Phase 2 -> Phase 9 -> Phase 8
All phases -> Phase 11
```

Do not start Phase 6 before Phases 4 and 5 because direct and community conversations depend on friendship and membership rules. Do not start Phase 8 before the domain events it consumes exist.

### 14.4 Per-phase completion checklist

Use this checklist to close every phase:

- [ ] Prisma models and migration added only for tables this phase owns.
- [ ] DTOs and validation schemas updated; Prisma types stay inside backend boundaries.
- [ ] Authorization and ownership checks enforced server-side.
- [ ] Mobile screens/components remain presentational; orchestration stays in hooks/services.
- [ ] Tests cover success, validation failure, authorization failure, and duplicate/retry cases.
- [ ] `npm run typecheck` and backend `npm run build` pass.
- [ ] `.env.example`, README, and this roadmap updated if contracts or status changed.
- [ ] Diff reviewed for unrelated changes and separation-of-concerns violations.

---

**Architecture principle:** Keep the system modular, explicit, testable, and boring in the best possible way. Optimize for correctness and maintainability first; scale individual bottlenecks when real usage demonstrates the need.
