# TARA — Architecture Overview

> **Related Specifications:** [Product Spec](product-spec.md) · [Data Model](data-model.md) · [API Spec](api-spec.md) · [AI & LLM Design](ai-design.md) · [Test Strategy](test-strategy.md) · [Decisions Log](decisions.md)

## 1. Repository Layout

```text
tara/
├── AGENTS.md                  # Root AI guidelines (single source of truth)
├── CLAUDE.md                  # Thin pointer to AGENTS.md for Claude Code
├── pnpm-workspace.yaml        # Workspace definition (apps/*, packages/*)
├── package.json               # Root scripts and workspace orchestration
├── .agents/                   # Portable agent skills
├── _ai/                       # Multi-model session handoff and task tracking
├── docs/                      # Product, architecture, data model, API, AI, test & decision records
├── packages/                  # Reserved for shared packages if needed later
└── apps/
    ├── web/                   # Nuxt 4 + Vue 3 + TypeScript + Tailwind CSS v4
    └── api/                   # Node.js + Express 5 + TypeScript (CommonJS)
```

## 2. Architectural Direction

- **Initial Architecture:** **Modular Monolith** inside `apps/api`.
  - Domain modules are self-contained (`auth`, `portfolio`, `media`, `contact`, `career-ai`) with shared cross-cutting primitives in `shared/`.
  - Cross-module reads go through explicit service interfaces (e.g., `career-ai` reads owner portfolio snapshots via `profile-snapshot.port.ts`) rather than reaching into internal tables or mutating another module's data.
- **Multi-User / SaaS Readiness (Without V1 Scope Creep):**
  - V1 serves a single owner in production, but every user-owned domain record carries `ownerId` and all Admin/AI service queries enforce `ownerId = req.auth.userId` at the backend boundary.
  - Public portfolio queries enforce `status = PUBLISHED` (and `ownerId` scoping so public routes can transition from single-owner default lookup to `/u/:slug` lookup later).
- **Provider Abstractions:**
  - **Storage Provider (`StorageProvider`):** Media uploads/deletions go through an internal interface, implemented in V1 with **Cloudflare R2** using **Presigned URLs** and PostgreSQL `MediaAsset` metadata tracking (strictly for public portfolio images — separate from private JD PDFs).
  - **LLM Provider (`LLMProvider`):** AI orchestration sits behind an internal `LLMProvider` interface and single active backend adapter configured via `.env`. Heavy AI/ML workloads (Python AI Service, RAG, queues) can be extracted in Stage 8 (v2) without rewriting core Portfolio/CMS modules.

## 3. `apps/api` Modular Monolith Layout & API Conventions (`Confirmed`)

### 3.1 Internal Module Structure
```text
apps/api/src/
├── index.ts                 # HTTP server bootstrap, dev URLs & graceful shutdown
├── app.ts                   # Express 5 app, global middlewares, /health, dev /api-docs, route mounting
├── routes/
│   └── v1.ts                # /api/v1 router mount point
├── shared/
│   ├── config/env.ts        # Fail-fast Zod-validated environment configuration
│   ├── db/prisma.ts         # PrismaClient + pg.Pool singleton
│   ├── errors/              # AppError hierarchy & global error handler (Express 5 native async)
│   ├── logging/logger.ts    # pino + pino-http structured logging with secret redaction
│   ├── middleware/          # requireAuth, validateRequest, rateLimiters
│   ├── openapi/registry.ts  # Zod-first OpenAPI 3.0 registry (cookieAuth & shared schemas)
│   └── types/               # Common ApiResponse, pagination, RequestContext (ownerId)
└── modules/
    ├── auth/                # Login, logout, current user, DB-backed Session guard
    ├── portfolio/           # Public (PUBLISHED only) + Admin CRUD (Profile, Skill, Exp, Project, Edu, Cert)
    ├── media/               # StorageProvider, R2StorageProvider, presign/delete (images only)
    ├── contact/             # Public submit + Admin inbox (list, detail, read, delete)
    └── career-ai/           # Ingestion (PDF/URL/SSRF), LLMProvider, hybrid scoring, CV versions
```

### 3.2 API Prefix Split, Validation & Response Envelope
- Full contract details live in [docs/api-spec.md](api-spec.md).
- `/api/v1/public/*` (read-only `PUBLISHED` portfolio + contact submit) is isolated from `/api/v1/admin/*` (`requireAuth` + `ownerId` scoping).
- **Zod** validates HTTP inputs, startup `env`, and structured LLM outputs.
- Standard responses: `{ "data": ..., "meta"?: ... }` and `{ "error": { "code", "message", "details"? } }`.

## 4. Key Domain Flows & Security Summary

### 4.1 Media Storage Lifecycle & Revision Timeline (`PENDING` → `ATTACHED`, `DEC-030`)
- **Upload-on-Save (`PENDING` → `ATTACHED`):** Admin previews images locally (`URL.createObjectURL`), requests a Presigned URL on Save, uploads directly to R2, and saves the parent entity atomically in `prisma.$transaction`. Public URLs resolve via `R2_PUBLIC_BASE_URL` (`r2.dev` in dev, Custom Domain in prod).
- **Append-Only `PortfolioRevision` (`DEC-030`):** Every Admin CMS portfolio write appends a `PortfolioRevision` (`beforeJson`/`afterJson`, `action`, `summary`) inside the same `prisma.$transaction`, preserving historical text data from V1 for future v1.1 LLM Learning & Growth Review without altering V1 `career-ai` scope.

### 4.2 Pragmatic i18n Readiness
- English-first columns + `defaultLocale = 'en'` on `Profile`; translation tables or locale maps deferred to v2.

### 4.3 Authentication, Security & Privacy Boundaries (`Confirmed`)
- **Auth (`DEC-020`):** DB-backed opaque `HttpOnly` cookie session (storing SHA-256 `tokenHash` in PostgreSQL `Session`) + `crypto.scrypt` password hashing + `timingSafeEqual` + Nuxt SSR cookie forwarding.
- **Tenant & Perimeter Defense (`DEC-021`):** `ownerId` derived strictly from validated `Session`; strict `WEB_ORIGIN` CORS (`credentials: true`); `SameSite=Lax` + `Origin` header CSRF checks; zone-based rate limits (`/auth/login`, `/public/contact`, `/admin/career-ai/*`).
- **JD Ingestion & Prompt Injection Defense (`DEC-012`, `DEC-027`, `DEC-029`):**
  - PDF uploads validated by MIME + `%PDF-` magic bytes + 5MB cap, extracted transiently in memory (never placed in public `MediaAsset`).
  - URL fetches guarded by SSRF IP/DNS/redirect/timeout/size controls with HTML sanitization and zero JS execution.
  - JDs treated as **untrusted data** inside explicit prompt delimiters; zero tool-calling on analysis prompts; sensitive PII/API keys masked from structured logs.

### 4.4 AI Career Assistant Architecture (See [docs/ai-design.md](ai-design.md))
- **Pipeline:** `Input → Validation → Extraction → Normalization → Quality Check → Persistence (NEEDS_REVIEW/READY) → User Review/Edit → JD Structuring (cached by contentHash) → Compatibility Analysis / Tailored CV`.
- **Scoring & Grounding:** Hybrid deterministic scoring (`35/25/20/10/10` starter weights with `NOT_APPLICABLE` re-normalization, separating `NOT_EVIDENCED` from `NOT_MET`), strict 18-section `CompatibilityReportSchema`, backend `sourceId` verification, and immutable `profileSnapshotJson` on `CompatibilityAnalysis`.
- **Structured CV & Export (`DEC-014`):** `CvContent` JSON separated from 2 curated ATS Vue templates, form editing + live preview, monotonic `TailoredCvVersion` history, Browser Print-to-PDF (`@media print`) + Copy Markdown in V1 (DOCX deferred to v1.1).

## 5. High-Level Career AI Implementation Phases (Stage 4 Preview)

*(Detailed Stage 4 micro-tasks will be expanded into `_ai/tasks/stage-4.md` only upon entering Stage 4, per `_ai/journey.md` rules).*

1. **Phase 4A — Contracts, LLM Provider & Benchmark:** Zod contracts (`StructuredJd`, `CompatibilityReport`, `CvContent`), `LLMProvider` interface + provisional OpenAI adapter, benchmark run on the 10–12 JD Evaluation Dataset.
2. **Phase 4B — JD Ingestion & Processing Pipeline:** Paste normalizer, PDF extractor (`pdf-parse` + quality warnings), SSRF-safe URL fetcher, and JD review/edit endpoints + Nuxt UI.
3. **Phase 4C — Compatibility Engine & Report UI:** JD structurer (`contentHash` cache), `profile-snapshot.port`, deterministic hybrid scoring, `sourceId` verifier, immutable snapshot persistence, and 18-section report/evidence UI.
4. **Phase 4D — Tailored CV Builder & Export:** Grounded CV generator, monotonic versioning (`prisma.$transaction`), split Form Editor + 2 ATS Live Preview templates, Print-to-PDF `@media print` view + Copy Markdown.
5. **Phase 4E — AI Evaluation & Hardening (Leads into Stage 5):** Automated tests for SSRF, prompt injection, grounding, concurrency, and acceptance gates.

## 6. Current Technical Baseline

- **Frontend (`apps/web`):** Nuxt `^4.7.1`, Vue `^3.5.46`, Vue Router `^5.5.3`, Tailwind CSS `^4.3.5` (`@tailwindcss/vite`)
- **Backend (`apps/api`):** Express `^5.3.0`, `cors`, `helmet`, `morgan`, `dotenv`, TypeScript `^7.0.2` (`"type": "commonjs"`, `"module": "nodenext"`, `"moduleResolution": "nodenext"`)
- **Planned Infrastructure & Services (Not Yet Installed/Configured):** PostgreSQL + Prisma ORM, Cloudflare R2, LLM API (`LLMProvider` with OpenAI provisional candidate pending benchmark)

## 7. Stage 1 Architecture Sign-Off

All Stage 1 architectural, security, AI, API, and data modeling decisions (`DEC-007`–`DEC-030`) are **confirmed** and ready for **Stage 2 (Local Infrastructure & Core Boilerplate)** implementation.
