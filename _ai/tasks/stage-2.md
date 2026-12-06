# Stage 2 — Local Infrastructure & Core Boilerplate (`Done`)

**Goal:** Set up a reproducible local development environment close to production parity (`Web → API → PostgreSQL`), complete the Prisma schema + initial migration + seed baseline, and establish core `apps/api` and `apps/web` boilerplate.

- [x] **2.1 Dockerized PostgreSQL Setup**
  - [x] Create root `docker-compose.yml` for PostgreSQL (`postgres:16-alpine` or `17-alpine`) with named volume, `healthcheck`, and isolated dev credentials
  - [x] Add/update `.env.example` files (root / `apps/api` / `apps/web`) and verify `.gitignore` excludes real `.env` files and generated artifacts
  - [x] Boot PostgreSQL container and verify `healthy` status + record learning note in `_learning/stage-2/`
- [x] **2.2 Prisma ORM Setup, Schema & Initial Migration (`DEC-031`)**
  - [x] Install `prisma@7`, `@prisma/client@7`, `@prisma/adapter-pg`, and `pg` (plus `@types/pg`) in `apps/api`
  - [x] Configure `prisma.config.ts` and `prisma/schema.prisma` (`provider = "prisma-client"`, `output = "../src/generated/prisma"`, `moduleFormat = "cjs"`) implementing all 15 entities and 11 enums from `docs/data-model.md`
  - [x] Generate Prisma Client, run initial migration against Docker PostgreSQL, and create `apps/api/src/shared/db/prisma.ts` singleton with graceful disconnect support
- [x] **2.3 Idempotent Database Seed (`DEC-033`)**
  - [x] Implement `apps/api/prisma/seed.ts` using `node:crypto` `scrypt` (`DEC-020`) to seed the V1 `OWNER` user, baseline `Profile`, and minimal `PUBLISHED` + `DRAFT` portfolio records (`Skill`, `WorkExperience`, `Project`, `Education`, `Certification`)
  - [x] Wire `prisma db seed` script and verify re-running seed is idempotent without duplicating records
- [x] **2.4 Core API Foundation (`apps/api`)**
  - [x] Install `zod`, `pino`, `pino-http`, and `pino-pretty` (`DEC-017`, `DEC-032`)
  - [x] Implement `shared/config/env.ts` (fail-fast Zod validation), structured logger with secret/PII `redact`, `shared/errors/app-error.ts` + Express 5 global error handler, `shared/middleware/validate-request.ts`, and `shared/types/` (`ApiResponse`, `RequestContext`)
  - [x] Refactor `src/index.ts` (bootstrap + graceful shutdown) and `src/app.ts` (`helmet`, strict `WEB_ORIGIN` CORS, `pino-http`, `/health` checking PostgreSQL connectivity via Prisma, `/api/v1` router mount, and module folder stubs per `docs/architecture.md`)
  - [x] Add Zod-first OpenAPI `3.0.3` registry (`shared/openapi/registry.ts`) and dev-only Swagger UI (`/api-docs`, `/api-docs.json`) (`DEC-034`)
- [x] **2.5 Frontend API Client Setup (`apps/web`)**
  - [x] Configure `runtimeConfig` (`apiBase` / `public.apiBase`) in `apps/web/nuxt.config.ts`
  - [x] Create typed API client / composable supporting `{ data }` / `{ error }` envelopes and SSR cookie forwarding readiness (`DEC-020`), plus a minimal verification check against `/health`
- [x] **2.6 Stage 2 Verification & Handoff**
  - [x] Verify end-to-end local stack (`Docker PostgreSQL` → `apps/api` → `apps/web`) and confirm `pnpm typecheck` & `pnpm build` pass cleanly
  - [x] Record Stage 2 learning notes in `_learning/stage-2/`
  - [x] Update `_ai/tasks/stage-2.md`, `_ai/journey.md` (Stage 2 `Done`, Stage 3 `Next`), and `_ai/handoff.md`
