# Stage 3 — Core Product MVP: Personal Portfolio & Admin CMS (`In Progress`)

**Goal:** Deliver the complete Public Portfolio and authenticated Admin CMS backed by PostgreSQL and Cloudflare R2 using **Vertical Slices** (each slice connects `@tara/contracts` → Backend → OpenAPI → Frontend Composable → Live UI end-to-end).

**Confirmed Decisions:** `DEC-035`–`DEC-044` (`@tara/contracts` dual ESM/CJS shared schemas + `vue-tsc`, `<UApp>` scoped to `layouts/admin.vue` + unified `@nuxtjs/color-mode`, pure Tailwind CSS v4 for Public/Print, `TRUST_PROXY` + Same-Origin Nginx topology, `MemoryCache` on `/public/portfolio`, R2 `HeadObject` verification + replaced-asset deletion + periodic `maintenance.ts`, Crystal Light design system `DEC-043`, password change with session rotation `DEC-044`).

---

- [x] **3.0 Stage 3 Foundation, Shared Contracts & Architectural Hardening**
  - [x] **Shared Contracts Package (`packages/contracts` — `DEC-038`):** Create `@tara/contracts` with dual `dist/esm` + `dist/cjs` builds exporting shared API envelopes (`ApiSuccessResponse`, `ApiErrorResponse`, `PaginationQuerySchema`), domain enums, and `HealthCheckResponseSchema`; wire into `apps/api` and `apps/web`
  - [x] **Full-Workspace Type Checking (`DEC-038`):** Install `vue-tsc` + `typescript` (`~5.9.3`) in `apps/web`, add `nuxt typecheck`, and configure root `pnpm typecheck` across `@tara/contracts`, `apps/api`, and `apps/web`
  - [x] **BE Packages & Env Extensions (`apps/api`):** Install `express-rate-limit`, `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`; add validated `TRUST_PROXY`, `SESSION_TTL_DAYS`, `SESSION_COOKIE_NAME`, `MAINTENANCE_INTERVAL_MINUTES`, and grouped `R2_*` config in `env.ts` & `.env.example`
  - [x] **BE Security, Caching & Hygiene Primitives (`apps/api/src/shared/`):**
    - [x] Configure `app.set('trust proxy', env.TRUST_PROXY)`, `256kb` JSON body limit, and startup `extend-zod.ts` OpenAPI bootstrap
    - [x] Add `rate-limiters.ts` (`authLoginLimiter`, `publicContactLimiter` returning `{ error: { code: 'RATE_LIMITED', ... } }` `429`), `csrf-origin.ts` (`Origin`/`Referer` check), and `utils/cookie.ts`
    - [x] Add `cache/memory-cache.ts` (`MemoryCache<T>`) and `jobs/maintenance.ts` (periodic expired `Session` cleanup + `registerMaintenanceTask` hook)
    - [x] Apply Prisma migration `20261206125333_audit_schema_indexes_and_llm_cost` (`Session(expiresAt)` index + LLM cost/structuring telemetry columns)
  - [x] **FE Packages, Scoped Layouts & Color Mode (`apps/web` — `DEC-039`):**
    - [x] Install `@nuxt/ui`, `marked`, `sanitize-html` (`@types/sanitize-html`) and configure `colorMode` (`preference: 'dark'`, `fallback: 'dark'`) + `/admin/**` `noindex` rules in `nuxt.config.ts`
    - [x] Scope `<UApp>` strictly inside `apps/web/app/layouts/admin.vue`, keeping `app.vue`, `layouts/default.vue` (Public), and `layouts/print.vue` (Stage 4 CV Print) portal-free; verify `pnpm typecheck` and `pnpm build` pass cleanly

- [x] **3.1 Vertical Slice 1 — Authentication & Admin Route Guard (`auth` module + `/admin/login`)**
  - [x] **Shared Auth Contracts (`packages/contracts/src/auth.ts`):**
    - [x] Define `LoginBodySchema`, `AuthUserSchema`, and inferred `LoginPayload` / `AuthUser` types in `@tara/contracts` and re-export from `index.ts`
  - [x] **BE Auth Service & Routes (`apps/api/src/modules/auth/`):**
    - [x] Register `/api/v1/admin/auth/{login,logout,me}` in `openApiRegistry` using `@tara/contracts` schemas
    - [x] Implement `auth.service.ts`: verify email + `scrypt` password (`password.ts`), reject inactive users (`isActive === false`), generate 32-byte opaque random token, store SHA-256 `tokenHash` + `expiresAt` + `userAgent`/`ipAddress` in PostgreSQL `Session` (`DEC-020`)
    - [x] Implement `login`, `logout` (delete active `Session` row + clear cookie), and `me` handlers
  - [x] **BE `requireAuth` Middleware (`apps/api/src/shared/middleware/require-auth.ts`):**
    - [x] Read opaque cookie, compute SHA-256 `tokenHash`, lookup valid non-expired `Session` + active `User`, attach `req.auth = { userId, sessionId, role }` (`express.d.ts`), and throw `401 UNAUTHORIZED` on missing/expired/invalid tokens
    - [x] Mount `/api/v1/admin/auth` routes in `apps/api/src/routes/v1.ts` (with `authLoginLimiter` on `/login`, `requireAuth` + `csrfOriginCheck` on `/logout`, `requireAuth` on `/me`)
    - [x] Verify Slice 1 BE via Swagger UI (`/api-docs`) & `curl`: login sets `HttpOnly` cookie, `/me` works with cookie & returns `401` without, `/logout` revokes DB session
  - [x] **FE Auth Composable, Middleware & Login UI (`apps/web`):**
    - [x] Create `apps/web/app/composables/useAuth.ts` importing `AuthUser` / `LoginPayload` from `@tara/contracts`, using SSR-safe `useState<AuthUser | null>('auth-user', () => null)` + `fetchMe()`, `login()`, `logout()` via `useApi()`
    - [x] Create `apps/web/app/middleware/auth.ts` protecting `/admin/**` (calling `fetchMe()` if user state is null, redirecting unauthenticated users to `/admin/login`) and guest check on `/admin/login`
    - [x] Expand `apps/web/app/layouts/admin.vue` inside `<UApp>` (Admin navigation shell: Overview/Profile, Skills, Experiences, Projects, Education, Certifications, Revisions, Inbox + Dark/Light toggle via `useColorMode()` + Logout button + Back to Portfolio link)
    - [x] Build `apps/web/app/pages/admin/login.vue` (`definePageMeta({ layout: 'admin' })`, `@nuxt/ui` `UForm` bound directly to `LoginBodySchema` from `@tara/contracts`, inline error mapping for `INVALID_CREDENTIALS` / `RATE_LIMITED`) and stub `/admin/index.vue`
    - [x] Verify end-to-end Slice 1: login → redirect `/admin` → F5 refresh keeps session via SSR cookie forwarding → logout clears session
  - [x] **Password Change (`DEC-044`):** `ChangePasswordBodySchema` in `@tara/contracts`, `POST /api/v1/admin/auth/change-password` (`csrfOriginCheck` → `requireAuth` → `changePasswordLimiter` → `validateRequest`; re-verify current password, revoke all sessions + rotate cookie in one transaction), OpenAPI registration, `useAuth().changePassword`, `/admin/account` page linked from Sidebar user card and mobile Account sheet

- [x] **3.2 Design System Foundation & Unified Aesthetic Baseline (`docs/design-system.md`, `DEC-043` — Can run before Step `3.1` so Admin & Public share the Design System from the first screen)**
  - [x] **Design Architecture Sign-Off (`docs/design-system.md`):**
    - [x] Lock unified **Futuristic Holographic Glassmorphism × Cosmic 3D Interface** direction: **Crystal Light (`light` default)** + **Cosmic Ice (`dark` toggle)** palette, 3-role typography (`Orbitron`, `Plus Jakarta Sans`, `JetBrains Mono`), `Angular × Soft` glass materiality, `Three.js` + `GSAP` rules, and Two-Phase Iterative Redesign workflow across Public Portfolio & Admin CMS
  - [x] **Frontend Design System Packages, Tokens & Primitives (`apps/web`):**
    - [x] Install `gsap`, `three`, and `-D @types/three` in `apps/web`
    - [x] Update `apps/web/nuxt.config.ts` `colorMode` to `preference: 'light'`, `fallback: 'light'`, `classSuffix: ''` (`DEC-043`) and configure `apps/web/app/app.config.ts` (`primary: 'sky'`, `neutral: 'slate'`)
    - [x] Implement semantic Crystal Light (`:root`) & Cosmic Ice (`.dark`) CSS variables, font tokens, and glass utility classes (`.glass-panel`, `.glass-panel-strong`, `.glass-hud-frame`, `.crystal-gradient-text`) in `apps/web/app/assets/css/main.css`
    - [x] Build reusable UI primitives in `apps/web/app/components/ui/`: `GlassCard.vue`, `CrystalButton.vue`, `SectionFrame.vue`, `SectionHeader.vue`, `SkillChip.vue`, `StatusBadge.vue`, `ThemeToggle.vue`, `EmptyState.vue`
    - [x] Create `apps/web/app/composables/useGsap.ts` (`gsap` + `ScrollTrigger` with `gsap.context()` cleanup and `prefers-reduced-motion` guard)
    - [x] Create `<ClientOnly>` dynamic-imported 3D foundation in `apps/web/app/components/three/` (`CosmicCanvas.vue` + `CrystalOrbScene.vue` baseline with DPR cap, `IntersectionObserver` pause, GPU disposal, and reactive `useColorMode()` sync)
    - [x] Create `apps/web/app/utils/markdown.ts` (`marked` + `sanitize-html` safe renderer for `Profile.bioLong` and `Project.description`) and `apps/web/app/utils/video-embed.ts` (strict YouTube/Vimeo URL parser → safe embed `<iframe>` URL; never accepts arbitrary domains)
    - [x] Build `apps/web/app/layouts/default.vue` (Public Portfolio glass header, `ThemeToggle`, ambient backdrop, and footer — zero `<UApp>` overhead) and theme-align `apps/web/app/layouts/admin.vue` (`<UApp>` scoped)
  - [x] **Phase 2 Readiness (Iterative Custom Redesigns):**
    - [x] Keep Phase 1 Public & Admin layouts clean and modular so individual sections can be redesigned per owner briefs after Slice 2/3/4 functional completion without modifying APIs or composables
    - [ ] *(Ongoing, owner-directed)* Phase 2 redesigns: Public `SiteHeader` / `AmbientBackdrop` / `Hero*` / Skills HUD / Projects orbit and Admin CMS list screens + global System Feedback (`useAppToast`, `useConfirm`, `useLoadingOverlay`) done; remaining public sections pending owner briefs

- [x] **3.3 Vertical Slice 2A — Portfolio Backend APIs, `MemoryCache` & `PortfolioRevision` Audit Trail (`portfolio` module)**
  - [x] **Shared Portfolio Contracts (`packages/contracts/src/portfolio.ts`) & OpenAPI Registration:**
    - [x] Define shared Zod validation schemas & DTO types in `@tara/contracts` for `Profile` (`socialLinks`, `defaultLocale`, `avatarId`), `Skill` (`proficiency`, `status`, `sortOrder`), `WorkExperience` (date range refinement: `endDate` null if `isCurrent`), `Project` (`slug` regex, `videoUrl` strict YouTube/Vimeo host whitelist, `gallery` array), `Education`, `Certification`, and `PortfolioRevision`
    - [x] Register all Public and Admin Portfolio routes in `openApiRegistry`
  - [x] **Append-Only Revision Helper (`apps/api/src/modules/portfolio/revision.service.ts`):**
    - [x] Implement `recordPortfolioRevision(tx, { ownerId, entityType, entityId, action, summary, beforeJson, afterJson })` called atomically inside `prisma.$transaction` on every Admin create/update/publish/unpublish/proficiency-change/delete (`DEC-030`)
    - [x] Implement `GET /api/v1/admin/portfolio/revisions` (paginated, filterable by `entityType` and `entityId`, strictly scoped by `ownerId`)
  - [x] **Public Portfolio Service & Cached Routes (`apps/api/src/modules/portfolio/portfolio.public.ts` — `DEC-041`):**
    - [x] `GET /api/v1/public/portfolio`: serve through `MemoryCache` (5m TTL, invalidated synchronously on any Admin Portfolio write); on cache miss, resolve single-owner V1 `OWNER` (`ownerId` scoped internally) and return `PUBLISHED` `profile`, `skills`, `experiences`, `projects`, `education`, `certifications` ordered by `sortOrder`; `404 PROFILE_NOT_FOUND` if missing
    - [x] `GET /api/v1/public/projects/:slug`: return single `PUBLISHED` project with ordered `gallery` (`ProjectMedia` + `MediaAsset`), `thumbnail`, `videoThumbnail`; `404 PROJECT_NOT_FOUND` for missing or `DRAFT` slugs
  - [x] **Admin Portfolio CRUD Services & Routes (`apps/api/src/modules/portfolio/portfolio.admin.ts`):**
    - [x] Enforce `DEC-041` / `DEC-042` transaction discipline: verify newly referenced `PENDING` media outside `prisma.$transaction`, mutate entity + `PortfolioRevision` + `MediaAsset` (`PENDING` → `ATTACHED` and delete replaced/unreferenced `MediaAsset` rows) inside `prisma.$transaction`, then delete old R2 objects and invalidate `MemoryCache` post-commit
    - [x] `GET / PUT /api/v1/admin/profile` + CRUD for `Skills`, `WorkExperience`, `Projects`, `Education`, and `Certifications` (`P2002` → `409 CONFLICT`; strict `ownerId = req.auth.userId` scoping)
    - [x] Mount public & admin portfolio routers in `apps/api/src/routes/v1.ts` (with `csrfOriginCheck` on Admin mutations) and verify via Swagger UI (`/api-docs`)

- [x] **3.4 Vertical Slice 2B — Public Portfolio & Admin Portfolio CMS UI (`apps/web`)**
  - [x] **Frontend Composables (`apps/web`):**
    - [x] Create `apps/web/app/composables/usePortfolio.ts` importing DTOs/schemas from `@tara/contracts` (Public SSR loaders via `useAsyncData` + Admin CRUD & revision fetchers via `useApi`)
  - [x] **Public Portfolio Pages & Components (`apps/web/app/pages/` & `components/public/`):**
    - [x] `app/pages/index.vue`: SSR `useAsyncData` loading `/api/v1/public/portfolio` + dynamic `useSeoMeta` (`title`, `description`, `ogImage`)
    - [x] `HeroBioSection.vue`, `SkillsSection.vue`, `ExperienceSection.vue`, `ProjectsSection.vue`, `EducationCertsSection.vue`
    - [x] `app/pages/projects/[slug].vue`: SSR detail page with safe Markdown write-up, ordered image gallery viewer, and conditional YouTube/Vimeo video demo player (`videoUrl` + optional `videoThumbnail` click-to-play) + `404` handling
  - [x] **Admin CMS Pages (`apps/web/app/pages/admin/`, `layout: 'admin'`):**
    - [x] `/admin/index.vue` (stats + Profile editor), `/admin/skills.vue`, `/admin/experiences.vue`, `/admin/projects/*`, `/admin/education.vue`, `/admin/certifications.vue`, and `/admin/revisions.vue` (`UForm` bound directly to `@tara/contracts` Zod schemas)
    - [x] Verify end-to-end Slice 2: Admin edits/publishes/unpublishes records → `MemoryCache` invalidates immediately → Public Portfolio SSR reflects `PUBLISHED` items and hides `DRAFT` items; `PortfolioRevision` records every change

- [x] **3.5 Vertical Slice 3 — Cloudflare R2 Media Upload (`media` module + Admin Image Pickers)**
  - [x] **Shared Media Contracts (`packages/contracts/src/media.ts`) & BE `StorageProvider` (`apps/api/src/modules/media/` — `DEC-010`, `DEC-041`):**
    - [x] Define `StorageProvider` interface (`createPresignedUpload`, `headObject`, `deleteObject`, `getPublicUrl`) and `R2StorageProvider` (`@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`)
    - [x] Implement `POST /api/v1/admin/media/presign` (`image/jpeg`, `image/png`, `image/webp`, `<= 5MB`, `MediaAsset` `status: 'PENDING'`) and `DELETE /api/v1/admin/media/:id` (DB delete inside transaction → post-commit `StorageProvider.deleteObject`)
    - [x] Implement `verifyPendingMediaUpload()` (`HeadObjectCommand` existence & size check before `PENDING` → `ATTACHED`), replaced-asset R2 cleanup helper, and register `cleanupStalePendingMedia` (`PENDING > 24h`) via `registerMaintenanceTask` (`shared/jobs/maintenance.ts`)
    - [x] Register media routes in `apps/api/src/routes/v1.ts` and `openApiRegistry`; verify R2 CORS & presign → PUT → `HeadObject` attach → replace/delete cleanup
  - [x] **FE `useMediaUpload` & Admin Image Pickers (`apps/web`):**
    - [x] Create `apps/web/app/composables/useMediaUpload.ts` (`Upload-on-Save` `DEC-018` with `URL.createObjectURL` cleanup)
    - [x] Build `ImageUploadField.vue` and `ProjectGalleryManager.vue` and wire into Admin Profile (`/admin`), Project Editor (`/admin/projects/*`), and Certifications (`/admin/certifications` + Public Portfolio Lightbox viewer in `EducationCertsSection.vue`)
    - [x] Verify end-to-end Slice 3: canceling does NOT upload to R2; saving uploads & attaches verified asset; replacing/deleting removes old R2 binary cleanly

- [ ] **3.6 Vertical Slice 4 — Public Contact Form & Admin Inbox (`contact` module)**
  - [ ] **Shared Contact Contracts (`packages/contracts/src/contact.ts`) & BE Contact Module (`apps/api/src/modules/contact/`):**
    - [ ] Define `CreateContactSchema`, `MarkContactReadSchema`, `ContactListQuerySchema`, and DTO types in `@tara/contracts` and register routes in `openApiRegistry`
    - [ ] Implement `POST /api/v1/public/contact` (`publicContactLimiter`) and Admin Inbox routes (`GET`, `GET /:id`, `PATCH /:id/read`, `DELETE /:id` with `requireAuth`, `csrfOriginCheck`, and `ownerId` scope)
  - [ ] **FE Contact Form & Admin Inbox UI (`apps/web`):**
    - [ ] Create `apps/web/app/composables/useContact.ts`, `ContactSection.vue` on Public Portfolio, and `/admin/inbox.vue` (with unread counter badge in Admin sidebar)
    - [ ] Verify end-to-end Slice 4: visitor submits contact form → appears unread in Admin Inbox → mark read/unread & delete work reliably

- [ ] **3.7 Stage 3 Verification, Learning Notes & Handoff**
  - [ ] Run `pnpm typecheck` (`@tara/contracts` + `apps/api` + `apps/web` `vue-tsc`) and `pnpm build` — zero errors
  - [ ] Run full manual E2E walkthrough across Public Portfolio (Desktop + Mobile + Dark/Light `useColorMode` toggle) and Admin CMS (Login, CRUD all 6 sections, `DRAFT`/`PUBLISHED` isolation, `MemoryCache` invalidation, `PortfolioRevision` history, R2 image upload/replace/delete, Contact form → Inbox)
  - [ ] Verify security checklist for Stage 3: `requireAuth` (`401`), `ownerId` scoping, zero `DRAFT` exposure on public APIs, `csrfOriginCheck` active, rate limiters (`429`) with `TRUST_PROXY`, secrets redacted in logs
  - [ ] Record Stage 3 Vietnamese learning notes in `_learning/stage-3/` and update `_ai/tasks/stage-3.md`, `_ai/journey.md`, and `_ai/handoff.md`
