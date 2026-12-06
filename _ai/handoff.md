# Session Handoff

- **Last Updated:** 2026-12-06
- **Current Journey Position:** Stage 2 (`Done`) → **Stage 3 (`In Progress`: Steps `3.0`, `3.1`, `3.2` `Done`; Next: Step `3.3`) — Core Product MVP: Personal Portfolio & Admin CMS**
- **Key Context Files:** Read `AGENTS.md`, `_ai/vision.md`, `_ai/learning-profile.md`, `_ai/journey.md`, `_ai/tasks/stage-3.md`, `docs/product-spec.md`, `docs/architecture.md`, `docs/data-model.md`, `docs/api-spec.md`, `docs/ai-design.md`, `docs/design-system.md`, `docs/decisions.md`, and `docs/test-strategy.md`.

## 1. Completed in This Session

1. **Step `3.0` — Architecture Audit & Stage 3 Foundation (`DEC-038`–`DEC-042`):**
   - `DEC-038`: Created `packages/contracts` (`@tara/contracts`) with dual ESM (`dist/esm`) + CommonJS (`dist/cjs`) TypeScript builds sharing Zod v4 schemas, enums, and DTO types across `apps/api` and `apps/web`; enabled full-workspace `pnpm typecheck` including `vue-tsc` (`nuxt typecheck`) on `apps/web` (`typescript ~5.9.3`).
   - `DEC-039`: Scoped `<UApp>` strictly inside `apps/web/app/layouts/admin.vue` (`/admin/**`), created portal-free `layouts/default.vue` and `layouts/print.vue`, and standardized theme state on `@nuxt/ui`'s `useColorMode()`.
   - `DEC-040`: Added validated `TRUST_PROXY` env configuration (`app.set('trust proxy', env.TRUST_PROXY)`), `256kb` JSON body limit, startup `extend-zod.ts` OpenAPI bootstrap, and Same-Origin Nginx Reverse Proxy alignment (`NUXT_API_BASE`).
   - `DEC-041`–`DEC-042`: Added `apps/api/src/shared/cache/memory-cache.ts` (`MemoryCache<T>`), `apps/api/src/shared/jobs/maintenance.ts` (periodic expired `Session` cleanup + `registerMaintenanceTask`), `rate-limiters.ts`, `csrf-origin.ts`, `utils/cookie.ts`, and Prisma migration `20261206125333_audit_schema_indexes_and_llm_cost`.
2. **Step `3.2` — Design System Foundation & Studio (`DEC-043`, `docs/design-system.md`):**
   - Locked **Crystal Light (`light` default)** + **Cosmic Ice (`dark` toggle)** palette (`apps/web/nuxt.config.ts`, `apps/web/app/assets/css/main.css`), 3-role typography (`Orbitron`, `Plus Jakarta Sans`, `JetBrains Mono`), `useGsap.ts`, Three.js `<ClientOnly>` `CosmicCanvas.vue` + scenes, and reusable `apps/web/app/components/ui/*` primitives (including interactive `CrystalButton.vue` with spotlight, magnetic pull, diagonal shimmer, and rotating conic holo ring, plus global `CrystalCursor.vue`).
   - Built dev-only `/design-system` catalog and `/design-system/studio` interactive configurator (`404` outside dev).
3. **Step `3.1` — Vertical Slice 1: Authentication & Admin Route Guard:**
   - **Shared Contracts:** Added `packages/contracts/src/auth.ts` (`LoginBodySchema`, `AuthUserSchema`, `AuthSessionDataSchema`, inferred DTO types).
   - **Backend Auth & Guard:** Implemented `apps/api/src/modules/auth/{auth.service.ts,auth.routes.ts,auth.openapi.ts}` + `apps/api/src/shared/middleware/require-auth.ts`, mounted at `/api/v1/admin/auth/{login,logout,me}` with `authLoginLimiter`, `csrfOriginCheck`, `scrypt` password verification (with dummy hash timing mitigation), and SHA-256 `Session` tokens in PostgreSQL (`DEC-020`).
   - **Frontend Auth, Admin Shell & 3D Holographic Login:** Implemented `useAuth.ts`, `middleware/auth.ts`, dual-mode `layouts/admin.vue`, `/admin/index.vue` dashboard stub, and modular 3D holographic `/admin/login` (`login.vue` + `OrbChamber.vue` + `FormPanel.vue` + `PedestalBase.vue`) powered by Three.js (`InteractiveCosmicOrb.vue` 360° quaternion drag + `MetallicPedestalScene.vue` with Dark Mode volumetric projector lighting and Crystal Light iridescent prism backdrop).
4. **Local Study & Daily Notes (gitignored):**
   - Added Vietnamese study notes in `_learning/stage-2/`, `_learning/architecture-audit/`, and `_learning/stage-3/` (`01-fe-be-communication-architecture.md`, `02-authentication-opaque-sessions-and-nuxt-ssr-guard.md`) plus `_daily/2026-12-06.md`.

## 2. Verification Status

- `tara-postgres` healthy (`127.0.0.1:5434`); Prisma migration `20261206125333_audit_schema_indexes_and_llm_cost` applied and `db:seed` owner user present.
- Full-workspace `pnpm typecheck` (`@tara/contracts`, `apps/api`, `apps/web` `vue-tsc`) and `pnpm build` (ESM+CJS contracts, `apps/api` `tsc`, `apps/web` Nuxt SSR bundle) verified passing with zero errors.
- Auth API + PostgreSQL 8-case smoke test passed (OpenAPI `/api-docs.json` paths, `401` unauth `/me`, `401 INVALID_CREDENTIALS`, `200` login with `HttpOnly; SameSite=Lax` cookie, `200` auth `/me`, `403 CSRF_ORIGIN_MISMATCH`, `204` logout + DB revocation, `401` on reused cookie).
- Live SSR check passed: `GET /admin/login` (`200`), unauthenticated `GET /admin` (`302` → `/admin/login`).

## 3. Open Decisions & Next Immediate Step

- **Next Immediate Step:**
  - Proceed to **Step `3.3` (Vertical Slice 2A — Portfolio Backend APIs, `MemoryCache` & `PortfolioRevision` Audit Trail)** in `_ai/tasks/stage-3.md` (`packages/contracts/src/portfolio.ts` → `revision.service.ts` → `portfolio.public.ts` + `portfolio.admin.ts` → OpenAPI & Swagger verification).
- **UI Note:** Public Portfolio `/` (`apps/web/app/pages/index.vue`) currently holds the Step `3.2` baseline placeholder; real DB-backed Public Portfolio & Admin CMS UI will be built in Step `3.4`.

## 4. Technical Notes for Next Model / Session

- Shared schemas/DTOs belong in `packages/contracts/src/` (`@tara/contracts`); run `pnpm --filter @tara/contracts build` (included automatically in root `pnpm dev`, `pnpm typecheck`, and `pnpm build`) after editing contracts.
- Keep `import './shared/openapi/extend-zod.js';` as the first import in `apps/api/src/app.ts` and `registry.ts` so `extendZodWithOpenApi(z)` executes before any `@tara/contracts` schema calls `.openapi()`.
- Admin pages in `apps/web/app/pages/admin/**` must declare `definePageMeta({ layout: 'admin' })` so they mount inside `<UApp>`. Use `useColorMode()` from `@nuxt/ui` for Dark/Light theme switching (do not create a separate `useTheme` composable).
- **Critical Vue 3.5 + Tailwind v4 CSS Rule:** Never write `:global(.dark) .<class>` inside `<style scoped>` — Tailwind v4's CSS pipeline strips the scoped suffix down to bare `.dark { ... }` on `<html>`. Always put `html.dark .<class>` rules inside an unscoped `<style>` block.
- Never execute external HTTP calls (LLM API, R2 `HeadObject`/`DeleteObject`, URL fetches) inside `prisma.$transaction`.
