# Architecture & Technical Decisions Log

Only decisions explicitly confirmed by the project owner are recorded here.

## DEC-001: Unified pnpm Monorepo & Single Root Git Repository
- **Date:** 2026-12-04
- **Context:** Initial repository had npm/backend dependencies at root and pnpm/nested `.git` inside `apps/web`, with `apps/api` empty.
- **Decision:** Standardize on `pnpm` (`pnpm-workspace.yaml` at root covering `apps/*` and `packages/*`), move backend into `apps/api`, and manage the entire project under a single root `.git` repository.

## DEC-002: Backend TypeScript & CommonJS Configuration
- **Date:** 2026-12-04
- **Context:** Choosing between migrating `apps/api` to TS 5.x + ESM or keeping the initial root setup.
- **Decision:** Keep `typescript: ^7.0.2` and `"type": "commonjs"` in `apps/api/package.json`. Use `"module": "nodenext"` and `"moduleResolution": "nodenext"` in `apps/api/tsconfig.json` because TypeScript 7 removed `moduleResolution: node` (`node10`).

## DEC-003: Tailwind CSS v4 via `@tailwindcss/vite` in Nuxt 4
- **Date:** 2026-12-04
- **Context:** Frontend styling requirement for `apps/web`.
- **Decision:** Install `tailwindcss` and `@tailwindcss/vite` (`^4.3.5`) in `apps/web`, registered in `apps/web/nuxt.config.ts` with `apps/web/app/assets/css/main.css`.

## DEC-004: Modular Monolith with Future Python AI Service Extensibility
- **Date:** 2026-12-04
- **Context:** Initial system needs both Portfolio/CMS and LLM-based Career Assistant without premature microservices complexity.
- **Decision:** Start with a Modular Monolith in `apps/api`, maintaining clean module boundaries to allow future expansion into a Python AI Service, Machine Learning, and Custom Models.

## DEC-005: Multi-Model AI Workspace & English-Only Project Artifacts
- **Date:** 2026-12-04
- **Context:** Multiple AI models/tools will be used to implement the project.
- **Decision:** Use `AGENTS.md` as the single source of truth for rules, `docs/` for static product/architecture specs and decisions, `_ai/` at root for dynamic session handoffs and task tracking, and a thin `CLAUDE.md` pointer. All project code, documentation, and AI files are written in English.

## DEC-006: Staged Production Release Strategy (v1 Modular Monolith + LLM First, v2 Python AI Expansion Later)
- **Date:** 2026-12-04
- **Context:** Deciding whether to integrate a Python FastAPI AI service and advanced AI/ML features before or after the first production launch.
- **Decision:** Follow a 9-stage Journey (`_ai/journey.md`) that ships TARA v1 (`apps/web`, `apps/api` Modular Monolith, PostgreSQL + Prisma, LLM APIs, Security Hardening, Production Docker/Nginx/CI-CD, Observability) to production first (Stages 0–7), then expands into a Python AI Service, RAG, and ML/DL/MLOps in Stage 8 (v2). Break down micro-tasks in `_ai/tasks/stage-<N>.md` one stage at a time.
