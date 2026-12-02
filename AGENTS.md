# AGENTS.md — Engineering Rules for AI Coding Agents

> These instructions apply to every AI coding agent working in this repository. They are mandatory unless a human maintainer explicitly overrides them.

## 1. Mission

Implement the product described in `architecture.md` while preserving strict separation of concerns, predictable file ownership, testability, and maintainability.

**Do not optimize for the fewest files or fastest one-shot implementation.** Optimize for understandable, modular code that a human developer can maintain.

## 2. Mandatory separation of concerns

### 2.1 Mobile: UI is UI; logic is logic

- `screens/` and `components/` are presentation-only.
- UI files may render data, accept props, expose callbacks, and manage tiny ephemeral visual state (for example, whether a local tooltip is open).
- UI files MUST NOT call `fetch`, Axios, API clients, storage APIs, database clients, or external providers.
- UI files MUST NOT contain business rules, permission decisions, data transformations beyond trivial display formatting, or multi-step workflows.
- UI files MUST NOT import backend code or Prisma types.
- Data fetching and mutations belong in feature `services/` and are orchestrated by feature `hooks/`.
- Server state belongs in TanStack Query. Do not duplicate server state in Zustand.
- Client-only global state belongs in `stores/`; local ephemeral state belongs in the component.
- Form schemas and validation belong in `schemas/`; reusable form orchestration belongs in hooks.
- Theme and visual tokens belong in `theme/`.
- Expo Router route files under `app/` must remain thin: compose the relevant feature screen and route parameters only.

Preferred feature structure:

```text
src/features/<feature>/
  screens/
  components/
  hooks/
  services/
  schemas/
  types/
  utils/          # feature-specific pure helpers only
```

If a feature does not need one of these folders, do not create an empty folder just to satisfy the template.

### 2.2 Backend: HTTP is not business logic

- `routes/` define endpoints, middleware, and controller mapping only.
- `controllers/` translate HTTP requests into service calls and map results to HTTP responses. No business logic or direct database queries.
- `services/` own use cases, business rules, authorization orchestration, and transaction boundaries.
- `repositories/` own Prisma queries and persistence details.
- `validation/` owns request schemas.
- `types/` owns module-specific DTOs and contracts.
- `infrastructure/` owns concrete integrations (database, email, push, media, news providers, queues).
- `middleware/` owns reusable HTTP cross-cutting behavior such as authentication, rate limiting, and error handling.

Preferred module structure:

```text
src/modules/<module>/
  <module>.routes.ts
  <module>.controller.ts
  <module>.service.ts
  <module>.repository.ts
  <module>.validation.ts
  <module>.types.ts
```

Use interfaces/contracts at integration boundaries, not as ceremony for every class. For example, define `MediaStorage`, `PushNotificationProvider`, `NewsProvider`, or repository contracts when substitution or isolated testing benefits from them.

### 2.3 Interface and implementation boundaries

- Interfaces, types, and DTOs describe contracts only. They do not contain runtime business logic.
- UI interfaces/components are presentation only.
- Business logic belongs in services/use-case modules.
- Persistence logic belongs in repositories.
- Provider interfaces belong near the consuming module or a clearly defined shared contract; concrete provider implementations belong in infrastructure.
- Do not create a generic `interfaces/` folder that becomes a dumping ground. Name contracts by domain and keep them close to the module that owns them.
- Never put business logic inside TypeScript interfaces, type declarations, DTOs, or React visual components.

## 3. No spaghetti-code rules

1. No giant files. Split files by responsibility before they become difficult to navigate.
2. No god components, god services, god controllers, or catch-all utility modules.
3. No business logic in route handlers, React components, event listeners, or Prisma schema files.
4. No direct Prisma calls outside repositories, except narrowly scoped infrastructure/bootstrap code approved by the maintainer.
5. No API calls directly from UI components.
6. No circular imports between feature modules.
7. No hidden side effects in utility functions.
8. No duplicated business rules. Extract a named domain function/service when reused.
9. No broad `any` types. Use explicit types, `unknown` with narrowing, or validated DTOs.
10. No swallowing errors with empty `catch` blocks.
11. No `console.log` debugging left in production paths; use the configured logger.
12. No speculative abstraction layers. Add abstractions when they create a real boundary or reduce meaningful duplication.
13. No unnecessary dependencies or libraries without explaining why they are needed.
14. No changing unrelated files while implementing a task.
15. No rewriting an entire module when a focused change is sufficient.

## 4. Required implementation workflow

For every task:

1. Read `README.md`, `architecture.md`, this file, and relevant existing code.
2. Inspect the existing folder structure and conventions before creating files.
3. Identify the feature/module, affected contracts, data flow, and tests.
4. State a short implementation plan before a substantial change.
5. Implement one coherent feature slice at a time.
6. Add or update validation, authorization, error handling, and tests.
7. Run relevant formatter, linter, type checker, and tests.
8. Run the applicable build or schema validation.
9. Review the diff for unrelated edits, duplication, unsafe types, and separation-of-concerns violations.
10. Report exactly what changed, commands run, results, and any remaining limitations.

Do not claim a check passed unless it was actually run and its result observed. If a command cannot be run, say why.

## 5. Database and Prisma rules

- `architecture.md` is the product/domain baseline; `prisma/schema.prisma` is the implementation source of truth after it is established.
- Never modify the production database manually as a substitute for a migration.
- Every schema change requires a Prisma migration.
- Use explicit relation names when Prisma relations are ambiguous.
- Add indexes for real query patterns and foreign-key access where appropriate.
- Add unique constraints for invariants such as one vote per user per item.
- Use transactions for multi-step operations that must succeed or fail together.
- Keep Prisma model types inside backend boundaries. Map them to explicit API DTOs.
- Do not expose password hashes, refresh-token hashes, private metadata, or internal moderation fields.
- Use `prisma migrate dev` in local development and the appropriate deploy command in deployment; never run destructive reset commands against shared or production data.
- Seed scripts must be idempotent.
- Update `architecture.md` when a material domain/schema decision changes.

## 6. Security and authorization

- Validate all external input on the server, even if the mobile app validates it too.
- Enforce ownership, friendship, community membership, moderator role, and platform role checks on the backend.
- Never trust client-supplied user IDs, role names, points, moderation statuses, or ownership claims.
- Derive the authenticated user from verified server-side authentication context.
- Hash passwords using a secure password-hashing algorithm.
- Hash refresh tokens before storing them; rotate and revoke sessions safely.
- Never commit `.env` files, credentials, API keys, tokens, or private certificates.
- Protect news ingestion and URL preview endpoints against SSRF and unsafe redirects.
- Validate upload types, sizes, and ownership.
- Rate-limit sensitive and abuse-prone endpoints.
- Do not log secrets or private message content.

## 7. API and real-time rules

- REST endpoints are versioned under `/api/v1`.
- Keep request schemas, response DTOs, and Prisma models separate.
- Use consistent error shapes and centralized error handling.
- Paginate feeds, comments, messages, and member lists.
- Socket.IO events must be authenticated and authorized.
- Persist a message before broadcasting it as successfully sent.
- Socket events are delivery mechanisms, not the source of truth.
- Use idempotency for retryable operations such as challenge rewards and daily generation.
- Do not introduce microservices without a documented, approved reason.

## 8. React Native / Expo rules

- Use TypeScript; avoid untyped navigation and API payloads.
- Keep route files thin.
- Use accessible labels and sensible touch targets.
- Handle loading, empty, error, offline, and retry states.
- Use TanStack Query for API state and cache invalidation.
- Do not store passwords or long-lived secrets in plain AsyncStorage.
- Centralize API base URL and request configuration.
- Keep platform-specific behavior explicit.
- Respect the theme system; do not scatter hardcoded colors throughout feature components.
- Never put backend business rules in the mobile app.

## 9. Formatting, linting, and quality gates

- Follow the repository's configured formatter and linter.
- Do not invent formatting rules if the project already has configuration.
- Run formatting after editing, preferably through the project's scripts.
- Add scripts for format check, lint, typecheck, test, and build where appropriate.
- A task is not complete if it introduces type errors or breaks existing tests.
- Do not disable lint/type rules merely to make a build pass without explaining and justifying the exception.

Suggested scripts (adapt to actual tooling):

```bash
npm run format
npm run lint
npm run typecheck
npm test
npm run build
```

### 9.1 Mandatory file saving and formatter activation

- After creating or modifying any source code file, the AI agent MUST explicitly save the file using `Ctrl + S` or the equivalent save operation in its editing environment.
- Saving is mandatory, even when the agent edits files through direct file-writing tools or automated code editors.
- Do not assume that changes are saved automatically.
- Saving files is important because configured editor integrations, such as Prettier format-on-save, may only activate after a save operation.
- After saving, verify that the formatter has been applied and that the file remains properly formatted.
- If format-on-save does not activate, explicitly run the project's configured formatter (e.g., `npx prettier --write <file>` or the appropriate formatting script).
- Never consider a file modification complete until the changes have been saved and formatting has been applied or verified.

**Mandatory rule: Edit → Save (Ctrl + S) → Format verification.**

### 9.2 Recommended agent workflow

1. Implement the change.
2. Save all modified files.
3. Run Prettier on the modified files.
4. Run ESLint when the project has an ESLint configuration.
5. Run TypeScript type checking.
6. Run tests.
7. Review the diff for unrelated edits, unsafe types, and separation-of-concerns violations.

Prettier handles formatting; ESLint handles code-quality rules. They are complementary, and neither replaces the other.

## 10. Testing expectations

- Unit-test pure business rules and services.
- Test repositories/integration boundaries where persistence behavior matters.
- Test authorization failures, not only successful requests.
- Test duplicate requests, duplicate votes, repeated challenge completion, and idempotent reward processing.
- Test community role and membership enforcement.
- Test article ingestion deduplication and malformed provider data.
- Test real-time message authorization and persistence.
- Keep tests deterministic; mock external providers rather than relying on live services.

## 11. Change management

- Preserve existing behavior unless the task explicitly changes it.
- Prefer small, reviewable changes.
- Do not silently change database semantics, API response contracts, or role permissions.
- If a requirement conflicts with `architecture.md`, explain the conflict and ask for clarification when it changes product behavior or data integrity.
- If a change is clearly a safe implementation detail, document the decision and update relevant tests/docs.
- Update `.env.example` when environment variables change; use placeholders only.
- Update README setup instructions when developer workflow changes.

## 12. Completion report format

At the end of each task, report:

- **Implemented:** concise list of changes.
- **Files changed:** paths and purpose.
- **Validation:** commands actually run and their results.
- **Tests:** tests added/updated and outcomes.
- **Known limitations:** anything incomplete or intentionally deferred.

**Final rule:** If a file's responsibility is unclear, stop and decide where the responsibility belongs before adding code. Do not solve architectural uncertainty by putting everything in one file.
