# Optional Agent Skills

> This file is optional guidance for coding agents. It is not a required runtime dependency and must not be loaded repeatedly or treated as a task checklist.

## Purpose

If a task matches the "challenge-rewards" skill, consult this playbook before implementing daily challenge generation, points, streaks, or badges.

## Skill format

Each playbook should contain only:

1. When to use it.
2. Preconditions and files to inspect.
3. A short, ordered workflow.
4. Relevant validation commands.
5. Common failure modes and security considerations.

## challenge-rewards

**When to use:** Implementing daily environmental challenges, awarding points/badges on completion, tracking streaks, and rendering gamification UI.

**Preconditions and files to inspect:**

- `backend/src/modules/challenges/` — service, repository, types, validation, routes, controller, hooks.
- `backend/prisma/migrations/20261204100000_phase_7_challenges_and_gamification/migration.sql`.
- `backend/tests/friends.test.ts` for test patterns; `backend/tests/helpers/database.ts`, `helpers/http.ts`.
- `architecture.md` sections 8–9 (Challenge generation, completion & points, idempotency).

**Workflow:**

1. Generate the shared daily selection once per platform date using unique constraints (`daily_challenges_template_id_challenge_date_key`, `daily_challenges_challenge_date_display_order_key`) to make retries safe.
2. On each day, pick a stable date-seeded subset of active templates, or reuse the existing rows for that date. `GET /challenges` lazily generates today's selection on first read.
3. Persist the daily challenge rows in one transaction (`createDailyChallenge`), absorbing concurrent `P2002`/`P2034` conflicts.
4. When a user completes a challenge:
   - Insert or reactivate a `user_challenge_completion` row (status COMPLETED) in a transaction.
   - Record a `point_transaction` with type `CHALLENGE_COMPLETED`, reference the completion id, and set `idempotencyKey = challenge:${userId}:${dailyChallengeId}`.
   - Update `userPoints` total by adding `points_reward` (default 10). `current_level` stays at 1 until a level formula is defined.
   - Increment the user's `current_streak` and `longest_streak`.
   - Store a proof URL in `challenge_proofs` linked to the completion. There is no media upload provider yet.
5. Ensure **one reward per completion**: check for an existing completion before writing, and return it with `alreadyCompleted: true` and `pointsAwarded: 0` instead of awarding again.
6. Make operations safe to retry: use deterministic idempotency keys; catch `Prisma.PrismaClientKnownRequestError` with code 'P2002' or 'P2034', re-read the stored completion, and return the idempotent success.
7. Exit criteria: test repeated generation, duplicate completion, revoked completion, repeated reward requests are tested; point totals cannot go negative and derived from point transactions.

**Mobile:**

- Add daily challenge list, proof upload screen, completion state, points/streak/badge views.
- Show already-completed state and prevent duplicate submissions in UI, relying on server enforcement.

**Validation / Security:**

- Validate all external input on server (e.g., date format, UUID formats).
- Never trust client-supplied IDs; derive authenticated user from session.
- Rate-limit writes (point transactions, challenge completions) similar to friend writes.

**Run commands:**

```
cd backend && npm run db:migrate && npm run dev
cd backend && npm test
```
