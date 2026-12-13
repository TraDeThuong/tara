# TARA — Personal Portfolio & AI Career Platform

> **TARA** is a full-stack Personal Portfolio, Admin CMS, and AI Career Assistant built to showcase engineering work to an international tech audience while serving as a practical platform for LLM and AI engineering.

## Project Status

- **Current Stage:** Stages 0–5 (`Done`) → **Stage 6 (`In Progress`) — Production Containerization, CI/CD & Cloud Deployment (v1 Launch)**
- **Roadmap:** See [`_ai/journey.md`](_ai/journey.md) for the end-to-end development journey and [`_ai/tasks/stage-6.md`](_ai/tasks/stage-6.md) for active Stage 6 tasks.

---

## Core Scope

1. **Personal Portfolio & Admin CMS**
   - Public portfolio showcasing personal profile, technical skills (with proficiency levels and up to 5 featured Core Stack highlights), work experience, projects (with optional YouTube/Vimeo video demo), education, certifications, a contact form, and a personal Journal Showcase & Blog (`/journal` & `/journal/[slug]`).
   - Dedicated Admin CMS with `DRAFT`/`PUBLISHED` workflow, structured YAML/JSON single & bulk import, 2-tab Journal CMS (`/admin/journal`), append-only `PortfolioRevision` history, contact inbox, and Cloudflare R2 media uploads via Presigned URLs.
2. **AI Career Assistant & Portfolio Insights**
   - `LLMProvider` abstraction (`gemini` primary/fallback for initial V1 launch per `DEC-059`, `openai` adapter ready) to ingest Job Descriptions (paste, PDF extraction, SSRF-safe URL fetch), run deep 18-section evidence-mapped compatibility analysis with deterministic hybrid scoring (Engine `2.1.0`), recommend skill growth, and generate/manage multi-version tailored CVs (form edit, 2 ATS templates, Print-to-PDF & Markdown export) without mutating the base profile.
   - Published Portfolio & Journal Insights (`/admin/insights`, `DEC-054`) combining real-time deterministic checks with versioned LLM readiness audits, Apache ECharts visualizations, and Redis + BullMQ durable background refresh queues (`DEC-058`).

---

## Tech Stack

### Implemented Baseline (Stages 0–5)
- **Monorepo & Package Manager:** `pnpm` workspaces (`apps/*`, `packages/*`)
- **Shared Contracts (`packages/contracts`):** `@tara/contracts` — dual ESM/CJS TypeScript + Zod v4 schemas & DTO types
- **Frontend (`apps/web`):** Vue 3, Nuxt 4, TypeScript (`vue-tsc`), Tailwind CSS v4 (`@tailwindcss/vite`), `@nuxt/ui` v4 (`/admin/**` scoped), Three.js, GSAP, Apache ECharts (`echarts` + `vue-echarts`)
- **Backend (`apps/api`):** Node.js, Express 5, TypeScript (CommonJS), `tsx`, `pino`, `express-rate-limit`, `nodemailer` (Gmail SMTP notifications), Zod + OpenAPI 3.0 (`/api-docs` in dev)
- **Database, Cache & Queues:** PostgreSQL 16 + Redis 7 (Docker Compose in dev), Prisma 7 (`@prisma/adapter-pg`), opaque `HttpOnly` cookie sessions (`scrypt` + SHA-256), `MemoryCache<T>` for public reads, BullMQ (`tara-insights`, `tara-profile-digest`)
- **AI & Ingestion:** `LLMProvider` (`@google/genai`, `openai`), `pdf-parse`, `undici` (SSRF-guarded URL fetch), `cheerio`, plus `eval:career-ai` benchmark harness
- **Media Storage:** Cloudflare R2 via `StorageProvider` abstraction (`@aws-sdk/client-s3` Presigned URLs + `HeadObject` verification)
- **Verification & QA:** Node built-in `node:test` (`pnpm test`, `test:db`) and Playwright E2E (`pnpm test:e2e`)

### Active & Planned
- **Stage 6 (In Progress):** Multi-stage production Dockerfiles, `docker-compose.prod.yml`, Same-Origin Nginx reverse proxy (`DEC-040`), HTTPS/SSL, CI/CD pipeline, and automated PostgreSQL backup & restore
- **Stage 7 (Pending):** Production observability, Langfuse / OpenTelemetry LLM tracing, and post-launch OpenAI vs. Gemini benchmark lock (`DEC-059`)
- **Stage 8+ (v2 Expansion):** Python + FastAPI AI service, `pgvector` + RAG / Embeddings, ML/DL workflows, and Recruiter Engagement Insights (Stage 9)

---

## Architecture Direction

TARA starts as a **Modular Monolith** inside `apps/api`, keeping domain boundaries clean between Portfolio/CMS modules and AI Career Assistant modules so AI workloads can later be extracted or extended into a dedicated Python AI Service without rewriting core modules.

---

## Repository Structure

```text
tara/
├── apps/
│   ├── web/               # Nuxt 4 + Vue 3 + Tailwind CSS v4 + @nuxt/ui + Three.js frontend
│   └── api/               # Express 5 + TypeScript + Prisma 7 backend
├── packages/
│   └── contracts/         # @tara/contracts shared Zod v4 schemas, enums & DTO types
├── e2e/                   # Committed Playwright E2E test suite
├── docs/                  # Product spec, architecture, design system & decision records
├── _ai/                   # Multi-model project vision, journey, tasks, and handoff
├── AGENTS.md              # Root engineering and AI collaboration guidelines
├── docker-compose.yml     # Local PostgreSQL 16 + Redis 7 services
├── playwright.config.ts   # Playwright E2E configuration
├── pnpm-workspace.yaml
└── package.json
```

---

## Getting Started

### Prerequisites
- **Node.js** `>= 20` (developed on Node v24)
- **pnpm** (`11.x`)

### Installation

```bash
pnpm install
```

### Environment & Database Setup

Start local PostgreSQL and Redis via Docker Compose, configure environment files, and run migrations/seed:

```bash
cp apps/api/.env.example apps/api/.env
docker compose up -d
pnpm --dir apps/api db:migrate
pnpm --dir apps/api db:seed
```

### Workspace Commands

Run from the repository root:

```bash
# Build @tara/contracts and run frontend + backend in parallel
pnpm dev

# Run only the Nuxt frontend (apps/web)
pnpm dev:web

# Run only the Express API (apps/api) — exposes GET /health & /api-docs (dev)
pnpm dev:api

# Type-check @tara/contracts, apps/api (tsc), and apps/web (vue-tsc)
pnpm typecheck

# Build @tara/contracts, apps/api, and apps/web
pnpm build

# Run unit & security hygiene tests (DB-free)
pnpm test

# Run PostgreSQL integration & tenant-isolation tests (requires Docker Postgres)
pnpm --filter api test:db

# Run Playwright E2E suite against production builds (uses isolated tara_e2e DB)
pnpm test:e2e
```

---

## Production Deployment (Stage 6)

Production deployment (`DEC-040`, `DEC-060`) packages `apps/api` and `apps/web` as multi-stage Docker images published to GHCR and orchestrated via [`docker-compose.prod.yml`](docker-compose.prod.yml) behind a Same-Origin Nginx Reverse Proxy with Let's Encrypt TLS (`infra/nginx/`), daily PostgreSQL off-site backups to Cloudflare R2 (`infra/scripts/`), and GitHub Actions CI/CD (`.github/workflows/ci.yml`, `.github/workflows/deploy.yml`).

- Environment template: [`.env.prod.example`](.env.prod.example)
- Active Stage 6 checklist: [`_ai/tasks/stage-6.md`](_ai/tasks/stage-6.md)

---

## Documentation

- [Product Specification](docs/product-spec.md)
- [Architecture Overview](docs/architecture.md)
- [Design System Specification](docs/design-system.md)
- [Data Model Specification](docs/data-model.md)
- [API Specification](docs/api-spec.md)
- [AI & LLM Design](docs/ai-design.md)
- [Test Strategy & AI QA](docs/test-strategy.md)
- [Technical Decisions Log](docs/decisions.md)
- [End-to-End Journey](_ai/journey.md)
