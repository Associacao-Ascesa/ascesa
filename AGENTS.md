# Ascesa — Project Root

Institutional website for ONG Associação Ascesa (animal rescue, Guarujá-SP).
Academic project (PIAA), full-stack Next.js. See `ers.pdf` for requirements (RF_F2 "Avaliar Inscrição de Voluntário" is the fundamental function).

## Where is the app?

All application code lives in `frontend/` (Next.js 16 App Router, TypeScript strict, PostgreSQL 17 + Prisma 7, Zod 4, TanStack Query v5, shadcn/ui, Better Auth, Resend).

- Agent context: `frontend/AGENTS.md` (stack, structure, entities, conventions)
- Component conventions: `frontend/CONVENTIONS.md`
- Skills: `.opencode/skills/api-layer/SKILL.md`, `.opencode/skills/ui/SKILL.md`
- Execution plans: `.opencode/plans/`

## Layer contract (short version)

- `src/app/api/**/route.ts` — HTTP + auth (`apiHandler`/`protectedApiHandler`) + Zod (`safeParse` + `validationError`), then delegate. No `prisma.*` directly.
- `src/services/*.service.ts` — the only place with `prisma.*`, business rules (`BusinessError`), `$transaction`.
- `src/lib/api/*.ts` — fetch clients, no logic.
- `src/hooks/**/queries.ts` — TanStack Query keys, `queryOptions`, invalidation, toasts.

## Git remotes and branches

- `origin` → `Associacao-Ascesa/ascesa` (ONG repository — **source of truth**)
- `pessoal` → `feelipechs/ascesa` (personal backup; do not use for new work)

Work on `dev` (tracks `origin/dev`). `main` is stable/production and only receives promotions from `dev` (tracks `origin/main`). Do not push directly to `main` without need, and do not push to `pessoal` unless explicitly asked to back it up.

## Commits

Commits MUST be in English, following Conventional Commits (e.g. `feat(registrations): ...`, `docs(agents): ...`, `refactor(users): ...`).
