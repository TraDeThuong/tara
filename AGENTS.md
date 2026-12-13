# TARA — AI Working Guidelines

TARA is a **Personal Portfolio & AI Career Platform** operated in V1 for a single personal user while designed with `ownerId` ownership boundaries for future multi-user SaaS expansion.

## 1. Project Scope

1. **Personal Portfolio & Admin CMS**
   - Public portfolio showcasing personal profile, skills, work experience, projects (with optional YouTube/Vimeo video demo), education, certifications, a contact form, and a personal Journal Showcase & Blog (`/journal` & `/journal/[slug]`, `DEC-047`).
   - Admin interface to manage all content (`DRAFT`/`PUBLISHED` workflow, 2-tab `/admin/journal` CMS, contact inbox, Cloudflare R2 media uploads via Presigned URLs) without editing source code.
2. **AI Career Assistant**
   - Single primary LLM provider in V1 behind an `LLMProvider` abstraction to ingest Job Descriptions (paste, PDF upload, URL fetch), run deep evidence-mapped compatibility analysis, recommend skill growth, and generate/manage multi-version tailored CVs (form edit, live ATS preview, Print-to-PDF & Markdown export) without mutating the base profile.

## 2. Confirmed Tech Stack & Structure

- **Package Manager:** `pnpm` workspaces (`apps/*`, `packages/*`)
- **Shared Contracts (`packages/contracts`):** `@tara/contracts` — dual ESM/CJS TypeScript + Zod v4 schemas, domain enums, and API DTO types shared across `apps/api` and `apps/web` (`DEC-038`)
- **Frontend (`apps/web`):** Vue 3, Nuxt 4 (`^4.7.1`), TypeScript (`~5.9.3` + `vue-tsc`), pure Tailwind CSS v4 for Public/Print + `@nuxt/ui` v4 (`<UApp>` scoped to `layouts/admin.vue`) for Admin CMS & Career AI (`DEC-035`, `DEC-039`)
- **Backend (`apps/api`):** Node.js, Express (`^5.3.0`), TypeScript (`^7.0.2`), CommonJS (`"type": "commonjs"`), `tsx`, `pino` + `pino-http`, `express-rate-limit`, Zod + OpenAPI 3.0 (`@asteasolutions/zod-to-openapi`)
- **Database & Storage:** PostgreSQL 16 (Docker in dev), Prisma 7 (`7.10.x` + `@prisma/adapter-pg`), Cloudflare R2 via `@aws-sdk/client-s3` + Presigned URLs (`StorageProvider`)
- **AI & Durable Queues (Stage 4–5):** Multi-module LLM orchestration behind `LLMProvider` (`gemini` primary/fallback for initial V1 launch per `DEC-059`, `openai` adapter ready) + Redis 7 / BullMQ durable background queues (`tara-insights`, `tara-profile-digest` per `DEC-058`).
- **Architecture:** Modular Monolith behind a Same-Origin Nginx Reverse Proxy in production (`DEC-040`), structured for future Stage 8 extraction/extension to a Python AI Service, Machine Learning, and Custom Models.

## 3. Core Working Principles

- **Language:** Write all code, comments, documentation, commit messages, and AI handoff files in **English**.
- **Analysis First:** Prioritize requirement analysis, architecture design, and practical technical solutions grounded in real needs.
- **No Scope Creep:** Do not add unrequested features or expand scope autonomously.
- **No Overengineering:** Keep abstractions, folders, and dependencies minimal and justified by immediate needs.
- **Confirm Decisions:** Never assume unconfirmed technical decisions (e.g., auth mechanism, DB schema details, third-party libraries, LLM providers). Ask the user first.

## 4. Workspace Commands

Run from repository root:
- `pnpm dev` — Build `@tara/contracts` and run `web` + `api` in parallel
- `pnpm dev:web` — Build `@tara/contracts` and run Nuxt dev server (`apps/web`)
- `pnpm dev:api` — Build `@tara/contracts` and run Express dev server (`apps/api`)
- `pnpm typecheck` — Type-check `@tara/contracts`, `apps/api` (`tsc`), and `apps/web` (`nuxt typecheck` / `vue-tsc`)
- `pnpm build` — Build `@tara/contracts`, `apps/api`, and `apps/web`
- `pnpm test` — Build `@tara/contracts` and run `apps/api` unit tests (`node:test` via `tsx --test`)
- `pnpm --filter api test:db` — Run `apps/api` PostgreSQL integration tests (`RUN_DB_TESTS=1`)
- `pnpm test:e2e` — Run Playwright E2E suite against production builds (`tara_e2e`)

## 5. Multi-Model Session & Handoff Protocol

Because multiple AI models and tools may work on this repository:
1. **Start of session:** Read `AGENTS.md`, `_ai/vision.md`, `_ai/learning-profile.md`, `_ai/journey.md`, `_ai/handoff.md`, the active stage file in `_ai/tasks/`, and relevant files in `docs/`.
2. **During work:** Keep `docs/decisions.md` updated whenever a new architectural or technical decision is confirmed by the user. Create and expand `_ai/tasks/stage-<N>.md` only for the currently active stage in `_ai/journey.md`.
3. **End of session / before switching models:** Update `_ai/handoff.md` (completed work, current state, verification results, next steps), the active `_ai/tasks/stage-<N>.md`, and `_ai/journey.md` (when a stage status changes).
