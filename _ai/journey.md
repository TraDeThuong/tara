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
- **Status:** `Next`
- **Goal:** Lock down MVP requirements, Modular Monolith boundaries, and database design before writing feature code.
- **Scope:** Detailed requirements for Portfolio/Admin CMS and AI Career Assistant, `apps/api` module layout, authentication & validation strategy, PostgreSQL + Prisma schema design.
- **Learning Focus:** System Design fundamentals, practical Modular Monolith / Clean Architecture, relational DB modeling & indexing.
- **Exit Criteria:** Confirmed specs and schema design documented in `docs/`.

## Stage 2 — Local Infrastructure & Core Boilerplate (Dockerized Dev)
- **Status:** `Pending`
- **Goal:** Set up a reproducible local development environment close to production parity.
- **Scope:** Docker & Docker Compose for PostgreSQL (volumes, healthchecks, env separation), Prisma setup + initial migrations + seed script, core API foundation (config, structured logging, error handler, validation) and frontend API client setup.
- **Learning Focus:** Docker & Docker Compose, PostgreSQL + Prisma internals/migrations, Express middleware pipeline.
- **Exit Criteria:** Local Web → API → PostgreSQL stack boots reliably with clean migrations.

## Stage 3 — Core Product MVP: Personal Portfolio & Admin CMS
- **Status:** `Pending`
- **Goal:** Deliver the complete Portfolio website and Admin CMS backed by PostgreSQL.
- **Scope:** Public Portfolio (Profile, Skills, Experience, Projects) oriented toward international tech recruiters; Admin authentication and CRUD management without touching source code; media handling if confirmed.
- **Learning Focus:** Vue 3 & Nuxt 4 (SSR/CSR, data fetching, routing, state compared to React/Next.js), Auth/Security, PostgreSQL query optimization.
- **Exit Criteria:** Public portfolio renders live DB content and all content is manageable via Admin UI.

## Stage 4 — AI Career Assistant (LLM Integration & Core Workflows)
- **Status:** `Pending`
- **Goal:** Integrate LLM APIs into `apps/api` to power the full AI Career Assistant workflow.
- **Scope:** LLM Provider Abstraction (OpenAI, Gemini, Claude), JD analysis, profile matching, compatibility scoring, strengths/weaknesses explanation, skill growth recommendations, tailored CV generation, export & history persistence.
- **Learning Focus:** LLM Engineering, Prompt Design, Structured Output / Schema validation, Provider/Strategy Pattern, async/streaming UX & cost/latency control.
- **Exit Criteria:** End-to-end JD → Compatibility & Gap Analysis → Tailored CV workflow works reliably on real owner profile data.

## Stage 5 — Quality, Security Hardening & Performance
- **Status:** `Pending`
- **Goal:** Make v1 production-safe, tested, and performant before public deployment.
- **Scope:** API & AI security hardening (rate limiting on LLM endpoints, strict CORS, Admin route protection, input sanitization, secret hygiene), automated tests for critical flows, DB query/index tuning, and caching evaluation (introduce Redis here only if justified).
- **Learning Focus:** OWASP API security, automated testing strategy, caching & performance profiling.
- **Exit Criteria:** Test suite passes, security checklist verified, no unguarded LLM/Admin endpoints.

## Stage 6 — Production Containerization, CI/CD & Cloud Deployment (v1 Launch)
- **Status:** `Pending`
- **Goal:** Deploy TARA v1 safely to a live production environment.
- **Scope:** Optimized multi-stage production Dockerfiles (`apps/api`, `apps/web`), `docker-compose.prod.yml`, Nginx reverse proxy, domain + HTTPS/SSL, CI/CD pipeline (typecheck, test, build, deploy), PostgreSQL backup & restore strategy.
- **Learning Focus:** Production Docker, Linux basics, Nginx, SSL/TLS, CI/CD pipelines, Cloud hosting.
- **Exit Criteria:** TARA v1 runs publicly over HTTPS with automated CI checks and verified DB backups.

## Stage 7 — Observability, Operations & Post-Launch Iteration
- **Status:** `Pending`
- **Goal:** Monitor real-world behavior, reliability, and AI usage costs after launch.
- **Scope:** Structured production logs, health checks, uptime/error monitoring, LLM token/cost/latency tracking, iterative improvements based on real usage.
- **Learning Focus:** Production observability, operational debugging, real-world bottleneck analysis.
- **Exit Criteria:** Active monitoring/health visibility and stable production operation.

## Stage 8 — v2 Expansion: Python AI Service, RAG & Custom ML/DL
- **Status:** `Pending`
- **Goal:** Extend the running Modular Monolith with a dedicated Python AI service and explore ML/DL/MLOps.
- **Scope:** Python + FastAPI AI service integration (via internal HTTP or Message Queue when async workloads require it), Embeddings / Vector Database / RAG, AI Agents / Tool Calling, and ML/DL experiments (Scikit-learn, PyTorch, Hugging Face, fine-tuning/deployment).
- **Learning Focus:** Python/FastAPI service integration, RAG & Vector DBs, Message Queues, ML/DL & MLOps.
- **Exit Criteria:** Python AI service and advanced AI/ML capabilities integrate cleanly with TARA without disrupting core Portfolio/CMS.
