# TARA — Architecture Overview

## 1. Repository Layout

```text
tara/
├── AGENTS.md                  # Root AI guidelines (single source of truth)
├── CLAUDE.md                  # Thin pointer to AGENTS.md for Claude Code
├── pnpm-workspace.yaml        # Workspace definition (apps/*, packages/*)
├── package.json               # Root scripts and workspace orchestration
├── .agents/                   # Portable agent skills
├── _ai/                       # Multi-model session handoff and task tracking
├── docs/                      # Product, architecture, and decision records
├── packages/                  # Reserved for shared packages if needed later
└── apps/
    ├── web/                   # Nuxt 4 + Vue 3 + TypeScript + Tailwind CSS v4
    └── api/                   # Node.js + Express 5 + TypeScript (CommonJS)
```

## 2. Architectural Direction

- **Initial Architecture:** **Modular Monolith** inside `apps/api`.
  - Keep domain boundaries clean (e.g., Portfolio/CMS modules separate from AI Career Assistant modules) so features remain decoupled without distributed-system overhead.
- **Future Extensibility:**
  - Structure AI orchestration behind clear internal service boundaries so heavy AI/ML workloads (e.g., Python AI Service, Machine Learning pipelines, or Custom Models) can be introduced or extracted later without rewriting core Portfolio/CMS modules.

## 3. Current Technical Baseline

- **Frontend (`apps/web`):**
  - Nuxt `^4.7.1`, Vue `^3.5.46`, Vue Router `^5.5.3`
  - Tailwind CSS `^4.3.5` configured via `@tailwindcss/vite` in `nuxt.config.ts` and `app/assets/css/main.css`
- **Backend (`apps/api`):**
  - Express `^5.3.0`, `cors`, `helmet`, `morgan`, `dotenv`
  - TypeScript `^7.0.2` with `"type": "commonjs"`, `"module": "nodenext"`, `"moduleResolution": "nodenext"`
  - Minimal bootstrap entrypoint at `apps/api/src/index.ts` exposing `GET /health`
- **Planned Data & AI Layers (Not Yet Installed/Designed):**
  - PostgreSQL + Prisma ORM
  - LLM API integration (OpenAI, Gemini, etc.)

## 4. Open Architectural Decisions

To be analyzed and confirmed before feature implementation:
- Internal module layout of `apps/api`
- PostgreSQL + Prisma schema design
- API contract style and validation approach between `apps/web` and `apps/api`
- Authentication & session handling for Admin CMS and AI Assistant routes
- LLM provider abstraction and prompt/response storage strategy
