# TARA — Personal Portfolio & AI Career Platform

> **TARA** is a full-stack Personal Portfolio, Admin CMS, and AI Career Assistant built to showcase engineering work to an international tech audience while serving as a practical platform for LLM and AI engineering.

## Project Status

- **Current Stage:** Stage 1 completed (`Done` — Product Spec, Modular Monolith Architecture, API/AI/Test Specs & 15-Entity Data Model) → Moving into **Stage 2** (`Local Infrastructure & Core Boilerplate`).
- **Roadmap:** See [`_ai/journey.md`](_ai/journey.md) for the end-to-end development journey from foundation to production deployment and future AI expansion.

---

## Core Scope

1. **Personal Portfolio & Admin CMS**
   - Public portfolio showcasing personal profile, technical skills (with proficiency levels), work experience, projects (with optional YouTube/Vimeo video demo), education, certifications, and a contact form.
   - Dedicated Admin CMS with `DRAFT`/`PUBLISHED` workflow, append-only `PortfolioRevision` history, contact inbox, and Cloudflare R2 media uploads via Presigned URLs.
2. **AI Career Assistant**
   - Single primary LLM provider in V1 behind an `LLMProvider` abstraction to ingest Job Descriptions (paste, PDF extraction, SSRF-safe URL fetch), run deep 18-section evidence-mapped compatibility analysis with deterministic hybrid scoring, recommend skill growth, and generate/manage multi-version tailored CVs (form edit, 2 ATS templates, Print-to-PDF & Markdown export) without mutating the base profile.

---

## Tech Stack

### Current Baseline
- **Monorepo & Package Manager:** `pnpm` workspaces
- **Frontend (`apps/web`):** Vue 3, Nuxt 4, TypeScript, Tailwind CSS v4 (`@tailwindcss/vite`)
- **Backend (`apps/api`):** Node.js, Express 5, TypeScript, `tsx`

### Planned (Designed in Stage 1, Implementing from Stage 2+)
- **Database & ORM:** PostgreSQL, Prisma ORM (15 entities, `ownerId` multi-user readiness)
- **Media Storage:** Cloudflare R2 via `StorageProvider` abstraction (Presigned URLs)
- **AI Integration:** Single primary LLM provider behind `LLMProvider` (OpenAI provisional candidate, benchmarked in Stage 4)
- **Infrastructure & Deployment:** Docker, Docker Compose, Nginx, CI/CD
- **Future v2 Expansion:** Python + FastAPI AI service, RAG / Embeddings, and custom ML/DL workflows

---

## Architecture Direction

TARA starts as a **Modular Monolith** inside `apps/api`, keeping domain boundaries clean between Portfolio/CMS modules and AI Career Assistant modules so AI workloads can later be extracted or extended into a dedicated Python AI Service without rewriting core modules.

---

## Repository Structure

```text
tara/
├── apps/
│   ├── web/               # Nuxt 4 + Vue 3 + Tailwind CSS v4 frontend
│   └── api/               # Express 5 + TypeScript backend
├── packages/              # Reserved for shared workspace packages
├── docs/                  # Product spec, architecture, and decision records
├── _ai/                   # Multi-model project vision, journey, tasks, and handoff
├── AGENTS.md              # Root engineering and AI collaboration guidelines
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

### Environment Setup

Copy the API example environment file before running the backend:

```bash
cp apps/api/.env.example apps/api/.env
```

### Workspace Commands

Run from the repository root:

```bash
# Run frontend and backend in parallel
pnpm dev

# Run only the Nuxt frontend (apps/web)
pnpm dev:web

# Run only the Express API (apps/api) — exposes GET /health
pnpm dev:api

# Type-check the API workspace
pnpm typecheck

# Build all apps (api and web)
pnpm build
```

---

## Documentation

- [Product Specification](docs/product-spec.md)
- [Architecture Overview](docs/architecture.md)
- [Data Model Specification](docs/data-model.md)
- [API Specification](docs/api-spec.md)
- [AI & LLM Design](docs/ai-design.md)
- [Test Strategy & AI QA](docs/test-strategy.md)
- [Technical Decisions Log](docs/decisions.md)
- [End-to-End Journey](_ai/journey.md)
