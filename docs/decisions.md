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

## DEC-007: Single-Owner V1 with Multi-User SaaS-Ready Ownership (`ownerId`)
- **Date:** 2026-12-05
- **Context:** V1 targets the project owner as a single user, while the owner wants the architecture and database schema ready to evolve into a multi-user SaaS platform later without major rewrites.
- **Decision:** Keep V1 product flows single-owner (no public self-signup or billing), but include `ownerId` ownership references and backend query scoping across all user-owned entities (`Profile`, `Skill`, `WorkExperience`, `Project`, `Education`, `Certification`, `ContactMessage`, `MediaAsset`, and AI Career records).

## DEC-008: V1 Portfolio Content Scope, Skill Proficiency & `DRAFT`/`PUBLISHED` Workflow
- **Date:** 2026-12-05
- **Context:** Finalizing public portfolio sections, content lifecycle, and localization direction for V1.
- **Decision:** Include Profile/Bio, Skills (with proficiency levels `CORE`, `PROFICIENT`, `EXPLORING`), Work Experience, Projects, Education, and Certifications. Prioritize English presentation while designing boundaries to support multi-language (i18n) later. Use `DRAFT` / `PUBLISHED` statuses on Skills, Work Experience, Projects, Education, and Certifications, with `PUBLISHED` filtering strictly enforced at the backend for public API endpoints.

## DEC-009: Contact Form Persistence in V1
- **Date:** 2026-12-05
- **Context:** Deciding whether public visitors can submit inquiries directly on the portfolio in V1.
- **Decision:** Implement a Contact Form (`Name`, `Email`, `Subject`, `Message`) persisted in PostgreSQL with `ownerId`. Admin CMS provides inbox listing, detail view, mark-as-read, and delete. Exclude CRM and live chat features from V1.

## DEC-010: Cloudflare R2 Media Storage via Presigned URLs & Storage Provider Abstraction
- **Date:** 2026-12-05
- **Context:** Choosing a media storage strategy for Avatar, Project Thumbnail, and Project Gallery images that balances V1 simplicity with production readiness and future SaaS scaling.
- **Decision:** Use **Cloudflare R2** with **Presigned URLs** for direct client-to-object-storage uploads. Persist file metadata in PostgreSQL via a `MediaAsset` entity (`ownerId`), and wrap storage operations behind a `StorageProvider` abstraction interface.

## DEC-011: Optional Project Video Demo via YouTube/Vimeo Embed URLs
- **Date:** 2026-12-05
- **Context:** Supporting video demos on Projects without incurring heavy video storage/transcoding complexity in V1.
- **Decision:** Add an optional video demo URL field to `Project`, supporting YouTube/Vimeo embeds in V1 (no direct video uploads to R2), with optional custom thumbnail support. Render the video player on the Project Detail page only when present.

## DEC-012: Multi-Source JD Ingestion (Paste, PDF, URL) with Explicit Fallbacks & SSRF Guard
- **Date:** 2026-12-05
- **Context:** Choosing how users supply Job Descriptions to the AI Career Assistant in V1.
- **Decision:** Support direct text paste, text-based PDF upload extraction, and URL fetching on the backend. Enforce file validation/size limits and strict SSRF protections (private/metadata IP blocking, scheme/redirect/timeout limits). Return clear fallback prompts to paste text when PDFs are scanned/unreadable or websites block scraping; exclude OCR and headless browser scraping from V1.

## DEC-013: Deep Evidence-Mapped Compatibility Analysis with Strict Non-Fabrication
- **Date:** 2026-12-05
- **Context:** Defining the depth, fairness, and reliability requirements of AI JD compatibility evaluation.
- **Decision:** Produce structured compatibility reports with overall score (0–100), category sub-scores, matched/partial/missing skills, experience/project/education/certification/language evaluations, explicit evidence mapping to profile records, strengths/weaknesses, skill development roadmap, and application recommendations. Distinguish four match states (`FULL_MATCH`, `PARTIAL_MATCH`, `NO_EVIDENCE`, `NOT_MET`), forbid fabricating profile facts, and avoid penalizing unrequested or missing-context criteria.

## DEC-014: Pragmatic Structured Tailored CV Architecture (2 ATS Templates, Form Edit, Print-to-PDF & Markdown in V1; DOCX in v1.1)
- **Date:** 2026-12-05
- **Context:** Balancing CV tailoring quality (ATS-friendly layouts, live editing, preview, multi-version history per JD, zero base-profile mutation) against V1 complexity and server overhead (avoiding freeform canvas builders, server-side Chromium containers, and dual HTML/DOCX template maintenance in V1).
- **Decision:** Represent each tailored CV version as a structured `CvContent` JSON document separated from presentation templates (**2 curated ATS-friendly templates** in V1). Admin UI provides **form-based section/bullet editing + live template preview**. Every AI regeneration creates a new `TailoredCvVersion` linked to the JD without altering Portfolio Profile records. V1 exports via **Browser Print-to-PDF (`@media print` CSS)** for selectable-text, ATS-parseable PDFs and **Copy Markdown**; **DOCX export is deferred to v1.1** using the same `CvContent` JSON structure.

## DEC-015: Single Primary LLM Provider in V1 Behind `LLMProvider` Abstraction
- **Date:** 2026-12-05
- **Context:** Deciding whether V1 needs multi-provider switching in the Admin UI or a single backend-configured provider.
- **Decision:** Use one primary LLM provider in V1 behind an internal `LLMProvider` abstraction, configured exclusively via backend environment variables (keys never exposed to `apps/web`). Defer runtime UI provider switching to future versions. Exact primary provider (OpenAI vs. Gemini vs. Claude) remains to be confirmed based on structured output, quality, cost, and latency trade-offs.

## DEC-016: `apps/api` Domain-Based Modular Monolith & `/api/v1/public` vs. `/api/v1/admin` Split
- **Date:** 2026-12-05
- **Context:** Structuring `apps/api` (Express 5 + TypeScript) so Portfolio/CMS and AI Career Assistant remain decoupled and ready for Stage 8 Python AI extraction without premature microservices.
- **Decision:** Organize `apps/api/src` by domain modules (`auth`, `portfolio`, `media`, `contact`, `career-ai`) plus `shared/`, enforcing cross-module reads through explicit service interfaces. Separate HTTP routes cleanly under `/api/v1/public/*` (strictly `PUBLISHED` reads + contact submission) and `/api/v1/admin/*` (authenticated, `ownerId`-scoped). Leverage Express 5 native async error forwarding with a centralized error handler.

## DEC-017: Zod Validation & Standardized API Response/Error Envelope
- **Date:** 2026-12-05
- **Context:** Selecting a request/config validation library and consistent API payload contract across `apps/api`, `apps/web`, and LLM structured outputs.
- **Decision:** Use **Zod** for request (`body`/`params`/`query`) validation, startup environment validation, and LLM JSON output validation. Standardize API payloads on `{ data, meta? }` for success and `{ error: { code, message, details? } }` for errors.

## DEC-018: R2 Upload-on-Save Lifecycle (`PENDING` → `ATTACHED`) & Env-Configured Public URL
- **Date:** 2026-12-05
- **Context:** Avoiding orphan objects in Cloudflare R2 when admins select images and cancel forms, while keeping image serving flexible across dev and production.
- **Decision:** Admin UI previews selected files locally and requests a Presigned URL only when saving (`PENDING` → `ATTACHED` on entity save), paired with periodic cleanup of stale `PENDING` records (>24h). Resolve public read URLs via `R2_PUBLIC_BASE_URL` (`r2.dev` in dev, Custom Domain in production).

## DEC-019: Pragmatic V1 i18n Readiness (`defaultLocale` Without Premature Translation Tables)
- **Date:** 2026-12-05
- **Context:** Preparing TARA for future multi-language portfolios without adding complex multi-table translation overhead to V1.
- **Decision:** Store English-first text columns directly on V1 portfolio tables alongside a `defaultLocale` field (`'en'`) on `Profile`, while keeping frontend copy and API boundaries clean for adding translation tables or locale maps in v2.

## DEC-020: DB-Backed Opaque `HttpOnly` Cookie Session & `scrypt` Password Hashing
- **Date:** 2026-12-05
- **Context:** Selecting an authentication mechanism for a Nuxt 4 SSR frontend and Express 5 backend that supports immediate revocation, SSR cookie forwarding, and clean SaaS expansion.
- **Decision:** Use **DB-backed opaque sessions** via `HttpOnly`, `SameSite=Lax`, `Secure` (production) cookies storing a random token whose SHA-256 hash is persisted in a PostgreSQL `Session` table (`userId`, `expiresAt`). V1 uses seeded Email + Password login (no public registration UI) hashed with Node's native `crypto.scrypt` + per-user random salt and verified via `crypto.timingSafeEqual`.

## DEC-021: Backend `ownerId` Authorization Guard, Strict CORS/CSRF & Zone-Based Rate Limiting
- **Date:** 2026-12-05
- **Context:** Protecting Admin CMS, Contact Inbox, and cost-sensitive LLM endpoints while enforcing tenant isolation boundaries from V1.
- **Decision:** Derive `ownerId` strictly from the authenticated `Session` inside `requireAuth` (never trusting client-supplied `ownerId`). Enforce strict `WEB_ORIGIN` CORS with `credentials: true`, `SameSite=Lax` + `Origin` header validation on mutating requests, and zone-based rate limits on `/auth/login`, `/public/contact`, and `/admin/career-ai/*`.

## DEC-022: OpenAI as Provisional Primary V1 Candidate Behind `LLMProvider` (Pending Benchmark Confirmation)
- **Date:** 2026-12-05
- **Context:** Selecting the single primary V1 LLM provider (`DEC-015`) using objective criteria (JD extraction quality, requirement classification, compatibility analysis accuracy, evidence grounding, structured output reliability, CV quality, cost, latency, stability) rather than assumptions or consumer-subscription perception.
- **Decision:** Implement an `LLMProvider` interface (`generateStructured<T>`) returning validated data plus token/latency/cost usage metadata (`provider`, `model`, `promptVersion`, `inputTokens`, `outputTokens`, `latencyMs`). Use **OpenAI** (with model configured via backend `.env`, e.g., `gpt-4o-mini` / `gpt-4.1`) as the **provisional primary V1 adapter** for its native strict `json_schema` support, and benchmark it against Gemini and Claude using the V1 Evaluation Dataset (`docs/test-strategy.md`) before locking production model choice in Stage 4. Note: API billing/usage is strictly separated from personal ChatGPT/Gemini/Claude consumer subscriptions.

## DEC-023: ID-Grounded Structured Outputs & Hybrid Deterministic Scoring Engine
- **Date:** 2026-12-05
- **Context:** Preventing LLM hallucination of fake profile facts/IDs and arithmetic/scoring bias in deep JD compatibility analysis.
- **Decision:** Serialize portfolio records with canonical DB IDs into prompts, enforce strict Zod schemas requiring `sourceId` references in `evidenceMap` and `CvContent`, verify all cited `sourceId`s in backend post-processing, and compute deterministic weighted `overallScore` (0–100) + category sub-scores in TypeScript (re-normalizing category weights when `NOT_APPLICABLE`, distinguishing `NOT_EVIDENCED` from `NOT_MET`, and never elevating `INFERRED` requirements to `MANDATORY`).

## DEC-024: UUID Primary Keys Across All Core Entities
- **Date:** 2026-12-05
- **Context:** Choosing primary key types for Portfolio, Media, Contact, Auth, and AI Career Assistant tables with future multi-user SaaS expansion in mind.
- **Decision:** Use `UUID` primary keys across all core entities (15 entities in `docs/data-model.md`) to prevent sequential ID enumeration (IDOR risk), decouple entity creation from database auto-increment counters, and keep tenant boundaries clean.

## DEC-025: Hybrid SQL + Typed `JSONB` Schema, `ProjectMedia` Gallery & Composite Indexing
- **Date:** 2026-12-05
- **Context:** Balancing relational integrity and query performance against nested AI report/CV document structures and ordered Project galleries.
- **Decision:** Store filterable, sortable, relational, and LLM usage fields in typed SQL columns with composite indexes (`(ownerId, status, sortOrder)`, `UNIQUE(ownerId, slug)`, `UNIQUE(jobDescriptionId, versionNumber)`, `UNIQUE(tokenHash)`), while persisting nested `CompatibilityAnalysis.reportJson` and `TailoredCvVersion.contentJson` in PostgreSQL `JSONB` validated by Zod. Model Project galleries via an ordered `ProjectMedia` join table and coordinate `MediaAsset` deletion via the `media` service (`DB` transaction + `StorageProvider.deleteObject`).

## DEC-026: Unified Synchronous JD Ingestion Pipeline with User Review & Cached Structuring
- **Date:** 2026-12-05
- **Context:** Coordinating Paste, PDF upload, and URL fetching without premature Redis/Queue infrastructure in V1 while preventing wasted LLM calls on low-quality extractions.
- **Decision:** Implement a unified two-phase V1 pipeline: (1) Synchronous ingestion (`Input → Validation → Extraction → Normalization → Quality Check → Persistence`) placing JDs in `NEEDS_REVIEW` / `READY` so users can verify/edit `normalizedText` before LLM execution; (2) Synchronous structuring & analysis guarded by `contentHash` caching (`structuredRequirementsJson`) and `idempotencyKey` deduplication. Defer background job queues to v2/Stage 8.

## DEC-027: Transient In-Memory PDF Extraction (Separating JD PDFs from `MediaAsset`)
- **Date:** 2026-12-05
- **Context:** Deciding whether uploaded JD PDFs should reuse `MediaAsset` (Cloudflare R2 public image pipeline) or be stored separately.
- **Decision:** Do **not** store JD PDFs in `MediaAsset` (which serves public portfolio images). Extract JD PDFs transiently in memory after strict validation (MIME, `%PDF-` magic bytes, 5MB limit) and persist extracted text, SHA-256 hash, parser version, and quality metadata on `JobDescription`. If binary PDF retention is needed in v2, introduce a dedicated private `JdDocument` entity inside `career-ai`.

## DEC-028: Immutable `profileSnapshotJson` on `CompatibilityAnalysis` for Historical Explainability
- **Date:** 2026-12-05
- **Context:** Ensuring historical compatibility reports and `evidenceMap` links stay accurate and explainable after the owner edits or deletes base Profile, Skill, WorkExperience, or Project records.
- **Decision:** Persist an immutable `profileSnapshotJson` (and `profileSnapshotHash`) on every `CompatibilityAnalysis` record alongside `reportJson` so every cited `sourceId` remains resolvable against its exact historical state.

## DEC-029: Untrusted JD Boundary & Prompt Injection Defense
- **Date:** 2026-12-05
- **Context:** Protecting the LLM pipeline from malicious instructions embedded inside pasted, PDF-extracted, or URL-fetched Job Descriptions.
- **Decision:** Treat all JD inputs strictly as untrusted data: sanitize HTML before extraction, delimit JD text in system/user prompt boundaries with explicit anti-instruction rules, never pass executable tools to JD-analysis prompts, and enforce strict Zod output validation + backend `sourceId` verification.

## DEC-030: Append-Only `PortfolioRevision` History in V1; AI Learning & Growth Review in v1.1
- **Date:** 2026-12-06
- **Context:** The owner wants to track portfolio changes over time (e.g., new skills added, proficiency upgrades, new projects) to enable future LLM-powered learning progress feedback without losing historical data or expanding V1 AI scope prematurely.
- **Decision:** Add a single append-only `PortfolioRevision` table (`ownerId`, `entityType`, `entityId`, `action`, `summary`, `beforeJson`, `afterJson`, `createdAt`) recorded atomically inside `prisma.$transaction` on Admin CMS writes starting in V1 (enabling both historical text lookup and future timeline data accumulation). Defer the LLM-powered **AI Learning & Growth Review** analysis and UI to **v1.1**.

## DEC-031: Prisma 7 (`7.10.x`) with `prisma-client`, `moduleFormat = "cjs"`, and `@prisma/adapter-pg`
- **Date:** 2026-12-06
- **Context:** Selecting a PostgreSQL ORM version for `apps/api` (`typescript: ^7.0.2`, `"type": "commonjs"`, `"module": "nodenext"`, `"moduleResolution": "nodenext"` per `DEC-002`) given Prisma 6 has reached EOL and Prisma 8 is still in RC.
- **Decision:** Adopt **Prisma 7 (`7.10.x` stable)** using `provider = "prisma-client"`, `output = "../src/generated/prisma"`, `moduleFormat = "cjs"`, `prisma.config.ts`, and the PostgreSQL driver adapter (`@prisma/adapter-pg` + `pg`) so `apps/api` stays on CommonJS (`DEC-002`) without relying on EOL packages or RC releases.

## DEC-032: Structured Logging via `pino` and `pino-http`
- **Date:** 2026-12-06
- **Context:** Choosing a structured logging solution for `apps/api` that supports JSON logs in production, readable dev output, per-request correlation, and secret/PII redaction (`docs/test-strategy.md`).
- **Decision:** Use **`pino`** and **`pino-http`** (with `pino-pretty` as a dev-only transport) configured with strict `redact` rules for authorization headers, cookies, passwords, tokens, and API keys.

## DEC-033: Minimal Idempotent Stage 2 Seed Data (`OWNER` + Representative `PUBLISHED`/`DRAFT` Portfolio Baseline)
- **Status:** Superseded by `DEC-048` (2026-12-08).
- **Date:** 2026-12-06
- **Context:** Deciding what initial database records `prisma/seed.ts` should populate in Stage 2 so the stack is immediately testable without polluting the database with mock R2 URLs or AI artifacts.
- **Decision:** Implement an idempotent seed script (`upsert` / safe checks) creating the single V1 `OWNER` `User` (password hashed via `crypto.scrypt` per `DEC-020`), a baseline `Profile` (`defaultLocale: 'en'`), and minimal representative records across `Skill` (4 items covering `CORE`/`PROFICIENT`/`EXPLORING`), `WorkExperience` (2), `Project` (2), `Education` (1), and `Certification` (1) with a mix of `PUBLISHED` and `DRAFT` statuses. Exclude `MediaAsset`, `ContactMessage`, and `career-ai` records from Stage 2 seeding.

## DEC-034: Zod-First OpenAPI 3.0 Documentation & Dev-Only Swagger UI
- **Date:** 2026-12-06
- **Context:** Providing interactive API documentation (`Swagger UI`) in local development without maintaining separate YAML/JSDoc specs that drift from Zod request/response schemas, and without exposing Admin API maps in production.
- **Decision:** Use `@asteasolutions/zod-to-openapi` (Zod v4 compatible) with a central `openApiRegistry` (`shared/openapi/registry.ts`) as the single source of truth for OpenAPI `3.0.3` generation, and mount `/api-docs` + `/api-docs.json` via `swagger-ui-express` (`withCredentials: true`) strictly when `NODE_ENV !== 'production'`.

## DEC-035: Hybrid Frontend UI Stack (Pure Tailwind CSS v4 for Public & Print; `@nuxt/ui` v4 for Admin CMS & Career AI)
- **Date:** 2026-12-06
- **Context:** Selecting a frontend UI stack for `apps/web` (`Nuxt 4`, `Vue 3`, `Tailwind CSS v4`) that balances bespoke, recruiter-facing design craftsmanship on the Public Portfolio (and strict `@media print` control for Stage 4 ATS CVs) with high development velocity and accessible CRUD components in the Admin CMS and Career AI Workspace.
- **Decision:** Adopt a **hybrid UI stack**: keep **pure Tailwind CSS v4** for Public Portfolio pages (`/`, `/projects/[slug]`) and future `@media print` CV templates, while installing **`@nuxt/ui` v4** (built on Reka UI + Tailwind CSS v4 + Zod form integration) for `/admin/*` CMS and Career AI Workspace screens. Public visual identity tokens (color palette, typography pairing, layout, and Dark-first + Dark/Light toggle direction) are reviewed and locked explicitly before implementing Public Portfolio UI (`_ai/tasks/stage-3.md` Step `3.2`).

## DEC-036: Frontend State Management (`useState` + `useAsyncData` + Composables in Stage 3; Pinia Deferred)
- **Date:** 2026-12-06
- **Context:** Choosing how `apps/web` manages SSR-safe shared client state (e.g., Admin auth session) and API server state without introducing unnecessary Redux/store boilerplate in Stage 3.
- **Decision:** Use Nuxt's built-in SSR-safe **`useState()`**, **`useAsyncData()`**, and domain composables (`useAuth`, `usePortfolio`, `useMediaUpload`, `useContact` layered over `useApi`) throughout Stage 3. Defer installing `@pinia/nuxt` until Stage 4 if the multi-panel Tailored CV Live Editor requires a dedicated store.

## DEC-037: Stage 3 Supporting Libraries & Vertical Slice Delivery Order
- **Date:** 2026-12-06
- **Context:** Confirming backend/frontend supporting packages and feature implementation order for Stage 3 (`Portfolio`, `Admin CMS`, `Media`, `Contact`).
- **Decision:** Implement Stage 3 via **Vertical Slices** (`Auth & Route Guard` → `Design Sign-Off` → `Public & Admin Portfolio CRUD + PortfolioRevision` → `Cloudflare R2 Media` → `Public Contact & Admin Inbox`). Use **`@aws-sdk/client-s3`** + **`@aws-sdk/s3-request-presigner`** behind `StorageProvider` for Cloudflare R2, **`express-rate-limit`** (in-memory V1 store) for login and public contact rate limiting, and **`marked` + `sanitize-html`** for XSS-safe Markdown rendering on `Profile.bioLong` and `Project.description`.

## DEC-038: Shared `@tara/contracts` Package (Dual ESM/CJS) & Full-Workspace Type Checking (`vue-tsc`)
- **Date:** 2026-12-06
- **Context:** Preventing schema/DTO drift between `apps/api` (CommonJS, TypeScript 7) and `apps/web` (ESM, Nuxt 4 + `@nuxt/ui` `UForm` Zod validation), while closing the gap where `nuxt build` did not fail on `.vue` TypeScript errors.
- **Decision:** Create `packages/contracts` (`@tara/contracts`) compiled to dual ESM (`dist/esm`) and CommonJS (`dist/cjs`) targets as the single source of truth for shared Zod schemas, domain enums, and API DTO types across `apps/api` and `apps/web`. Install `vue-tsc` + `typescript` (`~5.9.3` matching Volar peer constraints) in `apps/web` and configure root `pnpm typecheck` to validate `@tara/contracts`, `apps/api`, and `apps/web`.

## DEC-039: Layout-Scoped `<UApp>` Shell & Unified `@nuxtjs/color-mode` Theme State
- **Date:** 2026-12-06
- **Context:** Global `<UApp>` wrapping in `app.vue` pulled Reka UI toast/modal/tooltip portals into the Public Portfolio bundle and risked extra blank pages in Stage 4 `@media print` CV views, while writing a custom cookie `useTheme` composable alongside `@nuxt/ui`'s bundled `@nuxtjs/color-mode` risked SSR hydration mismatches.
- **Decision:** Scope `<UApp>` strictly inside `apps/web/app/layouts/admin.vue` (`/admin/**`), keeping `layouts/default.vue` (Public Portfolio) and `layouts/print.vue` (CV Print-to-PDF) pure HTML + Tailwind CSS v4 with zero portal overhead. Standardize theme switching across both Public and Admin views on `@nuxt/ui`'s built-in `useColorMode()` (`preference: 'dark'`, `fallback: 'dark'`).

## DEC-040: Production Same-Origin Nginx Reverse Proxy Topology & Configurable `TRUST_PROXY`
- **Date:** 2026-12-06
- **Context:** Behind a reverse proxy, missing `trust proxy` causes `express-rate-limit` to bucket all public users under a single proxy IP, while deploying `web` and `api` on separate sites blocks `SameSite=Lax` session cookies on client `fetch` requests.
- **Decision:** Add validated `TRUST_PROXY` configuration (`false` in direct local dev, `1` behind a single Nginx hop in production) applied via `app.set('trust proxy', env.TRUST_PROXY)`. Standardize production routing on a **Same-Origin Nginx Reverse Proxy** (`/` → `web:3000`, `/api/*` → `api:4000`, with Nuxt SSR calling `NUXT_API_BASE=http://api:4000` internally) so `SameSite=Lax` `HttpOnly` cookies work across all browsers without CORS preflight overhead.

## DEC-041: R2 `HeadObject` Verification, Replaced-Asset Cleanup, Periodic Hygiene & Public Portfolio `MemoryCache`
- **Date:** 2026-12-06
- **Context:** Closing orphan storage leaks when Admin replaces existing `ATTACHED` images, verifying direct-to-R2 client uploads before attachment, cleaning expired DB sessions without an external worker container, and avoiding 6–7 PostgreSQL queries on every Public Portfolio SSR page view.
- **Decision:** Verify R2 upload existence and byte size via `HeadObjectCommand` before transitioning `MediaAsset` `PENDING` → `ATTACHED`; delete replaced/unreferenced `MediaAsset` DB rows inside the entity transaction and remove their R2 objects post-commit; run an in-process periodic maintenance scheduler (`shared/jobs/maintenance.ts`) cleaning expired `Session` rows (`@@index([expiresAt])`) and stale `PENDING` media (`>24h`); and serve `GET /api/v1/public/portfolio` through an in-memory TTL cache (`shared/cache/memory-cache.ts`) invalidated synchronously on any Admin Portfolio mutation.

## DEC-042: De-Duplicated LLM Output Derivation, Eager JD Structuring / SSE Progress, Non-Blocking DB Transactions & Lookup-Level SSRF Guard
- **Date:** 2026-12-06
- **Context:** Ensuring Stage 4 Compatibility Analysis meets the `<= 25s` P95 latency gate without `504` proxy timeouts, excessive output token billing, `pg.Pool` starvation inside `prisma.$transaction`, or DNS-rebinding SSRF bypasses.
- **Decision:** Trigger/cache JD structuring upon JD `READY` confirmation so `/analyze` executes a single primary LLM call (with optional `text/event-stream` SSE progress heartbeats); emit each requirement evaluation once from the LLM (`requirementEvaluations[]`) and derive `matchedRequirements`, `partialMatches`, `missingRequirements`, `categoryScores`, and `overallScore` deterministically in TypeScript; record `estimatedCostUsd` and JD structuring token telemetry in PostgreSQL; forbid external network I/O (LLM/R2/URL fetch) inside `prisma.$transaction`; and enforce private/metadata IPv4+IPv6 filtering directly inside a custom `undici.Agent` `lookup` hook in `url-fetcher.ts` to eliminate DNS-rebinding TOCTOU gaps.

## DEC-043: Crystal Light Default Theme, Futuristic Holographic Glassmorphism Design System, Three.js 3D & GSAP Motion
- **Date:** 2026-12-06
- **Context:** Locking the unified visual identity, 3D/animation stack, and iterative UI customization workflow across the entire TARA web app (both Public Portfolio and Admin CMS) before building UI screens.
- **Decision:** Adopt the **Futuristic Holographic Glassmorphism × Cosmic 3D Interface** design system documented in `docs/design-system.md`:
  - **Theme Polarity (Updates `DEC-039` default):** Default to **Crystal Light (`light`)** with a seamless toggle to **Cosmic Ice (`dark`)** via `@nuxt/ui`'s `@nuxtjs/color-mode` (`preference: 'light'`, `fallback: 'light'`), keeping `<UApp>` scoped strictly inside `layouts/admin.vue` and keeping `layouts/print.vue` pure monochrome ATS HTML/CSS.
  - **3D & Motion Stack:** Install `three` (`@types/three`) for `<ClientOnly>` dynamic-imported 3D focal scenes (`CosmicCanvas` / `CrystalOrbScene` with GPU disposal and `prefers-reduced-motion` fallback) and `gsap` (`ScrollTrigger` via `useGsap` with `gsap.context()` cleanup) for orchestrated animations.
  - **Two-Phase UI Delivery:** Build a clean, unified baseline across both Public Portfolio and Admin CMS on shared semantic tokens and `components/ui/*` primitives first, then iteratively redesign individual Public sections and Admin CMS screens to match the owner's detailed layout briefs without touching backend APIs or composables.

## DEC-044: Authenticated Password Change with Session Rotation
- **Date:** 2026-12-07
- **Context:** The Admin CMS had no way to change the owner's password other than re-seeding or editing the database by hand.
- **Decision:** Add `POST /api/v1/admin/auth/change-password` and an Admin `/admin/account` page:
  - **Re-verification:** The current password is required and verified with `scrypt` even though the caller already has a valid session (protects against an unattended or hijacked session). A wrong current password returns `400 INVALID_CURRENT_PASSWORD` (not `401`) so clients don't treat it as a lost session.
  - **Policy (NIST SP 800-63B):** Length-based only: `12–256` characters, no composition rules, must differ from the current password. Shared via `ChangePasswordBodySchema` / `PASSWORD_MIN_LENGTH` in `@tara/contracts`; confirm-password matching is UI-only.
  - **Session rotation:** In one `prisma.$transaction`, update `passwordHash`, delete **all** of the user's `Session` rows, and create a fresh session for the calling device (new `HttpOnly` cookie). Other devices and any leaked tokens stop working immediately; the current tab stays signed in.
  - **Hash outside the transaction:** `hashPassword` (slow CPU-bound `scrypt`) runs before the transaction opens so it never holds DB locks.
  - **Abuse limits:** Dedicated `changePasswordLimiter` (5 attempts / 15 min, after `requireAuth`) plus `csrfOriginCheck`; `currentPassword` / `newPassword` added to `pino` redact paths.
- **Out of scope (V1):** Email-based "forgot password" (no mail service), 2FA, breached-password screening.

## DEC-045: Education Institution Logo via R2 `MediaAsset`
- **Date:** 2026-12-08
- **Context:** The Education section redesign needs a university logo per entry. Logos should follow the same storage, ownership, and cleanup rules as every other portfolio image.
- **Decision:** Add `EDUCATION_LOGO` to `MediaPurpose` and an optional `Education.logoId` FK → `MediaAsset` (`onDelete: SetNull`, migration `20261208051931_add_education_logo`). `EducationDto` exposes `logoId` + `logo: MediaSummary | null`; create/update bodies accept optional `logoId`. Admin routes reuse the 3-phase media flow (`verifyMediaAssetsBeforeTx` → attach/cleanup in TX → R2 delete post-commit), and `Education.logoId` counts as a media reference in both cleanup paths. Upload goes through the existing presigned Cloudflare R2 `Upload-on-Save` flow.
- **Rejected:** A free-text `logoUrl` pointing at external hosts (no ownership/size/MIME validation, hotlink breakage, inconsistent with `DEC-010`/`DEC-041`).

## DEC-046: Contact Form Email Notification via Official Google Gmail SMTP (Option A)
- **Date:** 2026-12-08
- **Context:** Step `3.6` (`ContactMessage` DB persistence + Admin Inbox) did not notify the portfolio owner when new recruiter inquiries arrived offline, and the owner asked for free, official Google email notifications without overbuilding a 2-way Messenger chat or reply-threading DB schema.
- **Decision:** Keep Step `3.6` on the flat `ContactMessage` schema (**Option A** — no DB migration required) and add non-blocking **Google Gmail SMTP** notifications via `nodemailer` + Google App Password (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_APP_PASSWORD`, optional `CONTACT_NOTIFY_EMAIL`):
  - **Abstraction & Safe Dev Fallback:** `MailProvider` (`apps/api/src/shared/mail/mail.provider.ts`) uses `GmailSmtpMailProvider` when `SMTP_USER` and `SMTP_APP_PASSWORD` are configured together, and `NoopMailProvider` otherwise so local dev and automated checks run cleanly without credentials.
  - **Non-blocking & Direct Reply:** `submitPublicContact()` persists the `ContactMessage` first and triggers `sendNewContactNotification()` asynchronously post-insert (`void` + `try/catch` logging) with `Reply-To` set to the sender's sanitized name/email and HTML-escaped body content, allowing the owner to reply directly from Gmail.
  - **Deferred:** Admin-side reply threading (`ContactReply` table) and WebSocket live chat (Options B/C) remain out of scope for V1.

## DEC-047: Personal Journal Showcase & Blog System (`/journal`, `JournalProfile` + `JournalPost`, Interactive Horizon Trajectory HUD & 2-Tab Admin CMS)
- **Date:** 2026-12-08
- **Context:** The owner wants a human-centered `/journal` section so interviewers can understand their personality, engineering values, and future direction beyond concise resume sections, while keeping future blog authoring lightweight without per-post custom layout work.
- **Decision:**
  - **Two-Tier Public UX (English-first, standalone SSR routes decoupled from `/` scroll-snap):**
    1. **`/journal` (Fixed Personal Showcase + Article Feed):** Linked as `08 Journal` in `SiteHeader` with active laser-pill route matching:
       - **Zone 1 — Identity & Core Mindset:** Headline, subheadline, personal story Markdown (`.tara-prose`), and 3–4 Bento `GlassCard` core value/working-style cards (`valuesJson`).
       - **Zone 2 — Future Direction & Interactive Horizon Trajectory HUD:** Personal future-direction prose (`futureMarkdown`) paired underneath with a custom SVG + GSAP interactive 3–4 stage trajectory map (`horizonsJson`: e.g., `NOW` → `NEXT (1–2 YRS)` → `HORIZON (3–5 YRS)`) built on Crystal Light / Cosmic Ice tokens with `prefers-reduced-motion` support.
       - **Zone 3 — Journal Articles Directory:** Category-filterable list of `PUBLISHED` `JournalPost` cards (`JournalPostSummaryDto`, omitting full `content`) linking to `/journal/[slug]`.
    2. **`/journal/[slug]` (Focused SSR Article Reader):** Clean `.tara-prose` typography, category, `publishedAt`, server-computed `readingTimeMinutes`, optional R2 cover image, and back/next navigation (`404` on missing or `DRAFT` slugs).
  - **Two-Tab Admin CMS (`/admin/journal`):**
    - **Tab 1 (`Personal Story & Horizon`):** Structured form editing singleton `JournalProfile` (`headline`, `subheadline`, `storyMarkdown`, `valuesJson`, `futureMarkdown`, `horizonsJson`, `isPublished`).
    - **Tab 2 (`Journal Posts`):** Streamlined Markdown CRUD for `JournalPost` (`title`, `slug`, `category`, `excerpt`, optional `coverImageId` via R2 `Upload-on-Save`, `MarkdownEditor` `content`, `featured`, `DRAFT`/`PUBLISHED` status).
  - **Data Model, Module & AI Boundary (`apps/api/src/modules/journal/`):**
    - Add `JournalProfile` (`1:1` with `User` via `ownerId @unique`, UUID PK, typed columns + Zod-validated `valuesJson` & `horizonsJson` `JSONB`) and `JournalPost` (`1:N` with `User` via `ownerId`, UUID PK, `@@unique([ownerId, slug])`, `@@index([ownerId, status, featured, publishedAt])`, optional `coverImageId` FK → `MediaAsset` `onDelete: SetNull`).
    - Extend `MediaPurpose` with `JOURNAL_COVER` (participating in 3-phase R2 `HeadObject` verify/attach/replace/delete cleanup) and `PortfolioEntityType` with `JOURNAL_PROFILE` and `JOURNAL_POST` (`PortfolioRevision` history).
    - Serve `GET /api/v1/public/journal` through `MemoryCache` (invalidated synchronously on Admin Journal writes). Keep Stage 4 ATS scoring grounded strictly on factual portfolio entities (`JournalPost` remains available for future Stage 8 RAG knowledge retrieval).

## DEC-048: Owner-Only Seed — All Content Is Real Data Entered via the Admin CMS
- **Date:** 2026-12-08
- **Context:** The owner wants every piece of public content to be their own real data, entered through the Admin CMS, and wants to log in with their personal email instead of the placeholder `owner@tara.local`.
- **Decision:** Supersede `DEC-033`. `apps/api/prisma/seed.ts` now creates **only** the single V1 `OWNER` `User` (from `SEED_OWNER_EMAIL` / `SEED_OWNER_PASSWORD` / `SEED_OWNER_NAME`, email normalized to lowercase). All demo `Profile`, `Skill`, `WorkExperience`, `Project`, `Education`, `Certification`, `JournalProfile`, and `JournalPost` seed content is removed permanently (no demo flag). The Admin CMS creates `Profile` and `JournalProfile` on first save. Re-running the seed never overwrites an existing password; password changes go through `DEC-044`.

## DEC-049: Admin CMS Structured Import — YAML/JSON Paste for One Item or an All-or-Nothing Bulk List
- **Date:** 2026-12-08
- **Context:** Filling every CMS form field by hand is slow. The owner wants to copy a structured template, fill it in elsewhere (editor, notes, an AI assistant), paste it back, and save — either one item at a time or a whole list at once.
- **Decision:**
  - **Scope:** Skills, Work Experiences, Projects, Education, Certifications. Profile (singleton) and Journal (separate module) are out of scope for now.
  - **Format:** YAML via the `yaml` package in `apps/web` (YAML 1.2 is a JSON superset, so pasted JSON also works). Templates are YAML with `# hint` comments and block scalars (`|`) for Markdown; aliases are disabled.
  - **Contracts:** `@tara/contracts` adds strict `*ImportItemSchema` (create body minus media references; unknown keys are rejected so typos surface) and `BulkCreate*BodySchema` (`{ items }`, 1–`PORTFOLIO_BULK_MAX_ITEMS` = 50, in-batch duplicate `name`/`slug` rejected). The web validates pasted data with the exact schemas the API uses.
  - **One object:** fills the existing form (create or edit) for review; only keys the user wrote are applied, so schema defaults never overwrite form values. Nothing is saved until the normal Save. Edit mode also offers "Copy current data". Projects hand a single import from the list page to `/admin/projects/new` via `useState`.
  - **A list:** `POST /api/v1/admin/{skills|experiences|projects|education|certifications}/bulk` creates every item in **one** `runPortfolioMutation` transaction (30s timeout), with one `CREATED` `PortfolioRevision` per item and a single cache invalidation. Any validation error or conflict with existing rows (`409`, details `items.N.field`) saves nothing. Single and bulk routes share `create*InTx` helpers.
  - **Media:** never part of an import; images are uploaded through the form afterwards (`DEC-010`/`DEC-041` unchanged).
  - **Body limit:** only the five exact bulk routes accept JSON bodies up to `2mb`; every other route keeps `256kb` (`DEC-040`). Oversized bodies now return `413 PAYLOAD_TOO_LARGE` instead of `500`.
- **Rejected:** Looping the single-create endpoint from the browser (partial saves, duplicate rows on retry, N cache invalidations); bulk upsert/update (no reliable match key, much more complexity); a generic `/admin/import` endpoint keyed by entity type (weaker typing than per-entity routes).

## DEC-050: Core Stack / Signature Skills — `Skill.featured` (max 5) in the Hero and Skills Header
- **Date:** 2026-12-08
- **Context:** With 30+ skills, recruiters cannot tell which skills are the owner's strongest. The owner wants at most 5 top skills surfaced prominently.
- **Decision:**
  - **Data:** `Skill.featured Boolean @default(false)` (migration `20261208155719_add_skill_featured`). `SKILL_FEATURED_MAX = 5` in `@tara/contracts`; the API counts every featured skill of the owner (DRAFT included, so the Admin counter matches) and rejects create/update/bulk beyond the limit with `409 FEATURED_LIMIT_REACHED`. Bulk import also rejects more than 5 `featured: true` items in one batch. Order follows `sortOrder`.
  - **Admin:** ⭐ toggle on every skill card/row (locked when full), `CORE STACK n/5` counter in the Skills header, "Core Stack" switch in the skill form, `featured` field in the YAML template.
  - **Public:** `PublicCoreStack` renders the featured + PUBLISHED skills twice: `hero` (glowing "Core Stack" chips under the headline) and `strip` (one-line "Signature" readout beside the tier filter, `lg+` only so the Skills section keeps its one-screen height). Clicking a skill scrolls to `#skills`, resets the tier filter to All, and focuses its category in the HUD (`useSkillSpotlight`).
- **Rejected:** Reusing `proficiency = CORE` (too many CORE skills; order decided by sort, not by the owner); an ordered `Profile.topSkillIds` list (dangling IDs on delete/unpublish for little gain); a pinned "Core Stack" HUD screen (only visible once autoplay reaches it).


## DEC-051: Project Context, Team, Timeline, Personal Contributions & Demo Access Note
- **Date:** 2026-12-09
- **Context:** Project entries lacked facts recruiters (and the Stage 4 evidence mapper) need: when the project ran, whether it was personal, academic, company or freelance work, whether it was solo or a team effort, what the owner personally did in a team, and how to log in to a live demo that requires an account.
- **Decision:**
  - **Data:** `Project` gains `context ProjectContext @default(PERSONAL)` (new enum `PERSONAL | ACADEMIC | WORK | FREELANCE`), `organization String?` (school & course, company or client), `teamSize Int?` (1 or `null` = solo; no separate `isTeam` flag), `contributions String[]` (what the owner personally did, max 30), `startDate DateTime?`, `endDate DateTime?`, `isCurrent Boolean @default(false)`, `demoAccessNote String? @db.Text` (max 2000). Migration `20261209075940_add_project_context_timeline`; all new columns are nullable/defaulted so existing rows stay valid.
  - **Contracts/API:** `startDate` is required on create and import (and in the Admin form) but nullable in the DB/DTO for legacy rows; `endDate`/`isCurrent` follow the same rules as `WorkExperience` (`validateCurrentDateRange` + server-side merged check on `PATCH`). `contributions` NULL from pre-migration rows is mapped to `[]`.
  - **Demo access:** one free-text note (not structured username/password fields), shown publicly as plain text (`whitespace-pre-line`, never rendered as HTML/Markdown). The Admin form warns to use dedicated demo accounts only, never real credentials.
  - **Admin:** new form module "02. Context, Team & Timeline" (type, organization, start/end + In Progress, team size, role label switches to "Your Main Role in the Team" for teams, contributions one per line); demo note under Endpoints; preview card, list card and row show type · team · period with a "No timeline" warning for legacy rows. YAML import template/hints include every new field.
  - **Public:** `PublicProjectsFactGrid` (Timeline + duration, Type + organization, Team, My Role), `PublicProjectsContributions` and `PublicProjectsDemoAccess` on the Projects detail panel and `/projects/[slug]`; sections without data are hidden.
- **Rejected:** A `liveStatus` enum for dead demo links (remove the URL instead); relations from `Project` to `Education`/`WorkExperience` (scope creep; `organization` text is enough); structured demo-account lists (owner preferred one free-text note); a separate `outcomes` field (fits in contributions or the case study).

### DEC-052: Dual-Adapter `LLMProvider` Strategy — Google Gemini (Dev Free Tier) & OpenAI GPT-6 (Production)
- **Date:** 2026-12-10
- **Status:** Confirmed (Updated from 2026-12-09 OpenAI-only selection)
- **Decision:** Keep the single-provider-per-environment `LLMProvider` strategy (`getLlmProvider()` via `LLM_PROVIDER=gemini|openai` in `.env`), defaulting to **Google Gemini API (`gemini.adapter.ts` via `@google/genai`, `GEMINI_MODEL_FAST=gemini-3.5-flash-lite`, `GEMINI_MODEL_PRIMARY=gemini-3.8-flash`)** during Stage 4 development/learning on the free Google AI Studio tier, while keeping **OpenAI (`openai.adapter.ts`, `OPENAI_MODEL_FAST=gpt-6-luna`, `OPENAI_MODEL_PRIMARY=gpt-6.1-terra`)** ready for a one-line `.env` switch (`LLM_PROVIDER=openai`) in production.
- **Rationale:** Consumer subscriptions (Gemini Pro / ChatGPT Plus) do not cover developer API billing. Starting with Gemini Free Tier eliminates API cost while learning and building Stage 4, and the `LlmProvider` Strategy Pattern lets production switch to OpenAI GPT-6 (for strict data-privacy guarantees and GPT-6 structured outputs) without changing business logic or HTTP contracts.
- **Stage 8 / Future:** Plug in Claude or a Stage 8 Python FastAPI AI service behind the same `LlmProvider` interface.

## DEC-053: Hybrid Compact Profile Context (Option A) + Pre-Compiled AI Profile Digest on Publish (Option B)
- **Date:** 2026-12-10
- **Context:** Sending the full raw `profileSnapshotJson` (~23k chars / ~5,790 tokens for 52 skills + 3 projects) to the primary LLM on every JD compatibility run wastes input tokens and increases latency across multi-JD workflows, while full LLM summarization alone risks stripping specific technical proof or canonical UUID anchors (`sourceId`).
- **Decision:**
  - **Option A (Zero-Cost Deterministic Compact Formatter):** `formatCompactProfileContext` formats `ProfileSnapshot` into a dense, Markdown-noise-stripped text representation grouped by category while preserving **100% of canonical entity UUIDs** (`[id:<uuid>]` and `(<PROFICIENCY>|<uuid>)`) for evidence grounding.
  - **Option B (Pre-Compiled `ProfileAiDigest` on Published Changes):** Add `ProfileAiDigest` (`1:1` per `ownerId`, keyed by `profileSnapshotHash`, `digestSchemaVersion`, and `PROFILE_DIGEST_PROMPT_VERSION`) storing fast-tier distilled `bioFacts[]`, per-project `keyFacts[]` (validated against `validSourceIds`), `coreDomains[]`, and the resulting `compactPromptText`.
  - **Decoupled Publish Hook:** `apps/api/src/shared/events/portfolio-events.ts` emits `emitPortfolioPublishedChange(ownerId)` from `portfolio.admin.ts` only when `Profile` or `PUBLISHED` items change (`DRAFT`-only edits are ignored), triggering a `10s`-debounced, concurrent-coalesced background `refreshProfileDigest` via the fast-tier LLM (`timer.unref()`).
  - **Safe Fallback & Lossless Audit:** `resolveCompactProfileContext` serves `compactPromptText` when `FRESH`, or returns Option A immediately while scheduling a background digest build. `CompatibilityAnalysis.profileSnapshotJson` and `validSourceIds` always retain the full lossless snapshot. Admin endpoints `GET /api/v1/admin/career-ai/profile-digest` and `POST /api/v1/admin/career-ai/profile-digest/refresh` expose status, token savings, and manual rebuilds.
- **Rejected:** Replacing `profileSnapshotJson` with AI prose only (breaks deterministic `sourceId` UUID grounding and loses historical audit data); running the primary LLM synchronously on every CMS Save (wastes quota during rapid edits).

## DEC-054: Published Portfolio & Journal Insights (`/admin/insights`) — Deterministic Hybrid Analytics, Auto-Publish Assessment & Apache ECharts
- **Date:** 2026-12-11
- **Context:** The owner needs a dedicated CMS command center summarizing what their publicly published Portfolio and Journal currently convey, verifying whether declared skills are backed by real projects/work experiences, auditing profile completeness, and receiving honest recruiter-perspective evaluations that automatically refresh after each publish without conflating this human-facing report with `ProfileAiDigest` (`DEC-053`).
- **Decision:**
  - **Published-Only Scope (incl. Journal):** `published-snapshot.port.ts` queries strictly `PUBLISHED` Portfolio entities (`Profile`, `Skill`, `WorkExperience`, `Project`, `Education`, `Certification`) plus `JournalProfile` (when `isPublished = true`) and `PUBLISHED` `JournalPost` records, computing canonical SHA-256 `publishedSnapshotHash` and `evidenceLookup`. `journal.service.ts` now emits `emitPortfolioPublishedChange(ownerId)` alongside `portfolio.admin.ts`.
  - **Two-Tier Hybrid Architecture:**
    - *Tier 1 (0-token, real-time deterministic):* `deterministic-analyzer.ts` computes live inventory, skill ↔ project/experience cross-check (`provenSkills`, `unprovenSkills`, `unlistedTech` with canonical tech alias normalization), merged work experience duration, quantified achievement ratio, project context/proof completeness, certification expiry alerts, Journal cadence/topics, rule-based `auditChecklist` with CMS `fixPath`s, `completenessScore` (`0–100`), recent `PortfolioRevision` milestones, and recurring gaps across recent `CompatibilityAnalysis` runs.
    - *Tier 2 (LLM Audit + Versioned History):* `PortfolioAssessment` (`QUEUED`/`RUNNING`/`READY`/`FAILED`, append-only history per `ownerId`) stores grounded `PortfolioAssessmentAiReport` (`evidenceIds` verified against published UUIDs, `targetPath` sanitized, blended `overallScore = round(completenessScore * 0.4 + aiReadinessScore * 0.6)`), skipping LLM calls when `publishedSnapshotHash` + `schemaVersion` + `promptVersion` already match the latest `READY` row.
  - **Auto-Publish Scheduler Seam & SSE:** `InsightsJobScheduler` (`InMemoryInsightsScheduler`: `20s` debounce, single-flight coalescing, `rerunNeeded` follow-up, and per-owner `GET /api/v1/admin/insights/events` SSE stream) isolates scheduling mechanics so Stage 5 can drop in **Redis + BullMQ** without modifying domain logic.
  - **Data Visualization:** Adopted **Apache ECharts (`echarts` + `vue-echarts`)** rendered inside `<ClientOnly>` (`AdminInsightsEChartBox.vue`) for the skill domain Radar chart, project proof Bar chart, and historical readiness Line chart with reactive Light/Dark palette switching.
- **Rejected:** Extending `ProfileAiDigest` (1:1 machine prompt digest would lose historical checkpoints and mix prompt compression with human audit prose); introducing Redis/BullMQ immediately in Stage 4 (deferred to Stage 5 behind `InsightsJobScheduler`); blocking HTTP publish endpoints synchronously on primary LLM calls.

## DEC-055: Compatibility Scoring Engine 2.0 — Monotonic Scoring, Strict Evidence Binding & Self-Contained Reports
- **Date:** 2026-12-11
- **Context:** A post-`4.3` audit (reproduced with synthetic engine runs) found that scored output could be wrong or misleading: downgrading an unsupported `PREFERRED` claim raised the score (86 → 100) because optional `NOT_EVIDENCED` items left the denominator; administrative `APPLICATION_PROCESS` items marked `NOT_EVIDENCED` dropped a perfect score to 78; evidence emitted for one requirement could satisfy another; quotes were never checked against source text; LLM narratives (`shouldApply`, section 8 skill lists, roadmap) contradicted deterministic results; and the analysis cache plus Evidence Drawer joined old reports with a re-structured (re-numbered) `REQ-xx` set.
- **Decision (owner delegated the choice to the optimal option):**
  - `NOT_EVIDENCED` keeps `0` credit inside the denominator (`MANDATORY` full weight, `PREFERRED` half weight `0.2`); model-omitted requirements count the same way.
  - Deterministic category rules, strict per-requirement evidence binding, snippet grounding against the raw snapshot, collision-safe evidence re-keying, derived section 8 lists, roadmap sanitization, and a lower-only verdict cap (details in `docs/ai-design.md` §3.2.4).
  - Reports embed `requirementResults[]` + `scoringMeta` (optional in `CompatibilityReportSchema` for legacy rows; `schemaVersion` stays `1.0.0`). Migration `20261211091026_analysis_structured_jd_hash_and_engine_version` adds `CompatibilityAnalysis.structuredJdHash` + `scoringEngineVersion` (`SCORING_ENGINE_VERSION = '2.0.0'`), both added to the reuse key; `JobDescriptionDto.structuredJdHash` lets the UI flag outdated reports. `COMPATIBILITY_ANALYSIS_PROMPT_VERSION` → `v1.2.0`.
  - `DRAFT` portfolio items remain in the private Career AI snapshot (unlike published-only Insights) but are now counted in `scoringMeta.draftItemsIncluded` and surfaced as a warning.
  - API unit tests use Node's built-in `node:test` via `tsx --test` (`pnpm test`), with no new dependency; `tsconfig.build.json` excludes `*.test.ts` from `dist`.
- **Rejected:** Excluding optional `NOT_EVIDENCED` from the score (non-monotonic, rewards missing proof); trusting LLM `NOT_APPLICABLE` for evaluative requirements; embedding hashes only in `reportJson` (not indexable for cache lookups); switching Career AI to published-only snapshots now (would invalidate every cached analysis/digest and hide private-but-real experience).

## DEC-056: Grounded Tailored CV — Deterministic Fact Assembly + LLM Selection/Prose Only
- **Date:** 2026-12-11
- **Context:** Step `4.4` requires tailored CVs with zero fabricated employers, titles, dates, degrees, skills, or proficiency upgrades (`DEC-014`, `DEC-018`). Letting the LLM emit the full `CvContent` document and stripping invalid `sourceId`s afterwards still allows it to rewrite factual text attached to a valid ID (e.g. a different company name or upgraded proficiency under a real UUID).
- **Decision:**
  - The LLM returns a small internal `LlmTailoredCvDraft` (`headline`, `summary`, `tailoringNotes`, `targetedKeywords`, relevance-ordered `skillIds`, per-entity `include` + `tailoredBullets`); `cv-generator.ts` `assembleCvContent` copies every factual field (header contacts/links, company, role, period, location, project title/tech/url, degree, institution, certification name/issuer/date, skill name/category/proficiency) verbatim from the profile snapshot, isolates `EXPLORING` skills under `"Familiar / Exploring"`, orders `projects` by LLM relevance (included first) and `techStack` by JD/skill relevance, records `tailoringMeta`, and validates the result against `CvContentSchema`.
  - Unknown `sourceId`s are stripped; `headline` rejects unverified seniority inflation or ungrounded numbers; `summary` reverts to `profile.bioShort` if ungrounded numbers appear; bullets containing any number that does not literally appear in the same entity's non-date source text (preserving decimal precision like `1.5` while normalizing `OAuth 2.0` ↔ `OAuth2`) are dropped (deterministic anti-fabricated-metric guard), falling back to achievements/contributions and then `summary`.
  - CV facts come from the owner's **current** snapshot (not the analysis' frozen snapshot) so portfolio edits after an analysis are reflected; the selected (or latest) `CompatibilityAnalysis` report is used only as tailoring guidance.
  - `TAILORED_CV_PROMPT_VERSION = 'v1.1.0'` is independent of `CAREER_AI_PROMPT_VERSION` and enforces consistent English ATS output.
  - Owner edits via `PATCH /cvs/:versionId` are free-form text, allow re-adding any skill currently owned by the same user, and reject foreign IDs (`400 CV_SOURCE_ID_INVALID`); `DELETE /cvs/:versionId` deletes an unwanted version; `groundedSourceIds` is recomputed on save. Base Portfolio records are never mutated.
  - Version numbers are allocated in a short transaction (`MAX(versionNumber) + 1`) with up to 3 retries on `P2002`, plus `Idempotency-Key` replay (`200`).
- **Rejected:** LLM-authored full `CvContent` with post-hoc ID stripping only (cannot detect rewritten facts under valid IDs); reusing the analysis' frozen snapshot for facts (would resurrect outdated portfolio data); a structured `languages` table (out of scope — languages are entered per CV in the editor).

## DEC-057: Stage 4 Verification Tooling (Gated DB Tests, Eval Harness, URL Fetch Test Seam) & IPv6 SSRF Fix
- **Date:** 2026-12-11
- **Context:** Step `4.5` requires verifiable gates for security, concurrency, and LLM quality without adding dependencies or touching real owner data.
- **Decision:**
  - Unit suites stay on `node:test`; URL fetching is tested through an injected undici `MockAgent` (`extractTextFromJobUrl(url, { dispatcher, timeoutMs })`, test-only) while `validateTargetUrl` still runs on every hop; the DNS guard is exported as `ssrfGuardedLookup` and tested directly. PDF fixtures are generated in memory (no binaries).
  - DB integration suites (`*.integration.test.ts`) run only with `RUN_DB_TESTS=1` (`pnpm --filter api test:db`), create throwaway users, and cascade-delete them; `pnpm test` stays DB-free.
  - The LLM evaluation harness lives in `apps/api/src/eval/career-ai/` (typechecked, excluded from `tsconfig.build.json`) with a fictional golden profile and 12 benchmark JDs; results go to gitignored `apps/api/eval-results/`. Grounding is reported both after sanitization (system guarantee) and before it (model quality); latency is wall-clock including provider fallback.
  - **Security fix:** `validateTargetUrl` now strips IPv6 brackets (`[::1]` → `::1`) before `net.isIP`; previously bracketed IPv6 literals (incl. `[::ffff:127.0.0.1]`) bypassed both the IP check and the DNS-lookup guard (undici connects to IP literals without a lookup).
- **Rejected:** Vitest/Jest or supertest (new dependencies for little gain); mocking Prisma for concurrency tests (would not exercise the UNIQUE constraints); benchmarking on the owner's real portfolio (non-reproducible); committing a Playwright suite now (needs a seeded test DB and login fixture — deferred to Stage 5 CI).

## DEC-058: Redis + BullMQ Durable Background Queues & Public Caching Evaluation (Stage 5, Step `5.2`)
- **Date:** 2026-12-12
- **Context:** `InMemoryInsightsScheduler` (`DEC-054`) and `scheduleProfileDigestRefresh` (`DEC-053`) used in-memory `setTimeout` timers, losing pending debounced jobs on server restarts and lacking exponential backoff retries or dead-letter tracking for transient `429`/`503`/`504` LLM failures. At the same time, public Portfolio and Journal SSR/API endpoints already use `MemoryCache<T>`.
- **Decision (confirmed with owner):**
  - **Redis Infrastructure (`docker-compose.yml` & `env.ts`):** Added `redis:7-alpine` (`tara-redis`, port `127.0.0.1:6379`, `tara_redisdata` volume, `--appendonly yes`, `--maxmemory-policy noeviction` as required by BullMQ) and optional `REDIS_URL` (`redis://` or `rediss://`, redacted in Pino logs).
  - **Optional Fallback Mode:** When `REDIS_URL` is configured, `InsightsJobScheduler` uses `BullMQInsightsScheduler` (`tara-insights` queue) and `ProfileAiDigest` uses the `tara-profile-digest` BullMQ queue (with per-`ownerId` `deduplication: { id, reschedule: true, keepLastIfActive: true }`, `attempts: 4`, `5s` exponential backoff on transient `429`/`503`/`504`/network failures, `UnrecoverableError` fast-fail to dead-letter `failed` set for permanent errors, and graceful shutdown in `apps/api/src/index.ts`). When `REDIS_URL` is unset, both fall back seamlessly to the existing in-memory timers so DB-free unit tests and lightweight setups work without Redis.
  - **Public Caching Evaluation:** Retained `MemoryCache<T>` for Public Portfolio and Journal in V1. Because V1 runs as a single-instance Modular Monolith behind Nginx (`DEC-040`), in-process `MemoryCache<T>` serves cached public reads directly from Node RAM with instant synchronous invalidation on CMS mutations and zero Redis network hops. Redis-backed caching and shared Redis rate-limiter stores (`rate-limit-redis`) remain trivial follow-ups if TARA later scales horizontally across multiple API replicas.
- **Rejected:** Making `REDIS_URL` mandatory at boot (would break zero-infra unit test/CI ergonomics without benefit); replacing `MemoryCache<T>` with Redis in V1 single-instance deployment (adds network serialization overhead with no multi-node consistency benefit).

## DEC-059: Stage 5 Closeout — Initial V1 Launch on Gemini & Post-Launch Deferral of Paid OpenAI Benchmark
- **Date:** 2026-12-12
- **Context:** All engineering, security (`5.1`), Redis + BullMQ (`5.2`), automated testing & Playwright E2E (`5.3`), DB index/projection tuning & profiling (`5.4`), and Verification Gate (`5.5`) work in Stage 5 is complete and passing (`pnpm typecheck`, `pnpm build`, `pnpm test` 79/79, `test:db` 13/13, `test:e2e` 3/3). The remaining items in Step `5.0`—purchasing/configuring `OPENAI_API_KEY` to run `eval:career-ai --provider openai --runs 3` and locking a paid production provider—would delay shipping the live Portfolio site, while the owner's immediate priority is deploying the portfolio (`Stage 6`) for active job applications first.
- **Decision (confirmed with owner):**
  - Close **Stage 5** and proceed to **Stage 6 (Production Containerization, CI/CD & Cloud Deployment)** using **Google Gemini** (`LLM_PROVIDER=gemini`, `gemini-3.8-flash` primary with `52%` timeout cap falling back to `gemini-3.5-flash-lite`) for initial V1 launch.
  - Explicitly defer purchasing `OPENAI_API_KEY`, running the OpenAI comparison benchmark, resolving the `Gate 3a` (`±5` score stability) variance observed under `gemini-3.5-flash-lite` free-tier fallback (`docs/test-strategy.md` §3.1), and locking the long-term production `LLM_PROVIDER` until post-launch (`Stage 7+`, after the portfolio is live and ready for job applications).
  - The owner will complete manual AI output accuracy review against live portfolio content in the deployed Admin CMS.
- **Consequences:** Portfolio, Journal, Contact Inbox, and R2 Media deploy to production with zero blockers; Career AI remains fully functional on Gemini with a known `±5` score variance caveat when `gemini-3.8-flash` falls back to `gemini-3.5-flash-lite`, and switching to OpenAI later remains a zero-code-change `.env` swap (`LLM_PROVIDER=openai` + `OPENAI_API_KEY`) followed by `eval:career-ai --provider openai --runs 3`.

## DEC-060: Stage 6 Production Hosting, Domain/SSL, CI/CD & Backup Strategy
- **Date:** 2026-12-13
- **Context:** Confirming Stage 6 infrastructure choices (`_ai/tasks/stage-6.md` Step `6.0`) before authoring production Dockerfiles, Compose topology, Nginx proxy, CI/CD workflows, and database backup automation.
- **Decision (confirmed with owner):**
  - **Hosting:** Single Linux VPS on **Azure for Students** (`Standard_B2ats_v2`: 2 vCPUs, 1 GB RAM, initially `East Asia` `20.255.50.203`, Ubuntu 24.04 LTS x64, `64 GiB Premium_LRS P6`, `Delete OS disk/IP with VM`, Boot Diagnostics off) running `docker-compose.prod.yml` (`postgres`, `redis`, `api`, `web`, `nginx`). To protect the 1 GB RAM host, Docker images are **never built on the VPS**; instead, GitHub Actions builds and pushes images to **GHCR**, while the VPS enables a **2 GB SSD swapfile** and tuned PostgreSQL/Redis/Node memory limits. *(Updated 2026-12-13: migrated production VM to `tara-prod-v2` at `85.211.240.30` in a Gemini-supported Azure region after Hong Kong IP hit `400 User location is not supported for the API use`.)*
  - **Domain & SSL/TLS:** Started with a free **`*.duckdns.org`** subdomain (`thanhtra-tara.duckdns.org`) + **Let's Encrypt / Certbot** TLS certificates on the Same-Origin Nginx Reverse Proxy (`DEC-040`), keeping Nginx config easily swappable to a custom domain + Cloudflare DNS/R2 Custom Domain later. *(Updated 2026-12-14: cut over production to custom domain **`https://tara-thanhtra.id.vn`** via P.A Việt Nam + Cloudflare Free DNS [`DNS only`, `A` `@` → `85.211.240.30`] + Let's Encrypt TLS on Same-Origin Nginx, and deleted the temporary DuckDNS certificate.)*
  - **Storage, Mail & LLM:** Dedicated production Cloudflare R2 bucket **`tara-media-prod`** (CORS restricted to `https://tara-thanhtra.id.vn` after the 2026-12-14 cutover; `r2.dev` public URL initially until a custom domain is attached), live **Gmail SMTP** notifications (`DEC-046`), and **`LLM_PROVIDER=gemini`** (`DEC-059`).
  - **CI/CD Pipeline:** **GitHub Actions** runs automated CI (`pnpm typecheck`, `pnpm test`, `test:db` against Postgres/Redis service containers, `pnpm build`, `pnpm test:e2e`) on PRs and `main`, builds/pushes `tara-api` & `tara-web` images to **GHCR**, and deploys to the Azure VPS via SSH on manual trigger (`workflow_dispatch`) or release tags (`v*`) with `prisma migrate deploy` and `/health` verification. *(Updated 2026-12-14: switched auto-deploy trigger in `.github/workflows/deploy.yml` from `v*` tags to `push` on `main` ignoring `docs/**`, `_ai/**`, `*.md`, plus `workflow_dispatch`, serialized via `concurrency: deploy-production` with `cancel-in-progress: false`.)*
  - **Database Backup & Restore:** Daily cron `pg_dump` (gzipped `.sql.gz`) uploaded off-site to a dedicated private R2 bucket (**`tara-db-backups`**) with retention pruning and a verified restore drill.
- **Rejected:** PaaS free-tier split (`Render` + `Vercel` + `Neon`) due to 15-minute cold-start sleep, BullMQ polling exhausting Upstash 500k commands/month, and breaking `DEC-040` Same-Origin cookie topology; Oracle Cloud Always Free Singapore due to Ampere A1 capacity exhaustion and account friction.

## DEC-061: Evidence-Backed Operating Principles & `JournalPostKind` (`ARTICLE` vs `PRINCIPLE`)
- **Date:** 2026-12-14
- **Context:** Operating Principle cards on `/journal` (`JournalProfile.valuesJson`, `DEC-047`) were previously static statements (`code`, `title`, `description`) with no clickable proof or links to real projects and work experiences.
- **Decision (confirmed with owner):**
  - **Single `JournalPost` System with `JournalPostKind` (`ARTICLE` | `PRINCIPLE`):** Added `kind` (`@default(ARTICLE)`) on `JournalPost` instead of creating a separate blog entity/route. `ARTICLE` posts populate the `/journal` Articles feed; `PRINCIPLE` posts are excluded from the Articles feed and dedicated to backing Operating Principle cards, while remaining publicly readable at `/journal/[slug]` when `PUBLISHED` (cycling `nextPost` within the same `kind`).
  - **Structured Evidence Join Tables (`JournalPostProject`, `JournalPostExperience`):** Any `JournalPost` (`ARTICLE` or `PRINCIPLE`) can attach up to 12 `Project`s and 12 `WorkExperience`s with an optional `note` (`<= 300` chars) and `sortOrder`, using `onDelete: Cascade` FKs. Public reads filter attached evidences in SQL to `status: 'PUBLISHED'` only so `DRAFT` portfolio records never leak.
  - **Principle → Post Linking & Draft Privacy:** `JournalProfile.valuesJson` items accept an optional `postId`. Admin `PUT /api/v1/admin/journal/profile` verifies ownership of linked `postId`s (`404` otherwise); deleting a `JournalPost` clears matching `postId`s in `valuesJson` inside the same transaction. On `GET /api/v1/public/journal`, `linkedPost` (with `PUBLISHED`-only evidence counts) is hydrated only if the linked post is `PUBLISHED` — otherwise both `postId` and `linkedPost` are returned as `null`. `runPortfolioMutation` also invalidates `publicJournalCache` so portfolio edits immediately refresh `/journal` evidence counts.
- **Rejected:** A parallel `PrinciplePost` table and CMS tab (duplicates Markdown, R2 cover, revision, cache, and SEO infrastructure for ≤ 6 principles); embedding raw project URLs inside Markdown prose (breaks when project slugs/visibility change and prevents structured proof cards).

## DEC-062: Portfolio & Journal Insights Scoring Engine 2.0
- **Date:** 2026-12-14
- **Context:** An audit of `apps/api/src/modules/insights/` (`DEC-054` v1.0.0) identified six scoring flaws compared to `DEC-055`: (1) `insights.prompt.ts` lacked explicit 5-band anchor rubrics and seniority-relative calibration, (2) the LLM emitted `aiReadinessScore` and `journalThoughtLeadership.score` independently of the 5 `pillarAssessments`, allowing internal contradiction and ungrounded/inflated pillar scores, (3) `published-snapshot.port.ts` passed `Completeness Score: X/100` into the prompt (anchoring bias + double-counting against the 40/60 blend), (4) Journal posts lacked body excerpts and `DEC-061` `ARTICLE` vs `PRINCIPLE` + linked-evidence awareness, (5) Tier 1 deterministic rules awarded points for expired certifications, failed to strip version suffixes like `PostgreSQL 16`, used a `250`-char case-study threshold, and under-weighted Experience + Projects (`30%`), and (6) `isAssessmentFresh` did not key on a scoring engine version.
- **Decision:**
  - **Strict Draft Schema & Deterministic Synthesis (`LlmPortfolioAssessmentDraftSchema`):** Replaced direct LLM authorship of `aiReadinessScore` and `journalThoughtLeadership.score` with `LlmPortfolioAssessmentDraftSchema` (strict-JSON-Schema safe, zero optional fields). `buildGroundedInsightsReport()` enforces canonical 5-pillar completeness/deduplication (`SKILLS`, `EXPERIENCE`, `PROJECTS`, `CREDENTIALS`, `JOURNAL`), strips invalid UUIDs, enforces anti-inflation deterministic ceilings on empty/unproven/ungrounded pillars (and `<= 40` brand consistency when `profile === null`), synchronizes `journalThoughtLeadership.score` with the `JOURNAL` pillar, and computes `aiReadinessScore = round(sum(pillar * INSIGHTS_PILLAR_WEIGHTS[pillar]))` (`PROJECTS 30%`, `EXPERIENCE 25%`, `SKILLS 20%`, `JOURNAL 15%`, `CREDENTIALS 10%`).
  - **Rubric-Calibrated Prompt (`PORTFOLIO_INSIGHTS_PROMPT_VERSION = 'v2.0.0'`):** Added `DEC-029` prompt-injection framing, seniority-relative calibration, 5 anchor bands aligned to UI tiers (`90–100 TIER-S`, `75–89 TIER-A`, `55–74 TIER-B`, `30–54 TIER-C`, `0–29 Empty`), and per-pillar evaluation rules; removed `Completeness Score` from the prompt and included Journal `kind`, `contentWordCount`, `Body Excerpt`, `Linked Portfolio Proof`, and `1000`-char project case studies.
  - **Tier 1 Rebalancing & Versioned Cache (`INSIGHTS_SCORING_ENGINE_VERSION = '2.0.0'`):** Rebalanced Tier 1 weights to `Profile 15 / Skills 25 / Experience & Projects 40 / Credentials 8 / Journal 12`, excluded expired certifications from earning credential points, added trailing version-suffix stripping in `normalizeTechToken()`, raised `detailedCaseStudyCount` to `>= 500` chars, added `DEC-061` `articleCount` / `principlePostCount` / `evidenceBackedPostsCount` metrics, deduplicated recent Career AI cross-signals per `jobDescriptionId` (90-day window), and keyed `isAssessmentFresh` on `INSIGHTS_SCORING_ENGINE_VERSION` without any Prisma schema migration.
- **Rejected:** Adding new Prisma columns on `PortfolioAssessment` (unnecessary since `deterministicMetricsJson` and `aiReportJson` store `scoringEngineVersion` and `scoringMeta` cleanly while remaining backward-compatible with historical rows); letting the LLM self-report `aiReadinessScore` alongside pillar scores.

## DEC-063: External AI Context Handoff & Fact-Firewall CV YAML Round-Trip
- **Date:** 2026-12-14
- **Context:** While TARA's built-in LLM pipelines (`Career AI`, `ProfileAiDigest`, `PortfolioInsights`) handle single-shot structured evaluation and CV generation, the owner also wants a fast, trustworthy workflow to export clean context to external conversational AI tools (ChatGPT, Claude, Gemini web) for second opinions, interactive mock interviews, CV coaching, or portfolio audits — and to bring CV improvements back into CV Studio without manual line-by-line editing or risking factual hallucination.
- **Decision:**
  - **Tier 1 (Atomic Clean Copy) + Tier 2 (Composite "Copy for External AI" Handoff Modal):**
    - Added `GET /api/v1/admin/career-ai/profile-context?redactPii=true|false` (`ProfileContextQuerySchema`, `ProfileContextExportDtoSchema`) backed by `formatExternalProfileMarkdown` and `getExternalProfileContext` (zero LLM calls, zero DB migrations). Both `digest` (AI-compiled facts + `STALE`/`MISSING` status awareness) and `full` (untruncated `bioLong`, descriptions, achievements) Markdown variants omit all internal database UUIDs and strip emails/links/credential IDs when `redactPii=true`.
    - Added pure client-side formatters and preset bundle assembler in `apps/web/app/utils/external-ai-handoff.ts` (`formatJdForExternalAi`, `formatCompatibilityAnalysisForExternalAi`, `formatCvForExternalAi`, `formatInsightsForExternalAi`, `assembleExternalAiBundle`) plus shared `ExternalAiCopyModal.vue` wired into `/admin/career-ai`, `/admin/career-ai/jds/[id]`, `/admin/career-ai/cvs/[versionId]`, and `/admin/insights` alongside 1-click Tier 1 copy buttons (`Copy Digest`, `Copy JD`, `Copy Report`, `Quick Copy`).
  - **Tier 3 (Fact-Firewall CV YAML Round-Trip):**
    - Added `CvEditableYamlPatchSchema` (`.strict()`) in `@tara/contracts`, `serializeCvEditableYaml` / `parseAndApplyCvYamlPatch` (with automatic fenced ```` ```yaml ```` extraction) in `apps/web/app/utils/cv-yaml-roundtrip.ts`, and `CvYamlImportModal.vue` in CV Studio.
    - Enforces a strict client-side Fact Firewall: external AI / pasted YAML may only modify `headline`, `summary`, `skills` grouping/selection (strictly restricted to skills already present in the CV or owner's portfolio), `included` flags, `tailoredBullets`, `highlights`, and `languages`, keyed by deterministic anchors (`exp-1`, `proj-1`, `edu-1`, `cert-1`). Locked facts (`header.fullName/email/location/links`, `sourceId`, `company`, `role`, `period`, `title`, `techStack`, `url`, `institution`, `degree`, `cert.name/issuer/date`) cannot be modified or forged.
- **Rejected:** Adding server-side prompt-bundle persistence or new Prisma tables (unnecessary since JD, Compatibility Report, CV, and Insights data are already hydrated on the active Admin route and `GET /profile-context` provides the clean Profile Markdown cleanly on demand); allowing external AI YAML to edit factual fields such as employer names, dates, or unverified skills.

## DEC-064: Strict Compatibility Scoring Engine 3.0 — Evidence Strength, Score Ceilings & Raw-Text Evaluation
- **Date:** 2026-12-14
- **Context:** An audit of four stored analyses (scores 90–94, all `STRONG_YES`) showed inflated, overconfident reports: evidence was checked for existence but not relevance (a "Figma" quote could prove OOP), missing mandatory skills still scored 76, "less than 2 years of experience" alone earned 25% of the score, unproven alternatives (Java, Kotlin, Swift) were listed as matched skills, all tracks of a multi-track JD were scored, AI-digest wording could pose as evidence, and confidence measured only missing evidence. The owner asked for the gaps to be fixed and the scoring to be tightened.
- **Decision:**
  - `SCORING_ENGINE_VERSION = '3.0.0'` adds deterministic evidence-strength rules that can only lower a model status, best-track selection, category mass, score ceilings by confidence and missing mandatory requirements, and rebuilt prose after corrections (`docs/ai-design.md` §3.2.5). "Less than N years" gates are the single exception: they are computed from recorded dates and never scored.
  - JD structuring (`CAREER_AI_PROMPT_VERSION = 'v1.3.0'`) splits compound requirements and emits `anyOfKeywords`, `track`, and `isEntryCondition`. The fields are optional in `StructuredRequirementSchema` (stored rows stay valid) and required in `LlmStructuredJdSchema`. No database migration.
  - `COMPATIBILITY_ANALYSIS_PROMPT_VERSION = 'v1.4.0'` and `TAILORED_CV_PROMPT_VERSION = 'v1.2.0'` add skeptical scoring rules, neutral wording, and non-repeating bullets. CV bullets naming technologies absent from their source entity are dropped.
  - **Supersedes part of `DEC-053`:** evaluation uses raw portfolio text instead of `ProfileAiDigest`. The digest remains for the external handoff (`DEC-063`).
  - The shared vocabulary `apps/api/src/shared/tech/tech-terms.ts` replaces exact-name skill matching in Insights (`INSIGHTS_SCORING_ENGINE_VERSION = '2.2.0'`).
  - The eval harness gains human-labelled requirement statuses (gate 3d), enforced score bands (gate 3c), and a multi-track JD.
- **Consequences:** Scores are lower and not comparable with earlier engines. Cached analyses are not reused, so each JD must be re-analyzed. Input tokens per analysis rise because case studies are no longer cut at 700 characters.
- **Rejected:** Requiring strictly verbatim quotes (drops legitimate quotes that combine role, company, and dates); a second LLM pass as judge (more cost and latency, same failure mode); lowering all scores by a constant (hides the cause).

## DEC-065: Hybrid LLM Routing — OpenAI for Judgement, Gemini for JD Extraction, Two-Way Fallback
- **Date:** 2026-12-19
- **Context:** With `LLM_PROVIDER=gemini`, `gemini-3.8-flash` was cut off after 17 s, so almost every analysis ran on `gemini-3.5-flash-lite`. The owner added an `OPENAI_API_KEY` and asked for the best option, with cost not a concern. Measurements are in `docs/test-strategy.md` §3.2.
- **Decision (confirmed with owner):**
  - Add `LLM_PROVIDER=hybrid`. `HybridLlmProvider` routes on the new required `LlmStructuredRequest.task`: `JD_STRUCTURING` goes to `gemini-3.5-flash-lite`; `COMPATIBILITY_ANALYSIS`, `TAILORED_CV`, and `PORTFOLIO_INSIGHTS` go to `gpt-6.1-terra`; `PROFILE_DIGEST` goes to `gpt-6-luna`.
  - Any `LLM_*` error falls back to the other provider and sets `usage.fallbackFromModel`, so a fallback analysis keeps its report warning and score cap. Gemini always uses its fast model in hybrid mode.
  - The OpenAI adapter omits `temperature` and sends `reasoning_effort: 'low'` for non-GPT-4 models, adds 4,096 tokens of headroom for reasoning, maps quota/outage errors to `LLM_RATE_LIMITED`/`LLM_OVERLOADED`, and applies one `OPENAI_TIMEOUT_MS` deadline (default raised from 20 s to 80 s) to the whole request, so a fallback still fits the 120 s Nginx limit.
  - The latency gate moves from P95 `<= 25s` to `<= 60s`.
- **Consequences:** Supersedes `DEC-059` (launch on Gemini) and the single-provider rule in `DEC-052`. An analysis takes about 15-45 s and costs about $0.02-0.03. Portfolio data goes to OpenAI and, on fallback, to Google. Scores from different models are not comparable; existing JDs need a forced re-analysis. Gate 3a still fails on some JDs.
- **Rejected:** A longer timeout for `gemini-3.8-flash` (2 of 6 calls still timed out at 110 s); `gpt-6.2-sol` (twice the price, nearly identical scores); averaging two models per JD (more cost, and it mixes two scoring scales).

## DEC-066: Return Production to Gemini Only & Second Egress IP
- **Date:** 2026-12-19
- **Context:** On the owner's real profile, `gpt-6.1-terra` scored too strictly: the same JD and snapshot scored 78 with `gemini-3.5-flash-lite` and 52 with `terra`, which rated clearly proven items (a web project, Vue/TypeScript) as partial. The `DEC-065` benchmark used only the fictional golden profile and missed this. Separately, Google began rejecting Gemini calls from `85.211.240.30` (`400 User location is not supported`) at some point between 2026-12-14 and 2026-12-19, although the VM is in Malaysia, a supported country.
- **Decision (confirmed with owner):**
  - Production runs `LLM_PROVIDER=gemini`. The `hybrid` and `openai` modes stay in the code, unused. Supersedes the production choice in `DEC-065`.
  - The VM keeps two public IPs: `85.211.240.30` (`172.16.0.4`, `ipconfig1`) and `85.211.246.122` (`172.16.0.5`, `ipconfig-test`). Both serve the site; DNS points to the second one. Containers leave through the second one via `/etc/tara-egress.nft` and `tara-egress.service`; `/etc/netplan/60-tara-second-ip.yaml` keeps its address after a reboot.
- **Consequences:** Deleting `ipconfig-test` or `tara-ip-test` in Azure takes the site offline (DNS) and breaks container egress. Undo the egress rule with `sudo systemctl disable --now tara-egress`. Google may misclassify the new IP later too. A server reboot has not been tested.

## DEC-067: Stage 7 Observability Tooling & Trace Privacy
- **Date:** 2026-12-19
- **Context:** Stage 7 needs outage alerts, error tracking, and LLM tracing on a 1 GB RAM VM, while CVs and JDs contain personal data.
- **Decision (confirmed with owner):**
  - **LLM tracing:** Langfuse Cloud.
  - **Trace content:** production sends metadata only (task, model, prompt version, tokens, latency, cost, fallback, error code, record ID). Full prompts and outputs are sent only for eval runs on the fictional golden profile.
  - **Uptime and cron jobs:** Better Stack (free plan: 10 monitors and heartbeats combined), outside the VM, with email alerts.
  - **Errors:** Sentry on `apps/api` first, with personal data collection off; `apps/web` only if memory allows.
- **Consequences:** Inspecting the content of a production result means opening its record in TARA. Sentry (Developer plan) and Langfuse (Hobby plan) accounts use the EU data region.
- **Rejected:** Self-hosted Langfuse (too heavy for the VM); full or redacted production content in traces (privacy risk); email-only error alerts (no grouping or history).

## DEC-068: Tailored CVs Are Written From Citable Facts
- **Date:** 2026-12-21
- **Context:** The owner found tailored CVs generic. A real DevOps CV also overstated their work: it took "system monitoring" from the JD and presented a team's microservices architecture as theirs. The model saw whole project descriptions, and the server checked only numbers and technology names. The owner selects content in TARA and designs the final CV in Canva.
- **Decision (confirmed with owner):**
  - Each bullet must cite numbered facts from its own entity. For team projects, only the owner's recorded contributions are citable.
  - At most 3 projects with 2–3 bullets each; results and numbers first; headline, summary, and skill order follow the target role; generic phrases are removed.
  - CV Studio shows the source of every generated bullet and can copy each section as plain text.
- **Consequences:** Extends `DEC-056`. A CV can only be as strong as the recorded contributions, so missing work must be added to the portfolio. The claim check is a word list: it catches common JD claims, not every exaggeration, so the owner still reviews each bullet. CVs generated before prompt `v2.0.0` show no sources.
