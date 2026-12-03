# EcoNews — Expo frontend

Initial setup for the React Native app. Frontend only: data comes from the `backend/` REST API.

## Structure

```
app/                         # Expo Router routes (thin composition only)
  sign-in.tsx                # Unauthenticated sign-in route
  sign-up.tsx                # Unauthenticated sign-up route
  (tabs)/                    # Protected feed, communities, bookmarks, profile tabs
  article/[id].tsx           # Protected article detail route
  search.tsx                 # Protected search route, opened from the feed header
  submit-article.tsx         # Protected article submission route
src/
  components/ui/             # Reusable presentational components
  config/                    # EXPO_PUBLIC_* environment access
  features/auth/             # Auth screens, schemas, hooks, services, types
  features/communities/      # Communities placeholder screen
  features/news/             # News feature slice
    components/              # Feature-specific presentational UI
    hooks/                   # TanStack Query orchestration
    schemas/                 # Submission form validation
    screens/                 # Screen composition
    services/                # API calls
    types/                   # Feature DTOs
    utils/                   # Pure formatting helpers
  features/profile/          # Authenticated profile screen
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

Phases 1-3 are implemented on the client: authentication with secure refresh-token storage and protected routes; persisted feed, search, categories, and article detail; authenticated voting, comments, and server-backed bookmarks with optimistic bookmark updates; and an article submission form with recent-submission statuses. Communities, messaging, challenges, and push notifications are not implemented yet.
