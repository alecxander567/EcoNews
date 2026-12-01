# EcoNews — Expo frontend

Initial setup for the React Native app. Frontend only: data comes from the `backend/` REST API.

## Structure

```
app/                         # Expo Router routes (thin composition only)
  (tabs)/                    # Feed, search, bookmarks, profile tabs
  article/[id].tsx           # Article detail route
src/
  components/ui/             # Reusable presentational components
  config/                    # EXPO_PUBLIC_* environment access
  features/news/             # News feature slice
    components/              # Feature-specific presentational UI
    hooks/                   # TanStack Query orchestration
    screens/                 # Screen composition
    services/                # API calls
    types/                   # Feature DTOs
    utils/                   # Pure formatting helpers
  features/profile/          # Profile screen
  hooks/                     # Shared hooks
  lib/api/                   # Centralized HTTP client
  lib/query/                 # QueryClient factory
  stores/                    # Small client-only state (Zustand)
  theme/                     # Visual tokens
```

UI files render props and hook results; they never call `fetch`, storage APIs, or implement business rules.

## Setup

```bash
cd frontend
npm install
cp .env.example .env
npm start
```

| Variable | Description |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | API base URL, including `/api/v1`. |

On a physical device, use your machine's LAN IP instead of `localhost`:

```env
EXPO_PUBLIC_API_URL=http://192.168.1.20:3000/api/v1
```

Never put secrets in `EXPO_PUBLIC_*` variables. `.env` is gitignored; only `.env.example` is tracked.

## Scripts

- `npm start` — Expo dev server
- `npm run android` / `npm run ios` / `npm run web` — platform launchers
- `npm run typecheck` — TypeScript check

## Status

Placeholder article data is served by the backend so the app works before the database is added. Auth, communities, messaging, challenges and push notifications are not implemented yet.
