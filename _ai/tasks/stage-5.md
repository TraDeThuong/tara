# Stage 5 — Quality, Security Hardening & Performance (`Done` — Closed 2026-12-12)

**Goal:** Make TARA v1 production-safe, thoroughly tested, and performant before public deployment (Stage 6): close Stage 4 carry-overs (OpenAI benchmark & model lock, scoring-fairness calibration, Engine 2.0 P2 polish), harden API/AI security & `ownerId` tenant isolation, introduce Redis + BullMQ for durable background AI jobs, commit a Playwright E2E suite, and profile DB/rendering performance.

**Confirmed Decisions (Stage 5):** `DEC-030` (Revisions), `DEC-040`–`DEC-042` (Proxy/Rate-limit/CSRF/SSRF), `DEC-044` (Password Change), `DEC-052` (LLMProvider), `DEC-053` (ProfileAiDigest), `DEC-054` (InsightsJobScheduler seam), `DEC-055` (Scoring Engine 2.0), `DEC-056` (Grounded Tailored CV), `DEC-057` (Verification Tooling & Eval Harness), `DEC-058` (Redis + BullMQ & MemoryCache evaluation), `DEC-059` (Launch V1 on Gemini; defer OpenAI benchmark post-launch).

> **Post-Launch Carry-Over (`DEC-059`):** OpenAI purchase/benchmark (`OPENAI_API_KEY`) and final paid model lock are intentionally deferred until after Stage 6 deployment so the live portfolio can be shipped for job applications first. Owner manual accuracy review happens in the live Admin CMS as portfolio content is populated.

---

- [ ] **5.0 Stage 4 Carry-Overs: OpenAI Benchmark, Model Lock & Scoring Calibration**

  - [ ] **OpenAI Benchmark & Production Model Lock (`DEC-058` pending `OPENAI_API_KEY`):**
    - [ ] Configure `OPENAI_API_KEY` in `apps/api/.env` and run `pnpm --filter api eval:career-ai -- --provider openai --runs 3`
    - [ ] Compare Gemini vs. OpenAI across all 5 gates in `docs/test-strategy.md` (schema validity, raw/final grounding, ±5 score stability, prompt injection, P95 latency ≤ 25s, cost)
    - [ ] Lock production `LLM_PROVIDER` & model selection with owner and record in `docs/decisions.md`
  - [X] **Scoring-Fairness Calibration & Timeout Tuning:**
    - [X] Address tiny/vague JD requirement sets (`< 3` scored requirements → cap `overallScore <= 55` with `confidenceLevel: 'LOW'` and `uncappedScore` / `scoreCapReason` in `scoringMeta`; `SCORING_ENGINE_VERSION = '2.1.0'`)
    - [X] Tighten non-engineering role evaluation rules (`COMPATIBILITY_ANALYSIS_PROMPT_VERSION = 'v1.3.0'` strict domain & role honesty guardrail)
    - [X] Tune Gemini primary→fast fallback timeout (`gemini.adapter.ts`: cap primary attempt timeout at `52%` of `GEMINI_TIMEOUT_MS`, min `8s`, so fallback finishes within the `25s` P95 budget)
  - [X] **Compatibility Engine 2.0 P2 Polish (from Step `4.3.2`):**
    - [X] Support `#N` run numbering beyond 50 analyses (`runNumber` from DB `count()` in `listJdAnalyses`, consumed by `CompatibilityWorkspace.vue`)
    - [X] Persist `usedAiDigest` in `scoringMeta.usedAiDigest` on `CompatibilityAnalysis` and display in telemetry bar
    - [X] Add `isProfileStale` flag (`profileSnapshotHash` vs current snapshot hash) and surface stale-profile warning via `getAnalysisStaleReasons`
  - [ ] **Owner Manual Content & Accuracy Review:**
    - [ ] Review AI output accuracy (Compatibility Report, Tailored CV, Insights) against real owner portfolio data

- [X] **5.1 Security Hardening & Tenant Isolation Audit**

  - [X] **Route & Auth/CSRF Audit:**
    - [X] Verified `requireAuth` on all 7 admin router files, `csrfOriginCheck` on every admin mutation, and `ownerId` scoping on admin Prisma queries (`portfolio`, `media`, `contact`, `journal`, `career-ai`, `insights`); now enforced by `shared/security/security-hygiene.test.ts`
    - [X] Rate limiters: added `mediaPresignLimiter` (60/15 min) on `POST /admin/media/presign`; added `careerAiLimiter` to `POST /jds/upload-pdf` (before the 5MB multer buffer) and `POST /jds/fetch-url` (outbound fetch). `TRUST_PROXY` spoofing was already verified in Step `3.8`
  - [X] **Tenant Isolation & Abuse Integration Tests (`apps/api` `test:db`):**
    - [X] Added `shared/security/tenant-isolation.integration.test.ts`: cross-owner `404` for Contact, Journal, Media, Insights (service level) and Portfolio skills/projects (real HTTP with a foreign session cookie)
    - [X] Added auth session rotation (`DEC-044`) and published-only `DRAFT` exclusion checks
    - [X] Executed `pnpm --filter api test:db` against `tara-postgres` (`7/7` tenant-isolation tests passed)
  - [X] **SSRF, Upload, Prompt-Injection & Log Hygiene:**
    - [X] `url-fetcher.ts` / `pdf-extractor.ts` covered by Stage 4 SSRF matrix + PDF fixtures (incl. IPv6 bracket fix); `media.service.ts` delete verifies `ownerId` before any R2 call
    - [X] Pino redaction extended to two nesting levels, `authorization`/`cookie`/`x-api-key`/`x-goog-api-key` anywhere, and upstream `err.config|request.headers`; unit-tested. Nuxt `runtimeConfig.public` checked for secrets

- [X] **5.2 Redis + BullMQ Durable Background Jobs & Caching Evaluation (`DEC-058`)**

  - [X] **Infrastructure & Env Setup (Confirmed with owner):**
    - [X] Add `redis` service (`redis:7-alpine`, `--appendonly yes`, `--maxmemory-policy noeviction`, healthcheck & `tara_redisdata` volume) to `docker-compose.yml`
    - [X] Add optional `REDIS_URL` (`isRedisConfigured()`, redacted in `logger.ts`) to `apps/api/src/shared/config/env.ts` and `.env.example`, and install `bullmq` / `ioredis` in `apps/api`
  - [X] **BullMQ Queue & Worker Implementation:**
    - [X] Added `apps/api/src/shared/queues/redis-connection.ts` (`parseRedisConnectionOptions`, `isTransientQueueError`, `toBullMqJobError`, `getRegisteredQueueDiagnostics`, `closeAllQueues`) and `BullMQInsightsScheduler` (`tara-insights` queue, per-`ownerId` `reschedule` + `keepLastIfActive` deduplication, 4 attempts exponential backoff on `429`/`503`/`504`, `UnrecoverableError` dead-letter handling, SSE bridge, `InMemoryInsightsScheduler` fallback when `REDIS_URL` unset)
    - [X] Migrated `ProfileAiDigest` (`DEC-053`) `10s` debounced auto-refresh to `tara-profile-digest` BullMQ queue + worker (with in-memory fallback when `REDIS_URL` unset)
    - [X] Wired `startInsightsWorker()`, `startProfileDigestWorker()`, and graceful `closeAllQueues()` shutdown hooks in `apps/api/src/index.ts` + unit tests in `shared/queues/queues.test.ts`
  - [X] **Caching Evaluation:**
    - [X] Evaluated `MemoryCache<T>` vs. Redis for Public Portfolio/Journal (`DEC-058`): retained `MemoryCache<T>` for V1 single-instance Modular Monolith (`DEC-040`) and reserved Redis for durable BullMQ queues

- [X] **5.3 Automated Test Suite & Committed Playwright E2E**

  - [X] **Backend Unit & Integration Coverage (`apps/api`):**
    - [X] Added unit tests for `insights` deterministic analyzer (`insights.test.ts` — caught & fixed `%`/`+` boundary bug in `QUANTIFIED_IMPACT_REGEX`), `journal` reading time & `mail` sanitization (`journal-mail.test.ts`), and DB integration suite `portfolio-journal.integration.test.ts` (`publishedAt` preservation, `PortfolioRevision`, `MemoryCache` invalidation)
  - [X] **Committed Playwright E2E Suite (root `e2e/` + `playwright.config.ts`):**
    - [X] Installed `@playwright/test` (`pnpm test:e2e`), added non-production `E2E_MOCK_LLM=1` (`MockE2eLlmProvider`, blocked in `production` by `env.ts`), and added isolated `tara_e2e` DB `global-setup.ts` (never touches `tara_dev`)
    - [X] Added & verified E2E Flow 1 (`01-portfolio-journal-cms.spec.ts`): Public Portfolio/Journal (`DRAFT` hidden, `404`), Contact Form, Admin Login → Create & Publish Skill → live SSR verification, Mobile + Dark mode overflow check (`13.7s`)
    - [X] Added & verified E2E Flow 2 (`02-career-ai-cv-studio.spec.ts`): Paste JD → Structure → Compatibility Analysis Engine `2.1.0` tabs & Evidence Drawer → Tailored CV Studio edit/save/Markdown download/Print `@media print` check → base Profile immutability (`6.5s`)
    - [X] Added & verified E2E Flow 3 (`03-insights-echarts.spec.ts`): `/admin/insights` manual AI evaluation (`mock-e2e`), Apache ECharts `<canvas>` rendering, checkpoint history, and Dark/Light toggle (`5.4s`)
    - [X] Fixed production Nitro SSR bug caught by E2E Flow 3 (`nitro.externals.inline` in `apps/web/nuxt.config.ts` now includes `'tslib'`, `'echarts'`, `'vue-echarts'`, `'zrender'`)
    - [X] Verified `pnpm --filter api test:db` (`13/13`), live Redis BullMQ roundtrip (`deduplication` + `retry` + `UnrecoverableError`), and `pnpm test:e2e` (`3/3` in `29.1s`)

- [X] **5.4 Database Query/Index Tuning & Performance Profiling**

  - [X] **PostgreSQL Query & Index Audit:**
    - [X] Inspected `EXPLAIN (ANALYZE, BUFFERS)` across `PortfolioRevision`, `CompatibilityAnalysis`, `TailoredCvVersion`, `PortfolioAssessment`, `ContactMessage`, and `JournalPost` (synthetic 500–2,000 row scale inside a rolled-back transaction in `tara_dev`), plus Prisma query projections
    - [X] Added 3 missing composite indexes (`ContactMessage(ownerId, createdAt)`, `JournalPost(ownerId, updatedAt, createdAt)`, `CompatibilityAnalysis(ownerId, createdAt)`) via Prisma migration `20261212064724_add_stage5_query_indexes` (verified `Index Scan Backward` eliminating Seq Scan + top-N sort on `CompatibilityAnalysis` & `ContactMessage`), and added `omit` projections for heavy `JsonB`/`Text` blobs on `listJdAnalyses`/`getJdDetail`, `getInsightsOverview`/`listInsightsHistory`, and `getPublicJournal`/`getPublicJournalPostBySlug`
  - [X] **SSR, API & Rendering Profiling:**
    - [X] Profiled production SSR (`/` p50 7.50ms / p95 12.91ms, `/journal` p50 5.73ms / p95 8.85ms, `/admin/insights` p50 21.93ms / p95 29.08ms, `/admin/career-ai` p50 20.12ms / p95 30.56ms, `/admin/career-ai/jds/:id` p50 21.18ms / p95 28.14ms) and API routes (`p50` 1.28–4.99ms, `p95` ≤ 11.35ms) against `tara_e2e`
    - [X] Profiled real Google Chrome (`ANGLE Metal Renderer: Apple M1 Pro`) with CDP Tracing in Light & Dark modes across Hero, Skills, Projects, Contact, and `/journal`: Dark mode runs at **120 fps (`p50 = 8.30ms`, `p95 ≤ 9.10ms`)** on Hero, Projects, Contact, and `/journal` (107.8 fps on Skills), confirming Stage 3's ~80–95ms/frame reading was a headless software-renderer artifact

- [X] **5.5 Stage 5 Verification Gate & Learning Notes**

  - [X] Ran full-workspace `pnpm typecheck`, `pnpm build`, `pnpm test` (`79/79`), `pnpm --filter api test:db` (`13/13`), committed Playwright E2E (`pnpm test:e2e`: `3/3` in `27.6s`), and `eval:career-ai --provider gemini --runs 3` (`6/7` measurable gates passed incl. `P95 14.3s` & `0` raw unknown IDs; Gate 3a `±5` stability failed on 5/12 JDs under `gemini-3.5-flash-lite` fallback; OpenAI benchmark deferred pending `OPENAI_API_KEY`)
  - [X] Completed security & performance sign-off in `docs/test-strategy.md` (§3.1 & §4) and `_ai/handoff.md`
  - [X] Verified Stage 5 study notes in `_learning/stage-5/` (`01`–`06` covering LLM fallback/fairness, OWASP API security, Redis + BullMQ durable queues, Playwright E2E & testing pyramid, and PostgreSQL index/projection tuning & Chrome GPU profiling)
