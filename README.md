# TARA — Personal Portfolio & AI Career Platform

> **TARA** is a full-stack Personal Portfolio, Admin CMS, and AI Career Assistant built to showcase engineering work to an international tech audience while serving as a practical platform for LLM and AI engineering.

## Project Status

- **Current Stage:** Stage 0 completed (Monorepo & Workspace Setup) → Moving into **Stage 1** (Product Specification, Modular Monolith Architecture & Database Design).
- **Roadmap:** See [`_ai/journey.md`](_ai/journey.md) for the end-to-end development journey from foundation to production deployment and future AI expansion.

---

## Core Scope

1. **Personal Portfolio & Admin CMS**
   - Public portfolio showcasing personal profile, technical skills, work experience, and projects.
   - Dedicated Admin CMS to manage portfolio content without editing source code.
2. **AI Career Assistant**
   - Multi-LLM integration (OpenAI, Gemini, Claude) to analyze Job Descriptions (JDs), match them against the owner's profile, evaluate compatibility, explain strengths and gaps, recommend skill growth, and generate tailored CVs per role.

---

## Tech Stack

### Current Baseline
- **Monorepo & Package Manager:** `pnpm` workspaces
- **Frontend (`apps/web`):** Vue 3, Nuxt 4, TypeScript, Tailwind CSS v4 (`@tailwindcss/vite`)
- **Backend (`apps/api`):** Node.js, Express 5, TypeScript, `tsx`

### Planned (Stage 1+)
- **Database & ORM:** PostgreSQL, Prisma
- **AI Integration:** LLM APIs (OpenAI, Gemini, Claude) behind a clean provider abstraction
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
- [Technical Decisions Log](docs/decisions.md)
- [End-to-End Journey](_ai/journey.md)
