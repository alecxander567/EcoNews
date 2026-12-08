# REST response contracts

The API is versioned under `/api/v1` (configurable through `API_PREFIX`). This
document defines the stable response contract. The complete endpoint table lives
in [`backend/README.md`](../../backend/README.md#endpoints).

## Envelope

Every JSON response uses one of two envelopes:

```jsonc
// Success
{ "success": true, "data": { /* endpoint DTO */ } }

// Failure
{
  "success": false,
  "error": {
    "code": "ARTICLE_NOT_FOUND",
    "message": "Article not found.",
    "details": null,          // optional; validation metadata or readiness info
    "requestId": "…"          // correlation id, also in x-request-id
  }
}
```

`data` is always the endpoint's explicit DTO. Prisma models, password hashes,
refresh-token hashes, and internal moderation metadata are never serialized.

## Headers

| Header                                                        | Direction | Meaning                                                                       |
| ------------------------------------------------------------- | --------- | ----------------------------------------------------------------------------- |
| `Authorization: Bearer <accessToken>`                         | request   | Required by protected endpoints; optional on feed reads.                      |
| `x-request-id`                                                | both      | Correlation id. Safe client values are echoed; otherwise a UUID is generated. |
| `RateLimit-Limit` / `RateLimit-Remaining` / `RateLimit-Reset` | response  | Current fixed-window budget.                                                  |
| `Retry-After`                                                 | response  | Seconds to wait, present on `429`.                                            |

## Authentication

- Access tokens are short-lived HS256 JWTs; the server re-resolves the user and
  platform roles on every request.
- Refresh tokens are opaque and rotated on every `POST /auth/refresh`; reuse of
  a rotated token fails.
- Protected endpoints return `401 UNAUTHENTICATED` without a token and
  `401 INVALID_ACCESS_TOKEN` for a malformed/expired one.
- `403 FORBIDDEN` means authenticated but not authorized; `403 ACCOUNT_INACTIVE`
  means the account is not active.
- Endpoints that accept `optionalAuthenticate` stay public but validate any
  supplied token (a bad token is rejected rather than ignored).

## Status codes

| Status | Use                                                          |
| ------ | ------------------------------------------------------------ |
| 200    | Successful read or update.                                   |
| 201    | Resource created (signup, comment, report, post, …).         |
| 204    | Successful delete with no body.                              |
| 400    | Invalid input or a business rule that cannot be satisfied.   |
| 401    | Missing, invalid, or expired credentials.                    |
| 403    | Authenticated but not allowed (role, ownership, membership). |
| 404    | Resource not found or not visible to the caller.             |
| 409    | Conflict: duplicate, already reviewed, already exists.       |
| 429    | Rate limited.                                                |
| 500    | Unexpected server error (`INTERNAL_ERROR`).                  |
| 502    | Upstream provider failed (for example URL preview).          |
| 503    | Readiness probe failed while a dependency is down.           |

## Error code catalog

`code` is the stable machine-readable identifier; `message` is human-readable
and may change. `details` is present only when useful.

- **Generic:** `VALIDATION_ERROR`, `ROUTE_NOT_FOUND`, `RATE_LIMITED`,
  `INTERNAL_ERROR`, `SERVICE_UNAVAILABLE`.
- **Auth:** `UNAUTHENTICATED`, `INVALID_ACCESS_TOKEN`, `INVALID_REFRESH_TOKEN`,
  `INVALID_CREDENTIALS`, `ACCOUNT_INACTIVE`, `EMAIL_IN_USE`, `USERNAME_TAKEN`,
  `FORBIDDEN`.
- **Users:** `PROFILE_NOT_FOUND`, `USER_NOT_FOUND`.
- **Articles:** `ARTICLE_NOT_FOUND`, `ARTICLE_ALREADY_EXISTS`,
  `SUBMISSION_ALREADY_EXISTS`, `SUBMISSION_ALREADY_REVIEWED`,
  `INVALID_ARTICLE_URL`, `UNSAFE_ARTICLE_URL`, `INVALID_CATEGORY`,
  `INVALID_PARENT_COMMENT`, `COMMENT_NOT_FOUND`, `COMMENT_FORBIDDEN`,
  `URL_PREVIEW_FAILED`, `INGESTION_API_DISABLED`, `INGESTION_TOKEN_INVALID`.
- **Communities:** `INVALID_SOURCE_URL`, `UNSAFE_SOURCE_URL`.
- **Notifications:** `NOTIFICATION_NOT_FOUND`.
- **Moderation:** `CANNOT_REPORT_SELF`, `REPORT_TARGET_NOT_FOUND`,
  `REPORT_ALREADY_PENDING`, `REPORT_NOT_FOUND`, `REPORT_ALREADY_REVIEWED`,
  `CANNOT_CHANGE_OWN_ROLES`, `ROLE_ESCALATION_FORBIDDEN`.

Validation failures put `z.flattenError` output in `details`:

```json
{ "fieldErrors": { "email": ["Invalid email"] }, "formErrors": [] }
```

## Pagination

List endpoints accept `page` (1-based) and `limit` query parameters and return:

```jsonc
{
  "items": [],
  "page": 1,
  "limit": 20,
  "total": 0,
  "totalPages": 0,
}
```

Some list DTOs omit `totalPages`; always use `items` plus the echoed paging
fields. Invalid page/limit values return `VALIDATION_ERROR`.

## Idempotency

- Message sends require a `clientMessageId`; retries with the same id return the
  stored message instead of creating a duplicate.
- Votes, bookmarks, challenge completion, and challenge generation are retry
  safe: a repeated request returns the existing state without a second reward.
- Report review and submission review return `409` when already decided.

## Resource groups

| Group         | Prefix           | Auth                                                                |
| ------------- | ---------------- | ------------------------------------------------------------------- |
| Health        | `/health`        | Public                                                              |
| Auth          | `/auth`          | Public (rate limited)                                               |
| Users         | `/users`         | Mostly authenticated; public profile read                           |
| Friends       | `/friends`       | Authenticated                                                       |
| Articles      | `/articles`      | Public reads; auth for writes and bookmarks                         |
| Communities   | `/communities`   | Authenticated                                                       |
| Conversations | `/conversations` | Authenticated (member of the conversation)                          |
| Challenges    | `/challenges`    | Authenticated                                                       |
| Notifications | `/notifications` | Authenticated (owner)                                               |
| Reports       | `/reports`       | Authenticated                                                       |
| Admin         | `/admin`         | Platform role: `MODERATOR`/`ADMIN`/`SUPER_ADMIN` as noted per route |

Operational ingestion endpoints (`/articles/ingestion/*`) use the
`x-ingestion-token` shared secret instead of a user session.

## Health and metrics

- `GET /health/live` → `{ success: true, data: { status: "ok", service, uptimeSeconds, timestamp } }`
- `GET /health/ready` → `200` with `{ status: "ready", checks: { database: "up" } }`
  or `503` with `error.code = "SERVICE_UNAVAILABLE"` and readiness in `details`.
- `GET /health/metrics` → request/status/method counters, latency, uptime, and
  error-code counts. No personal data.
