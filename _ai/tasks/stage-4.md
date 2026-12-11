# Stage 4 — AI Career Assistant (`Done` — OpenAI benchmark & fairness calibration deferred to Stage 5)

**Goal:** Integrate `LLMProvider` (`gemini.adapter.ts` for free-tier dev & `openai.adapter.ts` ready for production via `LLM_PROVIDER`) into `apps/api` (`modules/career-ai`) and build the Admin Career AI workspace in `apps/web` to power end-to-end JD Ingestion (Paste / PDF / URL), Eager JD Structuring, Deterministic Hybrid Compatibility Analysis (18-section evidence-mapped report), and Multi-Version Tailored CV generation & export (2 ATS templates, Print-to-PDF & Markdown) without mutating base Portfolio data.

**Confirmed Decisions:** `DEC-022`, `DEC-023`, `DEC-026`, `DEC-029`, `DEC-039`, `DEC-042`, `DEC-052` (Google Gemini Free Tier default via `LLM_PROVIDER=gemini`, OpenAI GPT-6 adapter ready via `LLM_PROVIDER=openai`, API keys backend-only, no Google Colab needed in V1), `DEC-053` (Hybrid Compact Profile Context Option A + Pre-Compiled `ProfileAiDigest` on Publish Option B).

---

- [X] **4.0 Stage 4 Foundation, Shared Contracts, Env & `LLMProvider` (`DEC-052`)**

  - [X] **Shared Career AI Contracts (`packages/contracts/src/career-ai.ts`):**
    - [X] Define JD DTOs & schemas (`CreatePasteJdBodySchema`, `FetchUrlJdBodySchema`, `UpdateJdBodySchema`, `JdListQuerySchema`, `JobDescriptionDtoSchema`)
    - [X] Define `StructuredJdSchema` (traceable `reqId`, categories, `MANDATORY`/`PREFERRED`, `EXPLICIT`/`INFERRED` origin)
    - [X] Define `LlmCompatibilityAssessmentSchema` (canonical `requirementEvaluations[]`, concise narratives, roadmap, `evidenceMap`) & full 18-section `CompatibilityReportSchema` (`schemaVersion: "1.0.0"`)
    - [X] Define `CvContentSchema` (`schemaVersion: "1.0.0"`), `GenerateCvBodySchema`, `UpdateCvBodySchema`, `ExportCvEventBodySchema`, and re-export from `packages/contracts/src/index.ts`
  - [X] **BE Packages & Env Config (`apps/api`):**
    - [X] Install `openai`, `@google/genai`, `pdf-parse`, `multer`, `undici`, and `cheerio` (plus `@types/multer`) in `apps/api`
    - [X] Add `LLM_PROVIDER` (`gemini`|`openai`), `GEMINI_*`, `OPENAI_*` (`gpt-6-luna` / `gpt-6.1-terra`), `isGeminiConfigured()`, `isOpenAiConfigured()`, and `isLlmConfigured()` to `apps/api/src/shared/config/env.ts`, `.env.example`, and pino redaction paths
    - [X] Add `careerAiLimiter` in `apps/api/src/shared/middleware/rate-limiters.ts`
  - [X] **`LLMProvider` Abstraction, Adapters & Factory (`apps/api/src/modules/career-ai/llm/`):**
    - [X] Create `llm-provider.interface.ts` (`generateStructured<T>(input)` returning `{ data, usage: { provider, model, promptVersion, inputTokens, outputTokens, latencyMs, estimatedCostUsd } }`) and shared `llm-utils.ts`
    - [X] Implement `gemini.adapter.ts` (`@google/genai`, `responseJsonSchema`, `abortSignal` timeout, 1 repair retry) + `openai.adapter.ts` (strict `json_schema`, `AbortController`, 1 repair retry, GPT-6 pricing) + `llm-provider.factory.ts` (`getLlmProvider()`)
    - [X] Create `prompt-registry.ts` (versioned prompts `v1.0.0` with `<untrusted_jd_content>` delimiters and zero tool-calling, `DEC-029`)
- [X] **4.1 Vertical Slice 1 — Unified JD Ingestion Pipeline (Paste, PDF, URL + Review/Edit)**

  - [X] **Ingestion Primitives (`apps/api/src/modules/career-ai/ingestion/`):**
    - [X] `jd-normalizer.ts`: whitespace cleanup, max 25k char validation, SHA-256 `contentHash`
    - [X] `jd-quality-checker.ts`: heuristics for min length (`< 150` chars), boilerplate ratio, garbled-font detection (`qualityWarnings[]`)
    - [X] `pdf-extractor.ts`: verify `Content-Type`, `%PDF-` magic bytes, `<= 5MB` cap, multi-page text extraction (`pdf-parse` v2 `PDFParse`), return `PDF_NO_TEXT_LAYER` / `INVALID_PDF_SIGNATURE` / `PDF_EXTRACTION_FAILED` cleanly
    - [X] `url-fetcher.ts`: lookup-level SSRF guard via custom `undici.Agent` (`DEC-042`, blocking loopback, private, link-local, metadata, IPv6 ULA, IPv4-mapped IPv6, max 3 redirects, `8s` timeout, `2MB` cap), HTML script/style stripping, anti-bot (`URL_BLOCKED`) & empty SPA (`URL_JS_REQUIRED`) detection
  - [X] **JD CRUD & Ingestion Routes (`apps/api/src/modules/career-ai/`):**
    - [X] Implement `POST /api/v1/admin/career-ai/jds` (Paste), `POST /jds/upload-pdf`, `POST /jds/fetch-url`, `GET /jds`, `GET /jds/:id`, `PATCH /jds/:id`, `DELETE /jds/:id` with `requireAuth`, `csrfOriginCheck`, and `ownerId` scoping
    - [X] Register all JD endpoints in `career-ai.openapi.ts`
  - [X] **Admin Career AI Workspace — JD List & Ingestion UI (`apps/web`):**
    - [X] Unlock `Career AI` in `useAdminNav.ts` and create `apps/web/app/composables/useCareerAi.ts`
    - [X] Build `/admin/career-ai/index.vue` (JD list + Paste / PDF Upload / URL Fetch tabs with clear error & manual paste fallback) and `/admin/career-ai/jds/[id].vue` (`NEEDS_REVIEW` editor to review/edit `normalizedText` & metadata and confirm `READY`)
- [X] **4.2 Vertical Slice 2 — Eager JD Structuring & Profile Snapshot Port**

  - [X] **Profile Snapshot Port (`apps/api/src/modules/career-ai/analysis/profile-snapshot.port.ts`):**
    - [X] Read-only boundary reading the owner's `Profile`, `Skill`, `WorkExperience`, `Project`, `Education`, and `Certification` records with canonical UUIDs and computing deterministic `profileSnapshotHash`
  - [X] **Eager JD Structurer (`apps/api/src/modules/career-ai/analysis/jd-structurer.ts`):**
    - [X] Parse `normalizedText` into `StructuredJdSchema` (`REQ-01..NN`), enforcing that `INFERRED` requirements are never elevated to `MANDATORY`
    - [X] Cache `structuredRequirementsJson` by `contentHash` on `JobDescription` (with structuring token/cost telemetry) on `confirmReady: true` or `POST /jds/:id/structure`; invalidate when `normalizedText` changes
    - [X] Register `POST /api/v1/admin/career-ai/jds/:id/structure` in OpenAPI
- [X] **4.3 Vertical Slice 3 — Deterministic Hybrid Scoring, 18-Section Compatibility Report & SSE Progress**

  - [X] **Hybrid Compatibility Engine (`apps/api/src/modules/career-ai/analysis/compatibility-engine.ts`):**
    - [X] Execute single LLM pass (`LlmCompatibilityAssessmentSchema`) **outside** `prisma.$transaction`, using `profileSnapshotJson` and `<untrusted_jd_content>` delimiters
    - [X] Verify all `evidenceIds` / `sourceId` references against `profileSnapshotJson` (strip/flag any fabricated IDs)
    - [X] Compute deterministic scores in TypeScript: `MATCHED` (`1.0`), `PARTIALLY_MATCHED` (`0.5`), `NOT_EVIDENCED` (`0.0` for mandatory + `insufficientDataWarnings`), `NOT_MET` (`0.0`), `NOT_APPLICABLE` (excluded); category weights (`35/25/20/10/10`) with dynamic re-normalization; `MANDATORY` (`1.0`) vs `PREFERRED` (`0.4`) multipliers
    - [X] Deterministically derive sections `2`, `3`, `4`, `5`, `6`, `18` and validate complete 18-section `CompatibilityReportSchema` before short `<50ms` DB persistence (`idempotencyKey` deduplication)
  - [X] **Analysis Endpoints & Optional SSE (`apps/api/src/modules/career-ai/`):**
    - [X] Implement `POST /jds/:id/analyze` (supporting `Idempotency-Key` and optional `Accept: text/event-stream` progress events: `structuring` → `evaluating` → `scoring` → `done`), `GET /jds/:id/analyses`, `GET /analyses/:analysisId`
    - [X] Register in OpenAPI (`careerAiLimiter` on `POST /analyze`)
  - [X] **Compatibility Report UI (`apps/web`):**
    - [X] Add `Analyze Compatibility` flow (with SSE progress indicator) and 18-section interactive Compatibility Report view + Evidence Grounding Drawer + Skill Development Roadmap on `/admin/career-ai/jds/[id].vue`
  - [X] **Compact Profile Context, Pre-Compiled Digest & Gemini Fallback (`DEC-053`):**
    - [X] Add Option A deterministic compact UUID-anchored formatter (`profile-prompt-formatter.ts`) + Option B `ProfileAiDigest` table (`20261210111022_add_profile_ai_digest`), decoupled `portfolio-events.ts` (`10s` debounced auto-refresh on published portfolio mutations), `GET /profile-digest`, `POST /profile-digest/refresh`, and `ProfileDigestCard.vue` on `/admin/career-ai`
    - [X] Add resilient Gemini primary→fast model fallback (`503 LLM_OVERLOADED` / `429 LLM_RATE_LIMITED` / `504 LLM_TIMEOUT`) in `gemini.adapter.ts`
- [X] **4.3.1 Portfolio & Journal Insights (`/admin/insights`, `DEC-054`)**

  - [X] **Schema & Contracts:** Added `PortfolioAssessmentStatus` + `PortfolioAssessment` model (`20261211084426_add_portfolio_assessment`) and `packages/contracts/src/insights.ts` (`PortfolioInsightsDeterministicSchema`, `PortfolioAssessmentAiReportSchema`, overview/history/SSE DTOs)
  - [X] **Backend `insights` Module & Publish Events:** Hooked `emitPortfolioPublishedChange(ownerId)` into `journal.service.ts` alongside `portfolio.admin.ts`; implemented `published-snapshot.port.ts` (strictly `PUBLISHED` Portfolio + Journal), `deterministic-analyzer.ts` (skill alias matching, interval merging, quantified achievements, project proof metrics, credential expiry alerts, audit checklist, Career AI cross-signals), `insights.prompt.ts`, `insights.service.ts`, `insights-scheduler.ts` (`InsightsJobScheduler` seam with `20s` debounce + single-flight coalescing), `insights.routes.ts` (`/api/v1/admin/insights`, `/history`, `/assessments/:assessmentId`, `/events` SSE, `/refresh`), and OpenAPI registration
  - [X] **Admin Insights UI & Apache ECharts (`apps/web`):** Installed `echarts` + `vue-echarts`, added `Portfolio Insights` (`/admin/insights`) to `useAdminNav.ts` & `MobileNav.vue`, created `useInsights.ts`, `components/admin/insights/{EChartBox,EvidenceDrawer,ReadinessHeader,PositioningCard,SkillEvidenceMatrix,DepthAnalyticsGrid,JournalImpactCard,ActionPlanAndHistory}.vue`, and `pages/admin/insights.vue`
- [X] **4.3.2 Compatibility Scoring Engine 2.0 — Audit Hardening (`DEC-055`)**

  - [X] Monotonic `NOT_EVIDENCED` weighting (`MANDATORY` 1.0, `PREFERRED` 0.2) so downgrades/omissions never raise scores
  - [X] Category rules (`APPLICATION_PROCESS`/`JOB_OVERVIEW` → N/A, `ELIGIBILITY_LOCATION` unscored blocker, evaluative N/A → `NOT_EVIDENCED`)
  - [X] Strict per-requirement evidence binding, raw-snapshot snippet grounding, duplicate `evidenceId` re-keying
  - [X] Deterministic section 8 skill lists, roadmap sanitization, lower-only verdict cap with `scoringMeta.modelVerdict`
  - [X] Self-contained `requirementResults[]` + `scoringMeta`; `structuredJdHash` + `scoringEngineVersion` columns in the cache key; outdated-report banner & analysis-scoped Evidence Drawer
  - [X] Formatter `EXPERIENCE TOTAL` + `EXPIRED` tags; prompt `v1.2.0`; `pnpm test` (`node:test`) with 14 engine cases
- [X] **4.4 Vertical Slice 4 — Multi-Version Tailored CV Generator, Editor & Print/Markdown Export (`DEC-056`)**

  - [X] **CV Backend (`apps/api/src/modules/career-ai/cv/`):**
    - [X] `cv-generator.ts`: LLM returns only `LlmTailoredCvDraft` (summary, relevance-ordered `skillIds`, per-entity include + bullets); `assembleCvContent` copies all facts verbatim from the current snapshot, strips unknown `sourceId`s, drops bullets with numbers absent from the entity's own text, validates `CvContentSchema` (`TAILORED_CV_PROMPT_VERSION = 'v1.0.0'`)
    - [X] `cv-version.service.ts`: short-TX `MAX(versionNumber) + 1` allocation with `P2002` retry (`UNIQUE(jobDescriptionId, versionNumber)`), `Idempotency-Key` replay, `PATCH` edits restricted to grounded `sourceId`s (never mutating base `Profile`), export events
    - [X] `cv-markdown.formatter.ts`: deterministic Markdown formatter for Copy/Download (included items only, single-line user text)
    - [X] Implemented `POST /jds/:id/cvs/generate`, `GET /jds/:id/cvs`, `GET /cvs/:versionId`, `PATCH /cvs/:versionId`, `POST /cvs/:versionId/export-event` (`PRINT_PDF` | `MARKDOWN`) + OpenAPI (`careerAiLimiter` on generate); contracts `CvVersionIdParamSchema`, `ExportCvEventResultDtoSchema`
    - [X] `cv-generator.test.ts`: 10 `node:test` cases (fact copying, skill ordering, fabricated ID stripping, fabricated metric dropping, inclusion defaults, Markdown determinism)
  - [X] **CV Studio & Print UI (`apps/web`):**
    - [X] Built `/admin/career-ai/cvs/[versionId]` (`pages/.../cvs/[versionId]/index.vue`): `CvContentEditor.vue` form editor + live `CvDocument.vue` preview, version switcher, `classic-ats` / `modern-clean` template switcher, dirty-state guard, Copy/Download Markdown, Print/PDF; `TailoredCvPanel.vue` (generate + version list) on `/admin/career-ai/jds/[id]`
    - [X] Built pure-Tailwind ATS print view `/admin/career-ai/cvs/[versionId]/print` on portal-free `layouts/print.vue` (`@page` A4, `.no-print`, `break-inside: avoid`, explicit neutral colors independent of color mode, `overflow-wrap: anywhere`)
    - [X] Browser verification of Studio & print output (Python Playwright + temporary DB session, 22/22 checks, live Gemini generation; see `_ai/handoff.md`)
- [X] **4.5 Stage 4 AI Evaluation Dataset, Security Verification & Learning Notes (`DEC-057`)**

  - [X] **Unit & Security Verification:**
    - [X] Tests for scoring math (14), CV generator + Markdown formatter (10), Zod contracts (7), JD normalizer/quality checker + SSRF matrix + mocked URL fetching (17), PDF fixtures (6) — `pnpm test` 54/54
    - [X] PDF fixtures (valid 1-page & multi-page, image-only `PDF_NO_TEXT_LAYER`, forged signature `415`, corrupted `422`, `>5MB` `413`), SSRF matrix (`127.0.0.1`, `localhost`, `10.0.0.1`, `169.254.169.254`, `[::1]`, `[::ffff:127.0.0.1]`, `file://`, `ftp://`, private redirects, DNS-resolved private hosts) — **found & fixed an IPv6-literal SSRF bypass**
    - [X] DB integration (`pnpm --filter api test:db`, 5/5): concurrent `versionNumber`, `Idempotency-Key` replay/conflict, tenant isolation, Profile immutability, `profileSnapshotJson` immutability
  - [X] **V1 Evaluation Dataset (`docs/test-strategy.md`):**
    - [X] Harness `pnpm --filter api eval:career-ai` (12 JDs incl. injection + vague, fictional golden profile, 5 gates)
    - [X] Gemini run (2026-12-11): schema ✅, final grounding ✅, injection ✅, N/A weighting ✅; raw grounding ❌ (3 IDs, stripped), stability ❌ (fallback model mixing + flash-lite variance), P95 ❌ 32.7s (timeouts before fallback)
    - [ ] *Deferred to Stage 5:* OpenAI run (`--provider openai`) and final production model lock — blocked until `OPENAI_API_KEY` is configured (owner decision/cost)
    - [ ] *Deferred to Stage 5:* Owner decision on scoring-fairness findings (tiny requirement sets → 100; non-engineering roles scored high) and `GEMINI_TIMEOUT_MS` fallback tuning
  - [X] **Workspace & E2E Check:**
    - [X] `pnpm typecheck` + `pnpm build` exit `0`; Playwright walkthrough of JD → Generate CV (live Gemini) → Studio edit/guard/template/save → Markdown copy/download → print view/PDF, desktop + mobile, light + dark (22/22). Committed Playwright suite deferred to Stage 5 CI
  - [X] **Learning Notes (`_learning/stage-4/`):** covered by `01` (structured outputs & injection), `02` §5 (hybrid scoring), `03` (SSRF & PDF), `08` (CV & print CSS), plus `09-testing-security-verification-and-ai-evaluation.md`
