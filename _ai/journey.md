# TARA — End-to-End Production Journey

This document tracks the macro stages of **TARA** from initial setup to production deployment and post-launch AI expansion (v1 Modular Monolith + LLM to production first; v2 Python AI Service & ML/DL expansion afterward).

**Rule:** Do **not** break down micro-tasks for future stages prematurely. Detailed step-by-step tasks for a stage are planned in `_ai/tasks/stage-<N>.md` only when entering that stage.

---

## Stage 0 — Foundation & Workspace Setup
- **Status:** `Done`
- **Goal:** Establish a clean, unified monorepo and multi-model AI collaboration structure.
- **Scope:** `pnpm` workspaces, single root Git repository, `apps/web` (Nuxt 4 + Tailwind CSS v4), `apps/api` (Express 5 + TypeScript CommonJS), `AGENTS.md`, `docs/`, `_ai/`, `_learning/`.
- **Exit Criteria:** `pnpm typecheck` and `pnpm build` pass cleanly across workspaces.

## Stage 1 — Product Spec, System Architecture & Data Modeling
- **Status:** `Done`
- **Goal:** Lock down MVP requirements, Modular Monolith boundaries, and database design before writing feature code.
- **Scope:** Complete V1 requirements for Portfolio/Admin CMS and AI Career Assistant (Paste/PDF/URL JD ingestion, deep evidence-mapped compatibility analysis, multi-version structured Tailored CV with 2 ATS templates and Print-to-PDF/Markdown export, single primary LLM provider), `apps/api` module layout, authentication, validation & `StorageProvider` (Cloudflare R2) strategy, `ownerId` multi-user-ready boundaries, and PostgreSQL + Prisma schema design.
- **Learning Focus:** System Design fundamentals, practical Modular Monolith / Clean Architecture, relational DB modeling & indexing.
- **Exit Criteria:** Confirmed specs and schema design documented in `docs/`.

## Stage 2 — Local Infrastructure & Core Boilerplate (Dockerized Dev)
- **Status:** `Done`
- **Goal:** Set up a reproducible local development environment close to production parity.
- **Scope:** Docker & Docker Compose for PostgreSQL (volumes, healthchecks, env separation), Prisma setup + initial migrations + seed script, core API foundation (config, structured logging, error handler, validation) and frontend API client setup.
- **Learning Focus:** Docker & Docker Compose, PostgreSQL + Prisma internals/migrations, Express middleware pipeline.
- **Exit Criteria:** Local Web → API → PostgreSQL stack boots reliably with clean migrations.

## Stage 3 — Core Product MVP: Personal Portfolio & Admin CMS
- **Status:** `Done`
- **Goal:** Deliver the complete Portfolio website and Admin CMS backed by PostgreSQL.
- **Scope:** Public Portfolio (Profile, Skills with proficiency, Experience, Projects with optional YouTube/Vimeo video demo, Education, Certifications, Contact Form) & Personal Journal Showcase / Blog (`/journal` & `/journal/[slug]` with Interactive Horizon Trajectory HUD, `DEC-047`) oriented toward international tech recruiters; Admin authentication, `DRAFT`/`PUBLISHED` & CRUD management with `ownerId` scoping (incl. 2-tab `/admin/journal` CMS) + append-only `PortfolioRevision` history recording (`DEC-030`), Contact Inbox, and Cloudflare R2 media uploads via Presigned URLs.
- **Learning Focus:** Vue 3 & Nuxt 4 (SSR/CSR, data fetching, routing, state compared to React/Next.js), Auth/Security, PostgreSQL query optimization.
- **Exit Criteria:** Public portfolio renders live DB content and all content is manageable via Admin UI.

## Stage 4 — AI Career Assistant (LLM Integration & Core Workflows)
- **Status:** `Done` (Closed 2026-12-11; OpenAI benchmark & production model lock, scoring-fairness calibration, and committed Playwright E2E deferred to Stage 5)
- **Goal:** Integrate the primary LLM API into `apps/api` behind `LLMProvider` to power the full AI Career Assistant workflow.
- **Scope:** `LLMProvider` abstraction (benchmarked primary provider via Evaluation Dataset, backend `.env` only), unified JD ingestion pipeline (Paste, transient PDF extraction, SSRF-safe URL fetch + User Review/Edit), JD requirement structuring, deterministic hybrid scoring + 18-section evidence-mapped compatibility report with immutable `profileSnapshotJson`, skill development roadmap, multi-version structured Tailored CV generation, form-based live editing & 2 ATS template previews, and Browser Print-to-PDF + Markdown export without mutating base Profile data (DOCX export deferred to v1.1).
- **Learning Focus:** LLM Engineering, Prompt Design & Injection Defense, Structured Output / Zod validation, Deterministic Hybrid Scoring, Provider/Strategy Pattern, print CSS & cost/latency control.
- **Exit Criteria:** End-to-end JD (Paste/PDF/URL) → Evidence-Mapped Compatibility Analysis → Editable Multi-Version Tailored CV (Print-to-PDF & Markdown export) passes all measurable AI Evaluation & Security gates (`docs/test-strategy.md`).

## Stage 5 — Quality, Security Hardening & Performance
- **Status:** `Done` (Closed 2026-12-12; `5.1`–`5.5` verified & signed off; paid `OPENAI_API_KEY` benchmark, `Gate 3a` stability lock, and owner manual content review deferred post-launch per `DEC-059`)
- **Goal:** Make v1 production-safe, tested, and performant before public deployment.
- **Scope:** API & AI security hardening (rate limiting on Auth/LLM/Contact endpoints, strict SSRF, PDF magic-byte & prompt-injection defenses, strict CORS/CSRF, Admin route & `ownerId` tenant isolation tests, secret/PII log hygiene), automated Unit/Integration/AI-Eval/E2E tests (`docs/test-strategy.md`, including committed Playwright E2E suite and browser verification of `/admin/insights` & Engine 2.0 tabs), **Stage 4 carry-overs** (OpenAI benchmark `eval:career-ai --provider openai` & production model lock once `OPENAI_API_KEY` is configured, scoring-fairness calibration for tiny requirement sets / non-engineering roles, `GEMINI_TIMEOUT_MS` fallback tuning, and Engine 2.0 P2 polish: `#N` numbering > 50, `usedAiDigest` persistence, profile-snapshot staleness flag), DB query/index tuning, and **Redis + BullMQ** introduction: evaluate Redis caching if justified and replace the in-memory `InsightsJobScheduler` (`DEC-054`) and `ProfileAiDigest` (`DEC-053`) debounce timers with a durable BullMQ background job queue (job deduplication per `ownerId`, exponential backoff retries on upstream `429`/`503`, and dead-letter inspection).
- **Learning Focus:** OWASP API security, SSRF & upload defenses, automated testing strategy, Redis + BullMQ durable background queues, caching & performance profiling.
- **Exit Criteria:** Test suite passes, security checklist verified, no unguarded LLM/Admin/ingestion endpoints.

## Stage 6 — Production Containerization, CI/CD & Cloud Deployment (v1 Launch)
- **Status:** `Done` (Closed 2026-12-19; `DEC-060` live over HTTPS at `https://tara-thanhtra.id.vn` on `85.211.240.30`; CI/CD green, backup + restore drill verified; owner confirmed password/R2 token rotation and old `East Asia` VM deletion)
- **Goal:** Deploy TARA v1 safely to a live production environment.
- **Scope:** Optimized multi-stage production Dockerfiles (`apps/api`, `apps/web`), `docker-compose.prod.yml`, Nginx reverse proxy, domain + HTTPS/SSL, CI/CD pipeline (typecheck, test, build, deploy), PostgreSQL backup & restore strategy.
- **Learning Focus:** Production Docker, Linux basics, Nginx, SSL/TLS, CI/CD pipelines, Cloud hosting.
- **Exit Criteria:** TARA v1 runs publicly over HTTPS with automated CI checks and verified DB backups.

## Stage 7 — Observability, Operations & Post-Launch Iteration
- **Status:** `In Progress` (Started 2026-12-19; plan in `_ai/tasks/stage-7.md`, Step `7.0` done, `DEC-067`; Step `7.1` code done, not deployed)
- **Goal:** Monitor real-world behavior, reliability, and AI usage costs after launch.
- **Scope:** Structured production logs, health checks, uptime/error monitoring, **Langfuse / OpenTelemetry** LLM observability (end-to-end prompt tracing, fallback rates, P95 latency, token/cost telemetry, and Gemini vs. OpenAI quality comparison across `Career AI`, `ProfileAiDigest`, and `PortfolioInsights`), and iterative improvements based on real usage.
- **Learning Focus:** Production observability, OpenTelemetry / LLM tracing, operational debugging, real-world bottleneck analysis.
- **Exit Criteria:** Active monitoring/health visibility and stable production operation.

## Stage 8 — v2 Expansion: Python AI Service, RAG & Custom ML/DL
- **Status:** `Pending`
- **Goal:** Extend the running Modular Monolith with a dedicated Python AI service and explore ML/DL/MLOps.
- **Scope:** Python + FastAPI AI service integration (via internal HTTP or Message Queue when async workloads require it), **PostgreSQL `pgvector` + Text Embeddings / RAG** (semantic coverage across Skills ↔ Projects ↔ Journal Posts ↔ JDs beyond exact/alias string matching), optional **GitHub REST/GraphQL API** automated code-proof verification for linked project repositories, AI Agents / Tool Calling, and ML/DL experiments (Scikit-learn, PyTorch, Hugging Face, fine-tuning/deployment).
- **Learning Focus:** Python/FastAPI service integration, `pgvector` / RAG & Vector DBs, Message Queues, ML/DL & MLOps.
- **Exit Criteria:** Python AI service and advanced AI/ML capabilities integrate cleanly with TARA without disrupting core Portfolio/CMS.

## Stage 9 — Recruiter Engagement Insights (Tracked Links & Section Analytics)
- **Status:** `Pending` (Idea captured 2026-12-08; deferred by owner and not yet confirmed as a decision. Can start any time after Stage 6 launch, independently of Stage 8.)
- **Goal:** Let the owner know when a recruiter opens the portfolio and how they engage with it: which sections they read, for how long, and whether they reached the end.
- **Scope (proposed, to be confirmed on entry):** Per-application **tracked links** (`?r=<token>` with a label and optional link to a Career AI JD/Tailored CV) as the primary identity mechanism, instead of unreliable IP-to-company lookup. Owner notification on a link's first open plus a post-visit summary, reusing Gmail SMTP (`DEC-046`; Telegram Bot is an optional add-on). Privacy-respecting engagement capture on the public portfolio: per-section visible dwell time (`IntersectionObserver` + `visibilitychange`), max scroll depth, "section completed" threshold, and key events (project open, video progress, outbound link click, contact submit), batched via `navigator.sendBeacon` to a rate-limited public endpoint. A lightweight in-house `analytics` module (proposed `TrackedLink`, `VisitSession`, `SectionView`, `VisitEvent` with `ownerId`), noise filtering (exclude the owner's admin session, bots, and sub-2s sessions), and an Admin visit timeline view.
- **Privacy Constraints:** No raw IP storage (daily-salted hash only), no third-party cookies, fingerprinting, or session replay, ~90-day retention, a footer privacy notice, and respect for `DNT`/`GPC`. Must comply with Vietnam's Personal Data Protection Law (effective 2026-01-01) and GDPR for EU visitors.
- **Open Decisions (ask the owner on entry):** Tracked links as the sole identity mechanism? Notification channel (Gmail only vs. + Telegram)? Also aggregate anonymous visits, or only tracked-link visits? Phasing (MVP → events/dashboard → Career AI auto-generated links).
- **Learning Focus:** Browser visibility/intersection APIs, beacon-based event ingestion, privacy-by-design analytics, event data modeling and aggregation.
- **Exit Criteria:** The owner receives a notification when a tracked link is opened and can review per-visit section dwell time, completion, and key interactions in the Admin CMS, with privacy constraints verified.
