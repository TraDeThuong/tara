# Stage 1 — Product Spec, System Architecture & Data Modeling (`Done`)

**Goal:** Lock down MVP requirements, Modular Monolith boundaries, authentication/validation strategy, LLM abstraction design, and PostgreSQL + Prisma data model before writing feature code in Stage 2.

- [x] **1.1 Product Spec — Personal Portfolio & Admin CMS**
  - [x] Confirm public portfolio sections & content fields (Profile/Bio, Skills with `CORE`/`PROFICIENT`/`EXPLORING`, Work Experience, Projects + optional YouTube/Vimeo video demo, Education, Certifications; English-first & i18n-ready)
  - [x] Confirm Contact Form persistence & Admin Inbox (no CRM/live chat in V1)
  - [x] Confirm `DRAFT` / `PUBLISHED` lifecycle enforced at backend for public APIs
  - [x] Confirm Cloudflare R2 media storage via Presigned URLs, `MediaAsset` metadata entity, and `StorageProvider` abstraction
  - [x] Confirm single-owner V1 mode with multi-user SaaS-ready `ownerId` scoping across entities
  - [x] Update `docs/product-spec.md`, `docs/architecture.md`, and `docs/decisions.md` (`DEC-007`–`DEC-011`)
- [x] **1.2 Product Spec — AI Career Assistant (Product Spec V1 Complete)**
  - [x] Confirm Option B JD Ingestion (Paste, text-based PDF extraction, SSRF-safe URL fetch + explicit paste fallback; no OCR or headless scraper in V1)
  - [x] Confirm Deep Evidence-Mapped Compatibility Analysis (0–100 score, component scores, matched/partial/missing skills, experience/project/education/cert/language match, 4-state clarity, zero fabrication, fair non-penalizing scoring)
  - [x] Confirm Pragmatic Structured Tailored CV (2 curated ATS templates, form-based live edit & preview, new version per regeneration, Browser Print-to-PDF `@media print` & Copy Markdown in V1; DOCX deferred to v1.1; zero base-profile mutation)
  - [x] Confirm single primary LLM provider in V1 via backend env vars (`LLMProvider` abstraction, no UI switcher in V1)
  - [x] Update `docs/product-spec.md`, `docs/architecture.md`, `docs/data-model.md` (draft entity inventory), `docs/decisions.md` (`DEC-012`–`DEC-015`), `_ai/journey.md`, and `AGENTS.md`
- [x] **1.3 System Architecture — `apps/api` Modular Monolith, Storage & Validation Strategy**
  - [x] Design clean domain module boundaries (`auth`, `portfolio`, `media`, `contact`, `career-ai`, `shared`) with `ownerId` scoping and future Python AI Service extraction seam
  - [x] Finalize `StorageProvider` details (Upload-on-Save `PENDING` -> `ATTACHED`, `R2_PUBLIC_BASE_URL`, CORS) & pragmatic `defaultLocale` i18n extensibility
  - [x] Confirm `Zod` validation & standardized `{ data }` / `{ error: { code, message, details } }` envelope, plus `/api/v1/public/*` vs `/api/v1/admin/*` route split
  - [x] Update `docs/architecture.md`, `docs/decisions.md` (`DEC-016`–`DEC-019`), and record `_learning/stage-1/01-modular-monolith-and-api-design.md`
- [x] **1.4 Authentication & Security Design**
  - [x] Confirm DB-backed Opaque `HttpOnly` Cookie Session (`Session` table storing SHA-256 token hash) + seeded Email/Password `User` model for single-owner V1 & future SaaS readiness
  - [x] Confirm `node:crypto` `scrypt` + `timingSafeEqual` password hashing, `ownerId` backend authorization guard, strict CORS + `SameSite=Lax`/Origin CSRF defense, and zone-based rate limiting
  - [x] Update `docs/architecture.md`, `docs/data-model.md`, `docs/decisions.md` (`DEC-020`–`DEC-021`), and record `_learning/stage-1/02-auth-and-security-design.md`
- [x] **1.5 LLM Provider & AI Contracts Design**
  - [x] Set **OpenAI** (`gpt-4o-mini` / `gpt-4.1` via `.env`) as provisional primary V1 candidate pending Stage 4 benchmark against Gemini/Claude using the V1 Evaluation Dataset (`DEC-022` updated)
  - [x] Design `LLMProvider` Strategy interface (`generateStructured<T>` + token/latency metadata), strict Zod `StructuredJd`, `CompatibilityReport` (18 sections), and `CvContent` schemas, ID Grounding verification, Prompt Injection delimiters (`DEC-029`), and Deterministic Hybrid Scoring (`DEC-023`)
  - [x] Update `docs/architecture.md`, create `docs/ai-design.md` & `docs/test-strategy.md`, update `docs/decisions.md`, and record `_learning/stage-1/03-llm-abstraction-and-structured-output.md`
- [x] **1.6 Data Modeling & API Specification Audit** *(Design documentation only — no Prisma schema file or migrations created until Stage 2)*
  - [x] Audit and refine all 15 entities (`User`, `Session`, Portfolio/CMS + append-only `PortfolioRevision`, `MediaAsset`, `ContactMessage`, `JobDescription` with processing status/metadata/structured requirements, `CompatibilityAnalysis` with immutable `profileSnapshotJson`, `TailoredCvVersion` with `idempotencyKey`)
  - [x] Document full REST contracts in `docs/api-spec.md`, transaction boundaries, race-condition safety, and transient in-memory PDF extraction (separate from `MediaAsset`, `DEC-027`)
  - [x] Finalize `docs/data-model.md`, update `docs/decisions.md` (`DEC-024`–`DEC-030`), and record `_learning/stage-1/04-postgresql-prisma-data-modeling.md` + `_learning/stage-1/05-jd-ingestion-security-and-ai-eval.md`
- [x] **1.7 Stage 1 Exit Review & Handoff**
  - [x] Confirm owner approval on remaining audit decisions (provisional OpenAI + Stage 4 benchmark, transient PDF extraction vs private storage, `NOT_EVIDENCED` mandatory policy & `profileSnapshotJson`)
  - [x] Verify consistency across `docs/product-spec.md`, `docs/architecture.md`, `docs/data-model.md`, `docs/api-spec.md`, `docs/ai-design.md`, `docs/test-strategy.md`, and `docs/decisions.md`
  - [x] Mark Stage 1 `Done` in `_ai/journey.md` (Stage 2 `Next`) and update `_ai/handoff.md`
