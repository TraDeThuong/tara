# Stage 4 — AI Career Assistant (`In Progress`)

**Goal:** Integrate `LLMProvider` (`gemini.adapter.ts` for free-tier dev & `openai.adapter.ts` ready for production via `LLM_PROVIDER`) into `apps/api` (`modules/career-ai`) and build the Admin Career AI workspace in `apps/web` to power end-to-end JD Ingestion (Paste / PDF / URL), Eager JD Structuring, Deterministic Hybrid Compatibility Analysis (18-section evidence-mapped report), and Multi-Version Tailored CV generation & export (2 ATS templates, Print-to-PDF & Markdown) without mutating base Portfolio data.

**Confirmed Decisions:** `DEC-022`, `DEC-023`, `DEC-026`, `DEC-029`, `DEC-039`, `DEC-042`, `DEC-052` (Google Gemini Free Tier default via `LLM_PROVIDER=gemini`, OpenAI GPT-6 adapter ready via `LLM_PROVIDER=openai`, API keys backend-only, no Google Colab needed in V1), `DEC-053` (Hybrid Compact Profile Context Option A + Pre-Compiled `ProfileAiDigest` on Publish Option B).

---

- [x] **4.0 Stage 4 Foundation, Shared Contracts, Env & `LLMProvider` (`DEC-052`)**
  - [x] **Shared Career AI Contracts (`packages/contracts/src/career-ai.ts`):**
    - [x] Define JD DTOs & schemas (`CreatePasteJdBodySchema`, `FetchUrlJdBodySchema`, `UpdateJdBodySchema`, `JdListQuerySchema`, `JobDescriptionDtoSchema`)
    - [x] Define `StructuredJdSchema` (traceable `reqId`, categories, `MANDATORY`/`PREFERRED`, `EXPLICIT`/`INFERRED` origin)
    - [x] Define `LlmCompatibilityAssessmentSchema` (canonical `requirementEvaluations[]`, concise narratives, roadmap, `evidenceMap`) & full 18-section `CompatibilityReportSchema` (`schemaVersion: "1.0.0"`)
    - [x] Define `CvContentSchema` (`schemaVersion: "1.0.0"`), `GenerateCvBodySchema`, `UpdateCvBodySchema`, `ExportCvEventBodySchema`, and re-export from `packages/contracts/src/index.ts`
  - [x] **BE Packages & Env Config (`apps/api`):**
    - [x] Install `openai`, `@google/genai`, `pdf-parse`, `multer`, `undici`, and `cheerio` (plus `@types/multer`) in `apps/api`
    - [x] Add `LLM_PROVIDER` (`gemini`|`openai`), `GEMINI_*`, `OPENAI_*` (`gpt-6-luna` / `gpt-6.1-terra`), `isGeminiConfigured()`, `isOpenAiConfigured()`, and `isLlmConfigured()` to `apps/api/src/shared/config/env.ts`, `.env.example`, and pino redaction paths
    - [x] Add `careerAiLimiter` in `apps/api/src/shared/middleware/rate-limiters.ts`
  - [x] **`LLMProvider` Abstraction, Adapters & Factory (`apps/api/src/modules/career-ai/llm/`):**
    - [x] Create `llm-provider.interface.ts` (`generateStructured<T>(input)` returning `{ data, usage: { provider, model, promptVersion, inputTokens, outputTokens, latencyMs, estimatedCostUsd } }`) and shared `llm-utils.ts`
    - [x] Implement `gemini.adapter.ts` (`@google/genai`, `responseJsonSchema`, `abortSignal` timeout, 1 repair retry) + `openai.adapter.ts` (strict `json_schema`, `AbortController`, 1 repair retry, GPT-6 pricing) + `llm-provider.factory.ts` (`getLlmProvider()`)
    - [x] Create `prompt-registry.ts` (versioned prompts `v1.0.0` with `<untrusted_jd_content>` delimiters and zero tool-calling, `DEC-029`)

- [x] **4.1 Vertical Slice 1 — Unified JD Ingestion Pipeline (Paste, PDF, URL + Review/Edit)**
  - [x] **Ingestion Primitives (`apps/api/src/modules/career-ai/ingestion/`):**
    - [x] `jd-normalizer.ts`: whitespace cleanup, max 25k char validation, SHA-256 `contentHash`
    - [x] `jd-quality-checker.ts`: heuristics for min length (`< 150` chars), boilerplate ratio, garbled-font detection (`qualityWarnings[]`)
    - [x] `pdf-extractor.ts`: verify `Content-Type`, `%PDF-` magic bytes, `<= 5MB` cap, multi-page text extraction (`pdf-parse` v2 `PDFParse`), return `PDF_NO_TEXT_LAYER` / `INVALID_PDF_SIGNATURE` / `PDF_EXTRACTION_FAILED` cleanly
    - [x] `url-fetcher.ts`: lookup-level SSRF guard via custom `undici.Agent` (`DEC-042`, blocking loopback, private, link-local, metadata, IPv6 ULA, IPv4-mapped IPv6, max 3 redirects, `8s` timeout, `2MB` cap), HTML script/style stripping, anti-bot (`URL_BLOCKED`) & empty SPA (`URL_JS_REQUIRED`) detection
  - [x] **JD CRUD & Ingestion Routes (`apps/api/src/modules/career-ai/`):**
    - [x] Implement `POST /api/v1/admin/career-ai/jds` (Paste), `POST /jds/upload-pdf`, `POST /jds/fetch-url`, `GET /jds`, `GET /jds/:id`, `PATCH /jds/:id`, `DELETE /jds/:id` with `requireAuth`, `csrfOriginCheck`, and `ownerId` scoping
    - [x] Register all JD endpoints in `career-ai.openapi.ts`
  - [x] **Admin Career AI Workspace — JD List & Ingestion UI (`apps/web`):**
    - [x] Unlock `Career AI` in `useAdminNav.ts` and create `apps/web/app/composables/useCareerAi.ts`
    - [x] Build `/admin/career-ai/index.vue` (JD list + Paste / PDF Upload / URL Fetch tabs with clear error & manual paste fallback) and `/admin/career-ai/jds/[id].vue` (`NEEDS_REVIEW` editor to review/edit `normalizedText` & metadata and confirm `READY`)

- [x] **4.2 Vertical Slice 2 — Eager JD Structuring & Profile Snapshot Port**
  - [x] **Profile Snapshot Port (`apps/api/src/modules/career-ai/analysis/profile-snapshot.port.ts`):**
    - [x] Read-only boundary reading the owner's `Profile`, `Skill`, `WorkExperience`, `Project`, `Education`, and `Certification` records with canonical UUIDs and computing deterministic `profileSnapshotHash`
  - [x] **Eager JD Structurer (`apps/api/src/modules/career-ai/analysis/jd-structurer.ts`):**
    - [x] Parse `normalizedText` into `StructuredJdSchema` (`REQ-01..NN`), enforcing that `INFERRED` requirements are never elevated to `MANDATORY`
    - [x] Cache `structuredRequirementsJson` by `contentHash` on `JobDescription` (with structuring token/cost telemetry) on `confirmReady: true` or `POST /jds/:id/structure`; invalidate when `normalizedText` changes
    - [x] Register `POST /api/v1/admin/career-ai/jds/:id/structure` in OpenAPI

- [x] **4.3 Vertical Slice 3 — Deterministic Hybrid Scoring, 18-Section Compatibility Report & SSE Progress**
  - [x] **Hybrid Compatibility Engine (`apps/api/src/modules/career-ai/analysis/compatibility-engine.ts`):**
    - [x] Execute single LLM pass (`LlmCompatibilityAssessmentSchema`) **outside** `prisma.$transaction`, using `profileSnapshotJson` and `<untrusted_jd_content>` delimiters
    - [x] Verify all `evidenceIds` / `sourceId` references against `profileSnapshotJson` (strip/flag any fabricated IDs)
    - [x] Compute deterministic scores in TypeScript: `MATCHED` (`1.0`), `PARTIALLY_MATCHED` (`0.5`), `NOT_EVIDENCED` (`0.0` for mandatory + `insufficientDataWarnings`), `NOT_MET` (`0.0`), `NOT_APPLICABLE` (excluded); category weights (`35/25/20/10/10`) with dynamic re-normalization; `MANDATORY` (`1.0`) vs `PREFERRED` (`0.4`) multipliers
    - [x] Deterministically derive sections `2`, `3`, `4`, `5`, `6`, `18` and validate complete 18-section `CompatibilityReportSchema` before short `<50ms` DB persistence (`idempotencyKey` deduplication)
  - [x] **Analysis Endpoints & Optional SSE (`apps/api/src/modules/career-ai/`):**
    - [x] Implement `POST /jds/:id/analyze` (supporting `Idempotency-Key` and optional `Accept: text/event-stream` progress events: `structuring` → `evaluating` → `scoring` → `done`), `GET /jds/:id/analyses`, `GET /analyses/:analysisId`
    - [x] Register in OpenAPI (`careerAiLimiter` on `POST /analyze`)
  - [x] **Compatibility Report UI (`apps/web`):**
    - [x] Add `Analyze Compatibility` flow (with SSE progress indicator) and 18-section interactive Compatibility Report view + Evidence Grounding Drawer + Skill Development Roadmap on `/admin/career-ai/jds/[id].vue`
  - [x] **Compact Profile Context, Pre-Compiled Digest & Gemini Fallback (`DEC-053`):**
    - [x] Add Option A deterministic compact UUID-anchored formatter (`profile-prompt-formatter.ts`) + Option B `ProfileAiDigest` table (`20261210111022_add_profile_ai_digest`), decoupled `portfolio-events.ts` (`10s` debounced auto-refresh on published portfolio mutations), `GET /profile-digest`, `POST /profile-digest/refresh`, and `ProfileDigestCard.vue` on `/admin/career-ai`
    - [x] Add resilient Gemini primary→fast model fallback (`503 LLM_OVERLOADED` / `429 LLM_RATE_LIMITED` / `504 LLM_TIMEOUT`) in `gemini.adapter.ts`

- [x] **4.3.1 Portfolio & Journal Insights (`/admin/insights`, `DEC-054`)**
  - [x] **Schema & Contracts:** Added `PortfolioAssessmentStatus` + `PortfolioAssessment` model (`20261211084426_add_portfolio_assessment`) and `packages/contracts/src/insights.ts` (`PortfolioInsightsDeterministicSchema`, `PortfolioAssessmentAiReportSchema`, overview/history/SSE DTOs)
  - [x] **Backend `insights` Module & Publish Events:** Hooked `emitPortfolioPublishedChange(ownerId)` into `journal.service.ts` alongside `portfolio.admin.ts`; implemented `published-snapshot.port.ts` (strictly `PUBLISHED` Portfolio + Journal), `deterministic-analyzer.ts` (skill alias matching, interval merging, quantified achievements, project proof metrics, credential expiry alerts, audit checklist, Career AI cross-signals), `insights.prompt.ts`, `insights.service.ts`, `insights-scheduler.ts` (`InsightsJobScheduler` seam with `20s` debounce + single-flight coalescing), `insights.routes.ts` (`/api/v1/admin/insights`, `/history`, `/assessments/:assessmentId`, `/events` SSE, `/refresh`), and OpenAPI registration
  - [x] **Admin Insights UI & Apache ECharts (`apps/web`):** Installed `echarts` + `vue-echarts`, added `Portfolio Insights` (`/admin/insights`) to `useAdminNav.ts` & `MobileNav.vue`, created `useInsights.ts`, `components/admin/insights/{EChartBox,EvidenceDrawer,ReadinessHeader,PositioningCard,SkillEvidenceMatrix,DepthAnalyticsGrid,JournalImpactCard,ActionPlanAndHistory}.vue`, and `pages/admin/insights.vue`

- [x] **4.3.2 Compatibility Scoring Engine 2.0 — Audit Hardening (`DEC-055`)**
  - [x] Monotonic `NOT_EVIDENCED` weighting (`MANDATORY` 1.0, `PREFERRED` 0.2) so downgrades/omissions never raise scores
  - [x] Category rules (`APPLICATION_PROCESS`/`JOB_OVERVIEW` → N/A, `ELIGIBILITY_LOCATION` unscored blocker, evaluative N/A → `NOT_EVIDENCED`)
  - [x] Strict per-requirement evidence binding, raw-snapshot snippet grounding, duplicate `evidenceId` re-keying
  - [x] Deterministic section 8 skill lists, roadmap sanitization, lower-only verdict cap with `scoringMeta.modelVerdict`
  - [x] Self-contained `requirementResults[]` + `scoringMeta`; `structuredJdHash` + `scoringEngineVersion` columns in the cache key; outdated-report banner & analysis-scoped Evidence Drawer
  - [x] Formatter `EXPERIENCE TOTAL` + `EXPIRED` tags; prompt `v1.2.0`; `pnpm test` (`node:test`) with 14 engine cases

- [ ] **4.4 Vertical Slice 4 — Multi-Version Tailored CV Generator, Editor & Print/Markdown Export**
  - [ ] **CV Backend (`apps/api/src/modules/career-ai/cv/`):**
    - [ ] `cv-generator.ts`: generate grounded `CvContentSchema` from `profileSnapshotJson` + JD + `CompatibilityAnalysis` (`groundedSourceIds` verified against snapshot; zero fabricated employers/skills/proficiency upgrades)
    - [ ] `cv-version.service.ts`: atomic monotonic `versionNumber` allocation (`UNIQUE(jobDescriptionId, versionNumber)`), `Idempotency-Key` support, `PATCH /cvs/:versionId` edits (never mutating base `Profile`)
    - [ ] `cv-markdown.formatter.ts`: deterministic Markdown formatter for Copy/Download
    - [ ] Implement `POST /jds/:id/cvs/generate`, `GET /jds/:id/cvs`, `GET /cvs/:versionId`, `PATCH /cvs/:versionId`, `POST /cvs/:versionId/export-event` (`PRINT_PDF` | `MARKDOWN`), and register in OpenAPI
  - [ ] **CV Studio & Print UI (`apps/web`):**
    - [ ] Build `/admin/career-ai/cvs/[versionId].vue` (split form-based editor + live preview, version switcher, template switcher between `classic-ats` and `modern-clean`, Copy/Download Markdown)
    - [ ] Build pure-Tailwind ATS print view using portal-free `apps/web/app/layouts/print.vue` (`@media print` rules hiding Admin chrome, verified no horizontal overflow)

- [ ] **4.5 Stage 4 AI Evaluation Dataset, Security Verification & Learning Notes**
  - [ ] **Unit & Security Verification:**
    - [ ] Test deterministic hybrid scoring math, Zod schemas, evidence-grounding stripper, JD normalizer/quality checker, Markdown formatter
    - [ ] Test PDF fixtures (valid, scanned `PDF_NO_TEXT_LAYER`, forged magic bytes `415`, `>5MB` `413`), SSRF matrix (`127.0.0.1`, `10.0.0.1`, `169.254.169.254`, private redirects), and `Idempotency-Key` / concurrent `versionNumber`
  - [ ] **V1 Evaluation Dataset (`docs/test-strategy.md`):**
    - [ ] Run benchmark JDs (including prompt-injection adversarial JDs) against OpenAI (`OPENAI_MODEL_FAST` vs `OPENAI_MODEL_PRIMARY`) and verify acceptance gates (100% schema validity, 0% fabricated `sourceId`s, score variance `<= ±5`, P95 `<= 25s`), locking final model choices
  - [ ] **Workspace & E2E Check:**
    - [ ] Run `pnpm typecheck`, `pnpm build`, and Playwright E2E walkthrough of the full Career AI flow
  - [ ] **Learning Notes (`_learning/stage-4/`):**
    - [ ] Record structured Vietnamese learning notes covering LLM Structured Outputs & Prompt Injection Defense, SSRF-safe URL fetching & PDF extraction, Deterministic Hybrid Scoring, and Tailored CV Print CSS
