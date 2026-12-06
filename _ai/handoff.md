# Session Handoff

- **Last Updated:** 2026-12-06
- **Current Journey Position:** Stage 2 (`Done`) → Next: **Stage 3 — Core Product MVP: Personal Portfolio & Admin CMS** (not started yet; expand `_ai/tasks/stage-3.md` when starting Stage 3)
- **Key Context Files:** Read `AGENTS.md`, `_ai/vision.md`, `_ai/learning-profile.md`, `_ai/journey.md`, `_ai/tasks/stage-2.md`, `docs/product-spec.md`, `docs/architecture.md`, `docs/data-model.md`, `docs/api-spec.md`, `docs/decisions.md`, and `docs/test-strategy.md`.

## 1. Completed in This Session (Stage 2)

1. **Confirmed Stage 2 Technical Decisions (`DEC-031`–`DEC-034` in `docs/decisions.md`):**
   - `DEC-031`: Prisma `7.10.1` with `provider = "prisma-client"`, `output = "../src/generated/prisma"`, `moduleFormat = "cjs"`, `prisma.config.ts`, and `@prisma/adapter-pg` + `pg`.
   - `DEC-032`: Structured logging via `pino` + `pino-http` (`pino-pretty` dev-only) with secret/PII redaction.
   - `DEC-033`: Idempotent Stage 2 seed baseline (`OWNER` account + minimal representative `PUBLISHED`/`DRAFT` portfolio records; no mock R2/contact/AI records).
   - `DEC-034`: Zod-first OpenAPI `3.0.3` (`@asteasolutions/zod-to-openapi`) + dev-only Swagger UI (`/api-docs`, `/api-docs.json`, disabled in `production`).
2. **Dockerized PostgreSQL (`2.1`):**
   - Created `docker-compose.yml` (`postgres:16-alpine`, container `tara-postgres`, named volume `tara_pgdata`, `pg_isready` healthcheck, loopback port `127.0.0.1:5434->5432` to avoid host ports `5432`/`5433`).
   - Added `.env.example` files at root, `apps/api/`, and `apps/web/` (with local `.env` files gitignored).
3. **Prisma Schema, Initial Migration & Seed (`2.2`–`2.3`):**
   - Configured `pnpm-workspace.yaml` (`allowBuilds` for `@prisma/engines` and `prisma`), `apps/api/prisma.config.ts`, and `apps/api/prisma/schema.prisma` implementing all 15 entities and 11 enums from `docs/data-model.md`.
   - Applied initial migration (`20261206093257_init`) to `tara_dev` and created `apps/api/src/shared/db/prisma.ts` singleton (`pg.Pool` + `PrismaPg` + `disconnectPrisma()`).
   - Implemented `apps/api/src/modules/auth/password.ts` (`crypto.scrypt` + `timingSafeEqual` per `DEC-020`) and idempotent `apps/api/prisma/seed.ts`.
   - Added `apps/api/src/generated/` to `.gitignore`.
4. **Core API Foundation (`2.4`) & Frontend API Client (`2.5`):**
   - `apps/api`: Installed `zod`, `pino`, `pino-http`, `pino-pretty` (removed `morgan`), `@asteasolutions/zod-to-openapi`, `swagger-ui-express`; built `shared/config/env.ts` (fail-fast Zod validation), `shared/logging/logger.ts` (`redact` + `X-Request-Id`), `shared/errors/` (`AppError`, `notFoundHandler`, `errorHandler`), `shared/middleware/validate-request.ts` (`req.validated` safe for Express 5 read-only `req.query`), `shared/types/` (`ApiSuccessResponse`, `ApiErrorResponse`, `sendSuccess`, `express.d.ts`), `shared/openapi/registry.ts` (Zod-first OpenAPI `3.0.3` registry + `cookieAuth` + `/health`), `routes/v1.ts`, module boundary stubs (`auth`, `portfolio`, `media`, `contact`, `career-ai`), `app.ts` (`helmet`, strict `WEB_ORIGIN` CORS + `credentials: true`, dev-only `/api-docs` & `/api-docs.json`, deep `GET /health` via `SELECT 1`), and `index.ts` (graceful `SIGINT`/`SIGTERM` shutdown).
   - `apps/web`: Configured `runtimeConfig` (`apiBase` / `public.apiBase`) in `nuxt.config.ts`, created `app/types/api.ts` and `app/composables/useApi.ts` (SSR vs. client `baseURL`, `credentials: 'include'`, SSR `cookie` forwarding via `useRequestHeaders(['cookie'])`, `ApiClientError`), and updated `app/app.vue` with a Stage 2 `/health` verification view using `useAsyncData`.
5. **Learning Notes (`_learning/`):**
   - Created 10 focused Vietnamese study notes in `_learning/stage-2/` (`01` through `10`, covering Docker/Postgres, Prisma 7, scrypt/seed, Zod env, pino logging, Express 5 pipeline/errors, validation/envelope/shutdown, Nuxt 4 API client, Vue 3 for React devs, and Nuxt 4 state/optimization/design systems) plus `_learning/tech-architecture-map.md`.

## 2. Verification Status

- `docker compose ps`: `tara-postgres` running and `healthy` (`127.0.0.1:5434->5432/tcp`).
- `pnpm --filter api exec prisma migrate status`: `1 migration found`, database schema up to date (15 tables + `_prisma_migrations` verified).
- `pnpm --filter api db:seed`: ran twice consecutively (idempotent: `1 User`, `1 Profile`, `4 Skill`, `2 WorkExperience`, `2 Project`, `1 Education`, `1 Certification`); `verifyPassword` confirmed against stored `scrypt` hash.
- `pnpm typecheck` (`tsc --noEmit` in `apps/api`) and `pnpm build` (`apps/api` + `apps/web`): passed cleanly with exit code `0`.
- Live runtime smoke checks:
  - Express API (`apps/api/dist/index.js`): `GET /health` → `200` (`database: 'connected'`, `X-Request-Id`), unknown route → `404 ROUTE_NOT_FOUND`, invalid JSON → `400 INVALID_JSON`, `GET /api-docs/` & `GET /api-docs.json` → `200` (`openapi: 3.0.3`) in `development` and `404` in `production`, `SIGTERM` graceful shutdown exited `0`.
  - End-to-end SSR (`apps/web/.output/server/index.mjs` → `apps/api` → PostgreSQL): `GET /` returned `200` with rendered `tara-api` and `connected`.

## 3. Open Decisions & Next Immediate Step

- **All Stage 2 tasks (`2.1`–`2.6`) are complete.**
- **Next Immediate Step — Start Stage 3 (`Core Product MVP: Personal Portfolio & Admin CMS`):**
  1. Present & confirm Stage 3 frontend UI/state choices (e.g., Tailwind CSS v4 pure for Public Portfolio vs. Nuxt UI / Reka UI / `shadcn-vue` for Admin CMS, and Pinia vs. Nuxt `useState` if needed) before installing new UI packages.
  2. Mark Stage 3 `In Progress` in `_ai/journey.md` and create `_ai/tasks/stage-3.md`.
  3. Implement `auth` module (login/logout/me, `Session` table, `HttpOnly` cookie, `requireAuth`, CSRF `Origin` check, rate limiters), `portfolio` Public & Admin CRUD + `PortfolioRevision` timeline (`DEC-030`), `media` (`StorageProvider` + Cloudflare R2 Presigned URLs), `contact` Public submit + Admin Inbox, and Nuxt 4 Public Portfolio + Admin CMS UI.

## 4. Technical Notes for Next Model / Session

- Local Docker PostgreSQL binds `127.0.0.1:5434` (avoiding host ports `5432` and `5433`).
- `apps/api/src/generated/` is gitignored; run `pnpm --filter api db:generate` after fresh clone or schema edits before `pnpm typecheck` / `pnpm build`.
- Express 5 makes `req.query` read-only; read Zod-validated payloads from `req.validated.{body,params,query}` (populated by `validateRequest` middleware).
- `apps/api` uses TypeScript `^7.0.2` with `"type": "commonjs"`, `"module": "nodenext"`, and `"moduleResolution": "nodenext"` (`DEC-002`) — keep `.js` extensions on relative imports in `apps/api/src`.
