# TARA — Architecture Overview

> **Related Specifications:** [Product Spec](product-spec.md) · [Design System](design-system.md) · [Data Model](data-model.md) · [API Spec](api-spec.md) · [AI & LLM Design](ai-design.md) · [Test Strategy](test-strategy.md) · [Decisions Log](decisions.md)

## 1. Repository Layout

```text
tara/
├── AGENTS.md                  # Root AI guidelines (single source of truth)
├── CLAUDE.md                  # Thin pointer to AGENTS.md for Claude Code
├── pnpm-workspace.yaml        # Workspace definition (apps/*, packages/*)
├── package.json               # Root scripts and workspace orchestration
├── docker-compose.yml         # Local PostgreSQL 16 + Redis 7 services
├── docker-compose.prod.yml    # Production stack (Postgres, Redis, API, Web, Nginx, Certbot)
├── playwright.config.ts       # Playwright E2E suite configuration
├── .github/workflows/         # GitHub Actions CI & GHCR/SSH deployment workflows
├── infra/                     # Production Nginx templates & PostgreSQL backup/restore scripts
├── e2e/                       # Committed Playwright E2E specs & isolated tara_e2e setup
├── .agents/                   # Portable agent skills
├── _ai/                       # Multi-model session handoff and task tracking
├── docs/                      # Product, architecture, data model, API, AI, test & decision records
├── packages/
│   └── contracts/             # @tara/contracts: dual ESM/CJS Zod schemas, enums & DTO types (DEC-038)
└── apps/
    ├── web/                   # Nuxt 4 + Vue 3 + TypeScript + Tailwind CSS v4 + @nuxt/ui v4 (Admin)
    └── api/                   # Node.js + Express 5 + TypeScript 7 (CommonJS) + Prisma 7
```

## 2. Architectural Direction

- **Initial Architecture:** **Modular Monolith** inside `apps/api`.
  - Domain modules are self-contained (`auth`, `portfolio`, `media`, `contact`, `journal`, `career-ai`, `insights`) with shared cross-cutting primitives in `shared/`.
  - Cross-module reads go through explicit service interfaces (e.g., `career-ai` reads owner portfolio snapshots via `profile-snapshot.port.ts`) rather than reaching into internal tables or mutating another module's data.
- **Multi-User / SaaS Readiness (Without V1 Scope Creep):**
  - V1 serves a single owner in production, but every user-owned domain record carries `ownerId` and all Admin/AI service queries enforce `ownerId = req.auth.userId` at the backend boundary.
  - Public portfolio queries enforce `status = PUBLISHED` (and `ownerId` scoping so public routes can transition from single-owner default lookup to `/u/:slug` lookup later).
- **Provider Abstractions:**
  - **Storage Provider (`StorageProvider`):** Media uploads/deletions go through an internal interface, implemented in V1 with **Cloudflare R2** using **Presigned URLs** and PostgreSQL `MediaAsset` metadata tracking (strictly for public portfolio images — separate from private JD PDFs).
  - **LLM Provider (`LLMProvider`):** AI orchestration sits behind an internal `LLMProvider` interface and single active backend adapter configured via `.env`. Heavy AI/ML workloads (Python AI Service, RAG, queues) can be extracted in Stage 8 (v2) without rewriting core Portfolio/CMS modules.

## 3. `apps/api` Modular Monolith Layout & API Conventions (`Confirmed`)

### 3.1 Internal Module Structure
```text
apps/api/src/
├── index.ts                 # HTTP server bootstrap, dev URLs & graceful shutdown
├── app.ts                   # Express 5 app, global middlewares, /health, dev /api-docs, route mounting
├── routes/
│   └── v1.ts                # /api/v1 router mount point
├── shared/
│   ├── cache/memory-cache.ts # In-memory TTL cache with instant invalidation for public reads
│   ├── config/env.ts        # Fail-fast Zod-validated environment configuration (incl. TRUST_PROXY, R2, Redis, LLM)
│   ├── db/prisma.ts         # PrismaClient + pg.Pool singleton (@prisma/adapter-pg)
│   ├── errors/              # AppError hierarchy & global error handler (Express 5 native async)
│   ├── events/portfolio-events.ts # Decoupled published-change emitter for ProfileAiDigest & Insights
│   ├── jobs/maintenance.ts  # In-process periodic hygiene (expired Sessions & stale PENDING media)
│   ├── logging/logger.ts    # pino + pino-http structured logging with secret redaction
│   ├── mail/mail.provider.ts # Gmail SMTP + NoopMailProvider fallback (DEC-046)
│   ├── middleware/          # requireAuth, validateRequest, csrfOriginCheck, rateLimiters
│   ├── openapi/registry.ts  # Zod-first OpenAPI 3.0 registry (cookieAuth & shared schemas)
│   ├── queues/redis-connection.ts # Redis + BullMQ connection, retry/DLQ & shutdown helpers (DEC-058)
│   ├── security/            # Security hygiene & tenant-isolation test suites
│   ├── types/               # Re-exports from @tara/contracts + Express RequestContext/sendSuccess
│   └── utils/cookie.ts      # Minimal HTTP Cookie header parser
└── modules/
    ├── auth/                # Login, logout, password change, current user, DB-backed Session guard
    ├── portfolio/           # Public (PUBLISHED only) + Admin CRUD + bulk YAML/JSON import + revisions
    ├── media/               # StorageProvider, R2StorageProvider, presign/delete (images only)
    ├── contact/             # Public submit + Admin inbox (list, detail, read, delete) + Gmail SMTP notify
    ├── journal/             # Public showcase & articles + Admin 2-tab JournalProfile & JournalPost CMS
    ├── career-ai/           # Ingestion (PDF/URL/SSRF), LLMProvider, ProfileAiDigest, hybrid scoring 2.1, CV versions
    └── insights/            # Published Portfolio & Journal Insights, deterministic audit, BullMQ scheduler & SSE
```

### 3.2 API Prefix Split, Validation & Response Envelope
- Full contract details live in [docs/api-spec.md](api-spec.md).
- `/api/v1/public/*` (read-only `PUBLISHED` portfolio + contact submit) is isolated from `/api/v1/admin/*` (`requireAuth` + `ownerId` scoping).
- **Zod** validates HTTP inputs, startup `env`, and structured LLM outputs.
- Standard responses: `{ "data": ..., "meta"?: ... }` and `{ "error": { "code", "message", "details"? } }`.

## 4. Key Domain Flows & Security Summary

### 4.1 Media Storage Lifecycle, Public Read Cache & Revision Timeline (`DEC-018`, `DEC-030`, `DEC-041`)
- **Upload-on-Save (`PENDING` → `ATTACHED`):** Admin previews images locally (`URL.createObjectURL`), requests a Presigned URL on Save, uploads directly to R2, and saves the parent entity atomically in `prisma.$transaction` **after** backend verifies R2 object existence/size via `HeadObjectCommand`. Replaced or unreferenced `MediaAsset` rows are deleted inside the DB transaction and removed from R2 post-commit so orphan binaries never accumulate. Stale `PENDING` uploads (`>24h`) and expired `Session` rows are cleaned periodically by `shared/jobs/maintenance.ts`. Public URLs resolve via `R2_PUBLIC_BASE_URL` (`r2.dev` in dev, Custom Domain in prod).
- **Public Portfolio & Journal In-Memory Cache (`DEC-041`, `DEC-058`):** `GET /api/v1/public/portfolio` and `GET /api/v1/public/journal` cache serialized `PUBLISHED` responses in `MemoryCache` (5m TTL) with instant synchronous invalidation on Admin writes, retained for V1 single-instance deployment behind Nginx (`DEC-040`).
- **Durable Background Queues (`DEC-058`):** `ProfileAiDigest` (`tara-profile-digest`) and `PortfolioAssessment` (`tara-insights`) run debounced per-`ownerId` background refreshes via **Redis + BullMQ** (with `reschedule` deduplication, exponential backoff on transient `429`/`503`/`504`, `UnrecoverableError` dead-letter handling, and graceful fallback to in-memory timers when `REDIS_URL` is unset).
- **Append-Only `PortfolioRevision` (`DEC-030`):** Every Admin CMS portfolio write appends a `PortfolioRevision` (`beforeJson`/`afterJson`, `action`, `summary`) inside the same `prisma.$transaction`, preserving historical text data from V1 for future v1.1 LLM Learning & Growth Review without altering V1 `career-ai` scope.

### 4.2 Pragmatic i18n Readiness
- English-first columns + `defaultLocale = 'en'` on `Profile`; translation tables or locale maps deferred to v2.

### 4.3 Authentication, Production Proxy Topology & Security Boundaries (`Confirmed`)
- **Auth (`DEC-020`):** DB-backed opaque `HttpOnly` cookie session (storing SHA-256 `tokenHash` in PostgreSQL `Session`) + `crypto.scrypt` password hashing + `timingSafeEqual` + Nuxt SSR cookie forwarding.
- **Same-Origin Production Proxy & `TRUST_PROXY` (`DEC-040`):** In production (Stage 6), Nginx routes `/` → `web:3000` and `/api/*` → `api:4000` under a single origin (while Nuxt SSR calls `NUXT_API_BASE=http://api:4000` over the internal Docker network), preserving `SameSite=Lax` cookie behavior across all browsers with zero CORS preflight overhead. `TRUST_PROXY` (`false` in direct local dev, `1` behind Nginx in prod) ensures `express-rate-limit` and session logs read real client IPs rather than proxy container IPs.
- **Tenant & Perimeter Defense (`DEC-021`):** `ownerId` derived strictly from validated `Session`; strict `WEB_ORIGIN` CORS (`credentials: true`); `SameSite=Lax` + `Origin` header CSRF checks; zone-based rate limits (`/auth/login`, `/public/contact`, `/admin/career-ai/*`).
- **JD Ingestion & Prompt Injection Defense (`DEC-012`, `DEC-027`, `DEC-029`, `DEC-042`):**
  - PDF uploads validated by MIME + `%PDF-` magic bytes + 5MB cap, extracted transiently in memory (never placed in public `MediaAsset`).
  - URL fetches guarded against SSRF and DNS rebinding (TOCTOU) by validating IPv4/IPv6 ranges inside a custom `undici.Agent` `lookup` hook on every hop, with timeout/size caps, HTML sanitization, and zero JS execution.
  - JDs treated as **untrusted data** inside explicit prompt delimiters; zero tool-calling on analysis prompts; sensitive PII/API keys masked from structured logs.

### 4.4 AI Career Assistant Architecture (See [docs/ai-design.md](ai-design.md))
- **Pipeline (`DEC-026`, `DEC-042`):** `Input → Validation → Extraction → Normalization → Quality Check → Persistence (NEEDS_REVIEW/READY) → User Review/Edit → Eager JD Structuring (cached by contentHash) → Compatibility Analysis (single LLM pass + optional SSE progress) / Tailored CV`.
- **Scoring, Derivation & Grounding (`DEC-023`, `DEC-042`):** LLM emits each requirement evaluation once (`requirementEvaluations[]`), while TypeScript deterministically derives `matchedRequirements`, `partialMatches`, `missingRequirements`, category sub-scores (`35/25/20/10/10` with `NOT_APPLICABLE` re-normalization, separating `NOT_EVIDENCED` from `NOT_MET`), and `overallScore`—cutting output tokens by ~35–40%, enforcing mathematical consistency, and verifying all `sourceId`s against immutable `profileSnapshotJson`.
- **Structured CV & Export (`DEC-014`):** `CvContent` JSON separated from 2 curated ATS Vue templates, form editing + live preview, monotonic `TailoredCvVersion` history, Browser Print-to-PDF (`@media print` via bare `layouts/print.vue`) + Copy Markdown in V1 (DOCX deferred to v1.1).

## 5. High-Level Career AI Implementation Phases (Stage 4 Preview)

*(Detailed Stage 4 micro-tasks will be expanded into `_ai/tasks/stage-4.md` only upon entering Stage 4, per `_ai/journey.md` rules).*

1. **Phase 4A — Contracts, LLM Provider & Benchmark:** Zod contracts (`StructuredJd`, `CompatibilityReport`, `CvContent`), `LLMProvider` interface + provisional OpenAI adapter, benchmark run on the 10–12 JD Evaluation Dataset.
2. **Phase 4B — JD Ingestion & Processing Pipeline:** Paste normalizer, PDF extractor (`pdf-parse` + quality warnings), SSRF-safe URL fetcher, and JD review/edit endpoints + Nuxt UI.
3. **Phase 4C — Compatibility Engine & Report UI:** JD structurer (`contentHash` cache), `profile-snapshot.port`, deterministic hybrid scoring, `sourceId` verifier, immutable snapshot persistence, and 18-section report/evidence UI.
4. **Phase 4D — Tailored CV Builder & Export:** Grounded CV generator, monotonic versioning (`prisma.$transaction`), split Form Editor + 2 ATS Live Preview templates, Print-to-PDF `@media print` view + Copy Markdown.
5. **Phase 4E — AI Evaluation & Hardening (Leads into Stage 5):** Automated tests for SSRF, prompt injection, grounding, concurrency, and acceptance gates.

## 6. Current Technical Baseline (Stages 0–6 Active)

- **Shared Workspace (`packages/contracts`):** `@tara/contracts` (`zod ^4.6.7`, dual `dist/esm` + `dist/cjs` builds)
- **Frontend (`apps/web`):** Nuxt `^4.7.1`, Vue `^3.5.46`, TypeScript `~5.9.3` + `vue-tsc ^3.2.5`, Tailwind CSS `^4.3.5`, `@nuxt/ui` v4 (`^4.13.1`, `<UApp>` scoped to `layouts/admin.vue`; unified `@nuxtjs/color-mode`), `echarts` + `vue-echarts`, `marked`, `sanitize-html`, `yaml`, `gsap`, `three` (`<ClientOnly>` scenes)
- **Backend (`apps/api`):** Express `^5.3.0`, TypeScript `^7.0.2` (`"type": "commonjs"`, `"module": "nodenext"`), Prisma `7.10.1` (`@prisma/adapter-pg` + `pg`), `bullmq` + `ioredis`, `@google/genai` + `openai`, `pdf-parse` + `cheerio` + `undici` + `multer`, `pino` + `pino-http`, `cors`, `helmet`, `express-rate-limit`, `nodemailer`, `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`, `@asteasolutions/zod-to-openapi` + `swagger-ui-express` (dev-only)
- **Verification Tooling:** `node:test` via `tsx --test` (`pnpm test`, `pnpm --filter api test:db`), `@playwright/test` (`pnpm test:e2e`), and `eval:career-ai` benchmark harness
- **Local Infrastructure:** Docker Compose PostgreSQL 16 (`127.0.0.1:5434`) + Redis 7 (`127.0.0.1:6379`) with verified migrations and owner-only seed script (`DEC-048`)
- **Production Infrastructure (`DEC-060`):** Azure for Students `Standard_B2ats_v2` (`tara-prod-v2` in a Gemini-supported Azure region, Ubuntu 24.04 LTS, 1 GB RAM + 2 GB SSD swap), multi-stage `apps/api/Dockerfile` & `apps/web/Dockerfile` built in GitHub Actions → GHCR, `docker-compose.prod.yml` behind Same-Origin Nginx + Let's Encrypt HTTPS (`tara-thanhtra.id.vn` via Cloudflare Free DNS), R2 `tara-media-prod` + `taradb-backups` daily cron backups
- **LLM Launch Mode (`DEC-059`):** Initial V1 launch configured for `LLM_PROVIDER=gemini` (`gemini-3.8-flash` primary / `gemini-3.5-flash-lite` fallback); paid OpenAI benchmark (`eval:career-ai --provider openai`) deferred post-launch (`Stage 7+`).

## 7. Architecture Status

Stages 0 through 5 (`DEC-001`–`DEC-059`) are **complete and verified** (`pnpm typecheck`, `pnpm build`, `pnpm test`, `test:db`, and `pnpm test:e2e` passing). Stage 6 (`DEC-060`) infrastructure is **live over HTTPS** (`https://tara-thanhtra.id.vn`) with `postgres`, `redis`, `api`, `web`, and `nginx` running in Docker Compose, Let's Encrypt TLS active, and automated R2 backups verified; remaining final closeout items are tracked in [`_ai/tasks/stage-6.md`](../_ai/tasks/stage-6.md).
