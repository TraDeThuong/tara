# Session Handoff

- **Last Updated:** 2026-12-06
- **Current Journey Position:** Stage 1 (`Done`) → Next: **Stage 2 — Local Infrastructure & Core Boilerplate (Dockerized Dev)** (not started yet; expand `_ai/tasks/stage-2.md` when starting Stage 2)
- **Key Context Files:** Read `AGENTS.md`, `_ai/vision.md`, `_ai/learning-profile.md`, `_ai/journey.md`, `_ai/tasks/stage-1.md`, `docs/product-spec.md`, `docs/architecture.md`, `docs/data-model.md`, `docs/api-spec.md`, `docs/ai-design.md`, `docs/test-strategy.md`, and `docs/decisions.md`.

## 1. Completed in This Session

1. **Stage 1 Completed (`DEC-007`–`DEC-030`):**
   - **Portfolio & Admin CMS (`DEC-007`–`DEC-011`, `DEC-018`–`DEC-021`, `DEC-030`):** Profile/Bio, Skills (`CORE`/`PROFICIENT`/`EXPLORING`), Work Experience, Projects (optional YouTube/Vimeo video demo + custom thumbnail), Education, Certifications, Contact Form + Admin Inbox, `DRAFT`/`PUBLISHED` backend enforcement, append-only `PortfolioRevision` timeline (`beforeJson`/`afterJson` + `summary` recorded on Admin CMS writes for history + v1.1 AI Learning & Growth Review), Cloudflare R2 Presigned URLs (`PENDING` → `ATTACHED`), DB-backed Opaque `HttpOnly` Cookie Session (`scrypt`), and `ownerId` multi-user readiness.
   - **Modular Monolith & API Contracts (`DEC-016`–`DEC-017`):** Domain modules (`auth`, `portfolio`, `media`, `contact`, `career-ai`, `shared`), strict `/api/v1/public/*` vs. `/api/v1/admin/*` split, Zod validation, and standardized `{ data }` / `{ error }` envelope documented in `docs/api-spec.md`.
   - **AI Career Assistant (`DEC-012`–`DEC-015`, `DEC-022`–`DEC-029`):**
     - Unified JD Ingestion Pipeline (Paste, transient in-memory PDF extraction separate from `MediaAsset`, SSRF-safe URL fetch + `NEEDS_REVIEW`/`READY` user review & edit, cached `structuredRequirementsJson`).
     - Deterministic Hybrid Scoring (`35/25/20/10/10` with `NOT_APPLICABLE` re-normalization, separating `NOT_EVIDENCED` from `NOT_MET`, never elevating `INFERRED` to `MANDATORY`) + 18-section `CompatibilityReportSchema` + `sourceId` verification + immutable `profileSnapshotJson`.
     - Structured Multi-Version Tailored CV (`CvContent` JSON, 2 curated ATS templates, form editing + live preview, monotonic `TailoredCvVersion` history, Browser Print-to-PDF & Copy Markdown in V1; DOCX deferred to v1.1).
     - `LLMProvider` abstraction with OpenAI as provisional V1 candidate pending Stage 4 benchmark on the 10–12 JD Evaluation Dataset (`docs/test-strategy.md`), plus untrusted-JD prompt injection defense.
2. **Documentation & Learning Artifacts:**
   - Finalized `docs/product-spec.md`, `docs/architecture.md`, `docs/data-model.md` (15 entities, 11 enums — conceptual spec only, no `schema.prisma` yet), `docs/api-spec.md`, `docs/ai-design.md`, `docs/test-strategy.md`, `docs/decisions.md` (`DEC-001`–`DEC-030`), `AGENTS.md`, `_ai/journey.md`, `_ai/tasks/stage-1.md`, `_ai/handoff.md`.
   - Created 5 Vietnamese study notes in `_learning/stage-1/` (`01` through `05`) plus `_learning/tools-and-services.md`.

## 2. Verification Status

- Stage 1 is strictly a **specification & architecture design stage** (zero application source code, `schema.prisma`, or migrations written yet).
- Cross-document audit completed across all `docs/` and `_ai/` files with no conflicting `DEC` records.
- `pnpm typecheck` and `pnpm build` last passed at Stage 0 completion.

## 3. Open Decisions & Next Immediate Step

- **All Stage 1 decisions are confirmed.**
- **Next Immediate Step — Start Stage 2 (`Local Infrastructure & Core Boilerplate`):**
  1. Break down Stage 2 micro-tasks into `_ai/tasks/stage-2.md` and mark Stage 2 `In Progress` in `_ai/journey.md`.
  2. Set up Docker & Docker Compose for PostgreSQL (volumes, healthchecks, env separation).
  3. Initialize Prisma ORM (`schema.prisma` implementing the 15 entities from `docs/data-model.md`), run initial migration, and create a seed script for the single V1 `OWNER` account + initial portfolio sample/base records.
  4. Implement `apps/api` core foundation (`shared/config/env.ts` with Zod, structured logging, `AppError` + Express 5 global error handler, `validateRequest` middleware) and `apps/web` typed API client setup.

## 4. Technical Notes for Next Model / Session

- `apps/api` uses TypeScript `^7.0.2` with `"type": "commonjs"`, `"module": "nodenext"`, and `"moduleResolution": "nodenext"`. Do not switch back to `moduleResolution: "node"`.
- V1 CV export is strictly **Browser Print-to-PDF + Copy Markdown** (`DEC-014`); **DOCX** is deferred to v1.1.
- All project code, docs, comments, and `_ai/` files must be written in **English**; `_learning/` study notes are written in **Vietnamese**.
