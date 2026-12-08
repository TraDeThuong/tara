# TARA — Personal Portfolio & AI Career Platform

> **TARA** is a full-stack Personal Portfolio, Admin CMS, and AI Career Assistant built to showcase engineering work to an international tech audience while serving as a practical platform for LLM and AI engineering.

## Project Status

- **Current Stage:** Stage 2 (`Done`) → **Stage 3 (`In Progress`: Steps `3.0`–`3.7.2` `Done`; Step `3.8` automated verification & learning notes `Done` — awaiting owner manual browser walkthrough) — Core Product MVP: Personal Portfolio & Admin CMS**
- **Roadmap:** See [`_ai/journey.md`](_ai/journey.md) for the end-to-end development journey and [`_ai/tasks/stage-3.md`](_ai/tasks/stage-3.md) for active Stage 3 tasks.

---

## Core Scope

1. **Personal Portfolio & Admin CMS**
   - Public portfolio showcasing personal profile, technical skills (with proficiency levels and up to 5 featured Core Stack highlights), work experience, projects (with optional YouTube/Vimeo video demo), education, certifications, a contact form, and a personal Journal Showcase & Blog (`/journal` & `/journal/[slug]`).
   - Dedicated Admin CMS with `DRAFT`/`PUBLISHED` workflow, structured YAML/JSON single & bulk import, 2-tab Journal CMS (`/admin/journal`), append-only `PortfolioRevision` history, contact inbox, and Cloudflare R2 media uploads via Presigned URLs.
2. **AI Career Assistant**
   - Single primary LLM provider in V1 behind an `LLMProvider` abstraction to ingest Job Descriptions (paste, PDF extraction, SSRF-safe URL fetch), run deep 18-section evidence-mapped compatibility analysis with deterministic hybrid scoring, recommend skill growth, and generate/manage multi-version tailored CVs (form edit, 2 ATS templates, Print-to-PDF & Markdown export) without mutating the base profile.

---

## Tech Stack

### Implemented Baseline
- **Monorepo & Package Manager:** `pnpm` workspaces (`apps/*`, `packages/*`)
- **Shared Contracts (`packages/contracts`):** `@tara/contracts` — dual ESM/CJS TypeScript + Zod v4 schemas & DTO types
- **Frontend (`apps/web`):** Vue 3, Nuxt 4, TypeScript (`vue-tsc`), Tailwind CSS v4 (`@tailwindcss/vite`), `@nuxt/ui` v4 (`/admin/**` scoped), Three.js, GSAP
- **Backend (`apps/api`):** Node.js, Express 5, TypeScript (CommonJS), `tsx`, `pino`, `express-rate-limit`, `nodemailer` (Gmail SMTP notifications), Zod + OpenAPI 3.0 (`/api-docs` in dev)
- **Database & ORM:** PostgreSQL 16 (Docker Compose in dev), Prisma 7 (`@prisma/adapter-pg`), opaque `HttpOnly` cookie sessions (`scrypt` + SHA-256)
- **Media Storage:** Cloudflare R2 via `StorageProvider` abstraction (`@aws-sdk/client-s3` Presigned URLs + `HeadObject` verification)

### Planned (Stage 4+)
- **AI Integration:** Single primary LLM provider behind `LLMProvider` (benchmarked in Stage 4)
- **Infrastructure & Deployment:** Production Dockerfiles, Nginx reverse proxy, CI/CD
- **Future v2 Expansion:** Python + FastAPI AI service, RAG / Embeddings, and custom ML/DL workflows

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
├── docs/                  # Product spec, architecture, design system & decision records
├── _ai/                   # Multi-model project vision, journey, tasks, and handoff
├── AGENTS.md              # Root engineering and AI collaboration guidelines
├── docker-compose.yml     # Local PostgreSQL 16 service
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

Start local PostgreSQL via Docker Compose, configure environment files, and run migrations/seed:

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
```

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
