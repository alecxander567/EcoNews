# Optional Agent Skills

> This file is optional guidance for coding agents. It is not a required runtime dependency and must not be loaded repeatedly or treated as a task checklist.

## Purpose

Skills are reusable, task-specific playbooks that an agent may consult when a task needs deeper procedural guidance. This file does not install tools, change model behavior, or replace `AGENTS.md`.

**Default behavior:** ignore this file unless a task clearly matches one of the skill topics below or a human explicitly asks the agent to use it.

## Skill index

| Skill                 | Use when                                                                   |
| --------------------- | -------------------------------------------------------------------------- |
| `database-migrations` | Adding or changing Prisma models, constraints, indexes, or migrations      |
| `api-module`          | Creating or changing an Express feature module                             |
| `mobile-feature`      | Creating or changing a React Native feature                                |
| `realtime-messaging`  | Implementing Socket.IO messaging or presence                               |
| `news-ingestion`      | Integrating RSS feeds or external news APIs                                |
| `challenge-rewards`   | Implementing daily challenge generation, points, streaks, or badges        |
| `security-review`     | Reviewing authentication, authorization, uploads, or external URL handling |

## Skill format

If a skill playbook is later added, store it as a focused document under:

```text
docs/skills/
  database-migrations.md
  api-module.md
  mobile-feature.md
  realtime-messaging.md
  news-ingestion.md
  challenge-rewards.md
  security-review.md
```

Each playbook should contain only:

1. When to use it.
2. Preconditions and files to inspect.
3. A short, ordered workflow.
4. Relevant validation commands.
5. Common failure modes and security considerations.

## Optional skill authoring rules

- Keep each playbook short and specific.
- Do not duplicate all of `AGENTS.md`; link back to it for universal rules.
- Do not load every skill for every task.
- Do not require agents to read this file for unrelated work.
- Do not introduce tools, dependencies, or commands that are not present in the repository.
- Keep examples aligned with the actual implementation and update them when tooling changes.
- If no relevant playbook exists, follow `AGENTS.md` and the project documentation normally.

## Relationship to other documents

- `AGENTS.md` contains mandatory repository-wide engineering rules.
- `architecture.md` contains the product and technical architecture baseline.
- `README.md` contains human-facing project overview and setup instructions.
- `skills.md` is an optional index for future focused playbooks.

This file should have negligible effect on unrelated agent tasks because agents are explicitly instructed not to load it unless relevant.
