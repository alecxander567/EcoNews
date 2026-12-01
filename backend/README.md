# EcoNews — Express backend

Initial setup for the REST API. Node.js + Express + TypeScript, connected to a local MySQL database for development. Article data is still in-memory until the schema is implemented phase by phase.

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
    middleware/              # Validation, 404, centralized error handling
    types/                   # Shared API response contracts
    utils/                   # Async handler and response helpers
  modules/
    articles/                # routes -> controller -> service -> repository
    health/                  # Health check, including database status
prisma/
  schema.prisma              # MySQL datasource; models will be added by phase
```

`validation` lives inside each module (`articles.validation.ts`); repositories own data access, services own use cases and controllers only translate HTTP.

## Setup

```bash
cd backend
npm install
cp .env.example .env
# Edit .env and set DATABASE_URL for your local MySQL server
npm run dev
```

`npm install` runs `prisma generate` via `postinstall`.

| Variable | Default | Description |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development`, `test` or `production`. |
| `PORT` | `3000` | HTTP port. |
| `API_PREFIX` | `/api/v1` | Versioned API base path. |
| `CORS_ORIGIN` | `*` | Comma-separated allowed origins; `*` for development only. |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warn`, `error`. |
| `DATABASE_URL` | required | Local MySQL connection string, e.g. `mysql://user:password@localhost:3306/econews`. |

`.env` is gitignored; never commit the real password. The architecture baseline remains Neon PostgreSQL + Prisma for hosted environments; local development currently uses MySQL.

## Endpoints

| Method | Path | Description |
| --- | --- | --- |
| GET | `/health` | Health check with database status. |
| GET | `/api/v1/health` | Versioned health check with database status. |
| GET | `/api/v1/articles` | Paginated list; `category`, `search`, `page`, `limit`. |
| GET | `/api/v1/articles/categories` | Category list. |
| GET | `/api/v1/articles/:id` | Single article. |
| POST | `/api/v1/articles` | Create article (validated body). |

Responses: `{ "success": true, "data": ... }` and `{ "success": false, "error": { "code", "message", "details" } }`.

## Scripts

- `npm run dev` — tsx watch mode
- `npm run build` — compile to `dist/`
- `npm start` — run compiled output
- `npm run typecheck` — TypeScript check
- `npm run prisma:generate` — regenerate Prisma Client
- `npm run db:migrate` — create/apply a development migration
- `npm run db:studio` — open Prisma Studio

## Status

The database connection is configured and verified by the health endpoint (`database: "up"`). No Prisma models or migrations have been added yet; article data is an in-memory placeholder that can be replaced at the repository boundary in a later phase.
