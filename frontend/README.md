# EcoNews — Expo frontend

Initial setup for the React Native app. Frontend only: data comes from the `backend/` REST API.

## Structure

```
app/                         # Expo Router routes (thin composition only)
  sign-in.tsx                # Unauthenticated sign-in route
  sign-up.tsx                # Unauthenticated sign-up route
  (tabs)/                    # Protected feed, bookmarks, and profile tabs
  article/[id].tsx           # Protected article detail route
  search.tsx                 # Protected search route, opened from the feed header
  submit-article.tsx         # Protected article submission route
  friends.tsx                # Protected friend list route
  friend-requests.tsx        # Protected received friend-request route
  communities/index.tsx      # Protected community discovery route
  communities/[communityId]/ # Protected detail, members, composer, and queue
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
  hooks/                     # Shared hooks
  lib/api/                   # Centralized HTTP client + auth header/refresh bridge
  lib/query/                 # QueryClient factory
  stores/                    # Small client-only state (Zustand)
  theme/                     # Visual tokens
```

UI files render props and hook results; they never call `fetch`, storage APIs, or implement business rules. The root layout uses `Stack.Protected` to keep authenticated tabs and unauthenticated auth routes separate.

The access token is kept in memory only. The refresh token is stored with Expo SecureStore and rotated on app launch and after an unauthorized response. The API client owns header injection and one refresh-and-retry attempt; it does not import auth feature code.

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

Phases 1-4 are implemented on the client: authentication with secure refresh-token storage and protected routes; persisted feed, search, categories, and article detail; authenticated voting, comments, and server-backed bookmarks with optimistic bookmark updates; an article submission form with recent-submission statuses; and the social layer.

Phase 4 adds profile editing that prefills the current values, validates with `editProfileSchema`, invalidates `["auth", "me"]` after saving, and returns to the profile. The friends feature includes the API service, types, and TanStack Query hooks, a friend list with confirmed removal and loading/empty/error states, received/sent friend-request screens with counterpart names, per-row busy states, and accept/decline/cancel actions, and a find-people screen that searches members by username or display name and sends requests from each row. The profile screen links to friends, friend requests, and profile editing, the friends screen links to discovery, and all five routes are registered in the protected root stack.

Signing out and signing in both drop every cached query, so switching accounts cannot render the previous account's friends, requests, search results, or bookmark state. The screens typecheck but have not been exercised on a device or emulator. Friend-request acceptance is transactional and friend writes are rate limited on the backend.

Phase 5 is semi completed and must be completed before Phase 6. It adds the communities feature: API types, service, and TanStack Query hooks; a discovery screen with debounced search and an inline create form; a detail screen with join or a pending-approval state, published posts, up/down votes, tappable source links, and delete actions for the author or a moderator; a member list with roles and banned status; a post composer that mirrors the article sharing form with an optional source-link field and reports the pending state when the community requires approval; a moderator queue with approve and confirmed reject actions; an owner join-request queue with approve and reject actions; received invitations on the discovery screen with accept/decline actions; and an invite-friends screen for owners and admins. The profile screen links to communities, and all seven routes are registered behind authentication. Community writes are rate limited on the backend, and pending or rejected posts are hidden from members who are not their author. Messaging, challenges, and push notifications are not implemented yet.
