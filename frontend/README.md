# EcoNews — Expo frontend

Initial setup for the React Native app. Frontend only: data comes from the `backend/` REST API.

## Structure

```
app/                         # Expo Router routes (thin composition only)
  sign-in.tsx                # Unauthenticated sign-in route
  sign-up.tsx                # Unauthenticated sign-up route
  forgot-password.tsx        # Unauthenticated password-reset request route
  reset-password.tsx         # Reset-code verification modal
  new-password.tsx           # New-password modal after code verification
  (tabs)/                    # Protected feed, bookmarks, and profile tabs
  article/[id].tsx           # Protected article detail route
  search.tsx                 # Protected search route, opened from the feed header
  submit-article.tsx         # Protected article submission route
  friends.tsx                # Protected friend list route
  friend-requests.tsx        # Protected received friend-request route
  communities/index.tsx      # Protected community discovery route
  communities/[communityId]/ # Protected detail, members, composer, and queue
  messages/index.tsx         # Protected conversation list route
  messages/[conversationId].tsx # Protected chat route
  challenges.tsx             # Protected daily challenges and points route
  notifications.tsx          # Protected notification center route
  profile/edit.tsx           # Protected profile editing route
src/
  components/ui/             # Reusable presentational components
  config/                    # EXPO_PUBLIC_* environment access
  features/auth/             # Auth screens, schemas, hooks, services, types
  features/communities/      # Discovery, detail, members, composer, approval queue
  features/news/             # News feature slice
    components/              # Feature-specific presentational UI
    hooks/                   # TanStack Query orchestration
    schemas/                 # Submission form validation
    screens/                 # Screen composition
    services/                # API calls
    types/                   # Feature DTOs
    utils/                   # Pure formatting helpers
  features/profile/          # Authenticated profile screen and profile editing
  features/friends/          # Friend list, friend requests, profile mutations
    screens/
    hooks/
    services/
    types/
  features/messaging/        # Conversation list, chat, realtime orchestration
    components/              # Presentational rows, bubbles, composer, banner
    hooks/                   # TanStack Query hooks + useConversationChat
    screens/
    services/
    types/
    utils/
  features/challenges/       # Daily challenges, points, streaks, badges
    components/              # Summary, challenge card, badge list
    hooks/
    screens/
    services/
    types/
    utils/
  features/notifications/    # Inbox, unread badge, push permission and deep links
    components/              # Notification row
    hooks/                   # Query hooks, push registration, response handling
    screens/                 # Notification center
    services/                # API calls and Expo Notifications adapter
    types/
    utils/                   # Copy, relative time, and deep-link mapping
  hooks/                     # Shared hooks
  lib/api/                   # Centralized HTTP client + auth header/refresh bridge
  lib/query/                 # QueryClient factory
  lib/realtime/              # Socket.IO client factory authenticated with the access token
  stores/                    # Small client-only state (Zustand)
  theme/                     # Visual tokens
```

UI files render props and hook results; they never call `fetch`, storage APIs, or implement business rules. The root layout uses `Stack.Protected` to keep authenticated tabs and unauthenticated auth routes separate.

Password reset is a two-step modal flow: `forgot-password` requests a 6-digit emailed code and shows a neutral "check your email" confirmation without revealing whether the address is registered; `reset-password` collects the email and code and exchanges them for a short-lived reset ticket; `new-password` collects the new password twice and, on success, clears the stored refresh token, every cached query, and the in-memory session before offering a sign-in link. The code and password screens are presented as modals and are available whether or not a session exists. The request confirmation deep-links into the code modal with the email prefilled, and the code screen also accepts a manually typed email when opened cold.

The access token is kept in memory only. The refresh token is stored with Expo SecureStore and rotated on app launch and after an unauthorized response. The API client owns header injection and one refresh-and-retry attempt; it does not import auth feature code. On launch, a themed loading screen shows the app mark and "Getting things ready…" while `wakeServer` probes the unauthenticated health endpoint until the API answers (bounded to 60 seconds). This wakes a suspended hosting instance before the session refresh runs, without telling the user the server was asleep. If the API still does not answer, a themed connection-error screen explains the likely causes (no internet, service unavailable) and offers a retry that keeps the stored refresh token instead of signing the user out.

## Setup

```bash
cd frontend
npm install
cp .env.example .env
npm start
```

| Variable              | Description                        |
| --------------------- | ---------------------------------- |
| `EXPO_PUBLIC_API_URL` | API base URL, including `/api/v1`. |

In development, a `localhost` URL is automatically replaced with the Expo dev-server host, so a physical device on the same network can reach the API on port `3000`.

If auto-detection cannot work in your setup, set the machine's LAN IP explicitly:

```env
EXPO_PUBLIC_API_URL=http://192.168.1.20:3000/api/v1
```

Restart Expo with `npx expo start -c` after changing `.env`, because public variables are inlined at bundle time.

Never put secrets in `EXPO_PUBLIC_*` variables. `.env` is gitignored; only `.env.example` is tracked.

## Scripts

- `npm start` — Expo dev server
- `npm run android` / `npm run ios` / `npm run web` — platform launchers
- `npm run typecheck` — TypeScript check

## Status

Phases 1-11 are implemented on the client (Phase 9 was backend-only): authentication with secure refresh-token storage and protected routes; persisted feed, search, categories, and article detail; authenticated voting, comments, and server-backed bookmarks with optimistic bookmark updates; an article submission form with recent-submission statuses; the social layer; communities; realtime messaging; daily challenges; the notification center with push registration; content reporting on articles and community posts; a role-gated admin console; profile reading analytics; and password reset through an emailed Brevo link.

Profile analytics add `features/profile/types/analytics.ts`, `services/profile.service.ts`, and `hooks/useProfileAnalytics.ts` for `GET /users/me/analytics`, plus a presentational `ProfileAnalyticsCard` under a "Reading & interests" section of the profile screen. The card shows unique articles read, bookmarks, articles read in the last 30 days, the top interest category, and a per-category bar breakdown with reads, bookmarks, and share percentages, with loading, error/retry, and empty states. The card refetches whenever the profile screen regains focus, and toggling a bookmark invalidates `["profile", "analytics"]`. The profile's separate bookmark and email-verification tiles were removed as redundant, leaving the analytics card as the single activity summary. These screens typecheck but have not been run on a device.

Phase 4 adds profile editing that prefills the current values, validates with `editProfileSchema`, invalidates `["auth", "me"]` after saving, and returns to the profile. The friends feature includes the API service, types, and TanStack Query hooks, a friend list with confirmed removal and loading/empty/error states, received/sent friend-request screens with counterpart names, per-row busy states, and accept/decline/cancel actions, and a find-people screen that searches members by username or display name and sends requests from each row. The profile screen links to friends, friend requests, and profile editing, the friends screen links to discovery, and all five routes are registered in the protected root stack.

Signing out and signing in both drop every cached query, so switching accounts cannot render the previous account's friends, requests, search results, or bookmark state. The screens typecheck but have not been exercised on a device or emulator. Friend-request acceptance is transactional and friend writes are rate limited on the backend.

Phase 5 is complete. It adds the communities feature: API types, service, and TanStack Query hooks; a discovery screen with debounced search and an inline create form; a detail screen with join or a pending-approval state, published posts, up/down votes, tappable source links, a link to each post's discussion, and delete actions for the author or a moderator; a member list with roles and banned status; a post composer that mirrors the article sharing form with an optional source-link field, SSRF-safe link preview fetching (title, description, and preview image with remove action), and reports the pending state when the community requires approval; a post screen with a paginated comment thread where members can long-press a comment to reply, see the target author highlighted, and edit or delete their own comments; a moderator queue that approves or rejects with an optional reason captured in a modal; an owner join-request queue with approve and reject actions; received invitations on the discovery screen with accept/decline actions; a sent-invitations screen where owners and admins cancel unanswered invitations; and an invite-friends screen for owners and admins. The profile screen links to communities, and all nine routes are registered behind authentication. Community writes are rate limited on the backend, and pending or rejected posts are hidden from members who are not their author. Attachment uploads remain deferred; community notifications are delivered through the Phase 8 notification center.

Phase 6 adds messaging. The conversation list shows direct and community conversations with unread badges, pull-to-refresh, and a friend picker that starts a direct chat. The chat screen loads an inverted paginated history, renders attachment links, labels community senders, shows typing state and a read/sent indicator for the newest own message, and marks the conversation read when it opens. `useConversationChat` owns the Socket.IO connection and event handling; if a socket send fails or the socket is offline, it retries over REST with the same client message id, so the server keeps sends idempotent. Explicit connecting, offline, and reconnect states are shown, and every message list has loading, empty, and error retry states. The profile screen links to messages, an active community member can open the community chat from the community detail screen, and both routes are registered behind authentication. Notifications, attachment uploads, group chat creation, and message moderation are not implemented yet.

Phase 7 adds daily challenges. The screen shows points, current and longest streak, earned badges, and today's challenge cards with completed state, per-card busy state, and loading, empty, error, and retry states. A challenge is completed with the card's mark-complete action; the server enforces one reward. Completed challenges hide their actions and all actions disable while a completion is in flight. The protected `/challenges` route is registered behind authentication and linked from the profile's Progress section. The challenge screens typecheck but have not been run on a device.

Phase 8 adds the notification center. A paginated inbox renders friend requests, article comments and replies, article upvotes and downvotes, community invitations, new community posts, community post comments and replies, community post upvotes and downvotes, join requests, join-request approvals, moderation decisions, messages, challenge updates, and badges with unread styling, relative timestamps, pull-to-refresh, infinite pagination, per-row mark-as-read, and mark-all. The feed header shows notification and message icons with unread badges, the profile shows an unread badge, and tapping a row opens the related article, conversation, community, friend screen, or challenges screen. The notification center relies on the in-app inbox and no longer prompts for push permission, so daily challenge alerts appear there automatically. `usePushRegistration` only registers a device token when the OS permission was already granted, and removes it on sign-out, while `useNotificationDeepLinks` handles taps including the response that launched the app. The protected `/notifications` route and the `expo-notifications` plugin are registered. These screens typecheck but have not been run on a device. Android yields an FCM device token, while iOS yields an APNs token; live FCM delivery is therefore Android-ready once native Firebase credentials are added, and iOS needs an APNs bridge or the Expo Push Service. Expo Go cannot issue remote push tokens (Android remote push was removed in SDK 53), so the app detects Expo Go and reports push as unsupported while keeping the inbox usable; test push with a development build.

Phase 10 adds content reporting. `features/reports` contains the report DTOs, API service, a TanStack Query mutation hook, and a presentational `ReportAction` sheet with reason selection, optional details, busy and error states, and a submitted confirmation. Article and community post screens expose the action. The report is sent to `POST /reports` with the target type and id; the server validates the target, rejects duplicates and self-reports, and rate limits submissions. Message, comment, and user reporting are supported by the API but have no dedicated mobile entry point yet.

Phase 11 is the release-hardening pass. Every screen was audited for loading, empty, error, and retry states (the shared `StateViews` components cover full-screen cases; form and detail screens render inline errors), and every retry action now uses one shared `RetryButton` (a centered primary button) instead of per-screen Pressable styles, so error states look identical across the app. The admin dashboard also shows an explicit loading state for its queue counts. The only `EXPO_PUBLIC_*` variable in the app is `EXPO_PUBLIC_API_URL`; no key, token, or secret is embedded in the bundle, and `frontend/.env` is gitignored. An EAS `preview` profile produces an internal Android APK (`npx eas build --platform android --profile preview`); the build needs an Expo account and signing credentials, and the on-device smoke test is part of the release checklist in [`docs/operations.md`](../docs/operations.md).

The story submission form can fetch a link's title, description, and preview image through the backend preview endpoint, shows the image before sending, lets the author edit the description or remove the image, and lets the author pick a feed category. The home feed refetches whenever the tab regains focus, and approving a story invalidates the article and submission caches, so an approved story appears without a manual pull-to-refresh. The submission stores that data, and an approved story displays the image in the feed and article screen instead of the leaf placeholder (which remains only when no preview image exists). Phase 10 also adds an admin console for platform staff. `features/admin` holds the admin DTOs, API service, TanStack Query hooks, access helpers, and screens. An Admin tab is shown only to members with the moderator role or higher (and hidden otherwise), with a dashboard of queue counts that links to reported-content review, submitted-story approval or rejection, member role management, and the audit log. Report and submission review cards expose the target, reason, reporter, status, and resolve/dismiss actions. Submitted-story cards show the author's title, description, and preview image; approving publishes them as-is and rejecting keeps an optional reason. Platform staff receive a "New story submission" notification (routed to the submission queue) whenever a member submits a story, while the submitter is notified of the approval or rejection decision. Role management searches members and edits platform roles, with admin-tier changes limited to super admins. Every admin route renders an "Admins only" state when the viewer lacks the required role, and the backend enforces the same rules. These screens typecheck but have not been run on a device.
