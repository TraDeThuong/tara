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
