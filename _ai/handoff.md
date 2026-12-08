# Session Handoff

- **Last Updated:** 2026-12-08
- **Current Journey Position:** Stage 2 (`Done`) → **Stage 3 (`In Progress`: Steps `3.0`–`3.5` `Done`; Next: Step `3.6`) — Core Product MVP: Personal Portfolio & Admin CMS**
- **Key Context Files:** Read `AGENTS.md`, `_ai/vision.md`, `_ai/learning-profile.md`, `_ai/journey.md`, `_ai/tasks/stage-3.md`, `docs/product-spec.md`, `docs/architecture.md`, `docs/data-model.md`, `docs/api-spec.md`, `docs/ai-design.md`, `docs/design-system.md`, `docs/decisions.md`, and `docs/test-strategy.md`.

## 1. Completed in This Session

1. **Step `3.0` — Architecture Audit & Stage 3 Foundation (`DEC-038`–`DEC-042`):**
   - `DEC-038`: Created `packages/contracts` (`@tara/contracts`) with dual ESM (`dist/esm`) + CommonJS (`dist/cjs`) TypeScript builds sharing Zod v4 schemas, enums, and DTO types across `apps/api` and `apps/web`; enabled full-workspace `pnpm typecheck` including `vue-tsc` (`nuxt typecheck`) on `apps/web` (`typescript ~5.9.3`).
   - `DEC-039`: Scoped `<UApp>` strictly inside `apps/web/app/layouts/admin.vue` (`/admin/**`), created portal-free `layouts/default.vue` and `layouts/print.vue`, and standardized theme state on `@nuxt/ui`'s `useColorMode()`.
   - `DEC-040`–`DEC-042`: Added `TRUST_PROXY`, `256kb` JSON body limit, `extend-zod.ts` OpenAPI bootstrap, `MemoryCache<T>`, `maintenance.ts`, `rate-limiters.ts`, `csrf-origin.ts`, `utils/cookie.ts`, and Prisma migration `20261206125333_audit_schema_indexes_and_llm_cost`.
2. **Step `3.1` & `3.2` — Auth Guard & Design System Foundation (`DEC-043`):**
   - Implemented `apps/api/src/modules/auth/*`, `require-auth.ts`, `useAuth.ts`, `middleware/auth.ts`, dual-mode `layouts/admin.vue` (`Sidebar.vue`, `Topbar.vue`, `LoginHeader.vue`), and 3D holographic `/admin/login`.
   - Locked Crystal Light / Cosmic Ice palette (`main.css`), `useGsap.ts`, Three.js `<ClientOnly>` scenes, and `components/ui/*` primitives.
3. **Step `3.3` — Vertical Slice 2A: Portfolio Backend APIs, `MemoryCache` & `PortfolioRevision`:**
   - Added `packages/contracts/src/portfolio.ts` (Profile, Skill, WorkExperience, Project with YouTube/Vimeo whitelist & slug regex, Education, Certification, PortfolioRevision).
   - Implemented `apps/api/src/modules/portfolio/{portfolio.cache.ts,portfolio.mappers.ts,media-attachment.ts,revision.service.ts,portfolio.public.ts,portfolio.admin.ts,portfolio.openapi.ts,index.ts}` and mounted in `apps/api/src/routes/v1.ts`.
   - Enforced 3-phase Prisma transaction discipline (`verifyMediaAssetsBeforeTx` outside TX → entity + `PortfolioRevision` + `MediaAsset` attach inside TX → `cleanupRemovedMediaObjectsAfterCommit` + `invalidatePublicPortfolioCache` post-commit).
4. **Step `3.4` — Vertical Slice 2B: Public Portfolio & Admin Portfolio CMS UI:**
   - Added `apps/web/app/utils/format.ts` (UTC-safe date formatters, `slugify`, list parsers), `.tara-prose` Markdown styles in `apps/web/app/assets/css/main.css`, and `apps/web/app/composables/usePortfolio.ts`.
   - Built modular pure-Tailwind Public Portfolio components in `apps/web/app/components/public/` (`HeroBioSection.vue`, `SkillsSection.vue`, `ExperienceSection.vue`, `ProjectsSection.vue`, `EducationCertsSection.vue`, `ProjectVideoPlayer.vue`) and wired SSR pages `apps/web/app/pages/index.vue` and `apps/web/app/pages/projects/[slug].vue` (`404` on missing/DRAFT slugs).
   - Wired `apps/web/app/components/admin/layout/Sidebar.vue` routes and built all Admin CMS pages using `@nuxt/ui` v4 `UForm` + `@tara/contracts` schemas: `/admin/index.vue` (stats + Profile Editor), `/admin/skills.vue`, `/admin/experiences.vue`, `/admin/projects/{index,new,[id]}.vue` + `components/admin/projects/Form.vue`, `/admin/education.vue`, `/admin/certifications.vue`, and `/admin/revisions.vue`.
   - Admin CMS pages are thin orchestrators (data loading + CRUD handlers); UI is split per entity under `apps/web/app/components/admin/{skills,experiences,education,certifications,projects,revisions}/` (`ListRow` / `Card` / `FormModal` / `FilterBar` / `Pagination` / `DiffModal` / `Form` + `MarkdownEditor`). Shared row pieces: `components/admin/RowActions.vue` (View · Publish/Unpublish · Edit · Delete) and `components/admin/StatusBadge.vue`. Form modals own their reactive state, re-seed on open, and emit a trimmed `Create*Body` via `submit`. List filtering uses the shared `components/admin/FilterBar.vue` (status crystal-pill with counts · search with `/` shortcut · secondary magnetic-rail · active-filter chips) + `composables/useContentFilters.ts` (client-side status/rail/search): Experiences & Education rail = Current/Past, Certifications = Valid/Expired, Projects = Featured/With Video; Revisions reuses the deck for its server-side entity-type rail. Skills keeps its own `skills/FilterBar.vue` (adds grid/list toggle + domain rail).
   - Configured `build.transpile` and `nitro.externals.inline` for `['@tara/contracts', 'zod']` in `apps/web/nuxt.config.ts` so Nitro SSR production builds inline `zod/v4/locales/en.js` without broken `.pnpm` relative imports.
5. **Admin Mobile Layout (< `lg`):**
   - Added `apps/web/app/components/admin/layout/MobileNav.vue` (fixed 5-tab bottom bar: Overview · Skills · Projects · Inbox (locked) · Account sheet via `UDrawer`) and `apps/web/app/composables/useAdminNav.ts` (single nav source for Sidebar + MobileNav).
   - `Sidebar.vue` is desktop-only (drawer code removed); `Topbar.vue` is a plain title row on mobile (lamp/dust/collapse effects run only `≥ 1024px` via `gsap.matchMedia`) and its scroll progress/collapse triggers use `<main data-admin-scroller>` as scroller; `layouts/admin.vue` adds safe-area padding + `viewport-fit=cover`.
6. **Password Change (`DEC-044`):**
   - `ChangePasswordBodySchema` / `PASSWORD_MIN_LENGTH` in `packages/contracts/src/auth.ts`; `changePassword()` in `apps/api/src/modules/auth/auth.service.ts` (re-verify current password → hash outside TX → TX: update hash + delete all sessions + create new session); route `POST /api/v1/admin/auth/change-password` with `changePasswordLimiter`; OpenAPI registered; pino redact paths extended.
   - `useAuth().changePassword`, new `apps/web/app/pages/admin/account.vue`, linked from the Sidebar user card and the mobile Account sheet.
7. **Certification Image BE Sync:**
   - Added `CERTIFICATION_IMAGE` to `MediaPurpose` and optional `Certification.imageId` FK (`MediaAsset`, `onDelete: SetNull`) via Prisma migration `20261206222110_add_certification_image`.
   - Updated `@tara/contracts` (`MediaPurposeValues`, `CertificationDtoSchema`, `Create/UpdateCertificationBodySchema`), `media-attachment.ts` (`tx.certification.count`), `portfolio.mappers.ts` (`CERTIFICATION_WITH_IMAGE_INCLUDE`), `portfolio.public.ts`, `portfolio.admin.ts` (3-phase media attach/cleanup for `POST`/`PATCH`/`DELETE`), and `portfolio.openapi.ts` (404 on `POST /certifications`).
   - Ready for Step `3.5` when Cloudflare R2 upload & Admin/Public UI pickers + Lightbox are implemented.
8. **Step `3.5` — Vertical Slice 3: Cloudflare R2 Media Upload (`DEC-010`, `DEC-018`, `DEC-041`):**
   - Added `packages/contracts/src/media.ts` (`MEDIA_MAX_SIZE_BYTES`, `MEDIA_ALLOWED_MIME_TYPES`, `MediaPresignBodySchema`, `MediaPresignResponseSchema`) and re-exported from `packages/contracts/src/index.ts`.
   - Implemented `apps/api/src/modules/media/{storage.provider.ts,media.service.ts,media.routes.ts,media.openapi.ts,index.ts}` (`R2StorageProvider` using `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`, `POST /api/v1/admin/media/presign`, `DELETE /api/v1/admin/media/:id`, `verifyPendingMediaUpload` via `HeadObjectCommand`, `deleteMediaObjects`, and `cleanupStalePendingMedia` registered in `maintenance.ts`), mounted in `apps/api/src/routes/v1.ts` and hooked into `media-attachment.ts`.
   - Built `apps/web/app/composables/useMediaUpload.ts`, `apps/web/app/components/admin/ImageUploadField.vue`, and `apps/web/app/components/admin/projects/ProjectGalleryManager.vue` (`Upload-on-Save` with `URL.createObjectURL` preview & cleanup), wired into `ProfileEditorCard.vue`, `projects/Form.vue`, and `certifications/FormModal.vue`.
   - Added pure-Tailwind certificate image thumbnail + accessible Teleport Lightbox viewer in `apps/web/app/components/public/{CertificationItem.vue,EducationCertsSection.vue}`.
9. **Global System Feedback & Cursor Refactor:**
   - Added app-wide feedback primitives: `useAppToast.ts` (+ `ToastContainer` / `ToastCard` / `ToastIcon`, `useToastMotion.ts`, `utils/toast-tone.ts`), `useConfirm.ts` (Promise-based `open()` + `ConfirmModal` / `ConfirmHost`), `useLoadingOverlay.ts` (+ `LoadingOverlayHost`), plus `Loading.vue` / `Skeleton.vue`; all hosts mount once via `components/ui/SystemFeedback.vue` in `default`, `admin`, and `design-system` layouts. Admin CMS pages now use `toast.success` / `toast.fromError` and `confirm.open` for deletes.
   - Split `CrystalCursor.vue` into `composables/useCrystalCursor.ts` + `assets/css/crystal-cursor.css`; split `CrystalButton.vue` effects into `CrystalButtonEffects.vue` + `utils/crystal-button-styles.ts`.
10. **Phase 2 Public Redesign (in progress, `DEC-043` Two-Phase delivery):**
   - `layouts/default.vue` now composes `PublicAmbientBackdrop` (grid + aurora orbs + scroll-scrubbed orbit rings + pointer parallax), `PublicSiteHeader` (GSAP laser-pill nav with `IntersectionObserver` active section, mobile drawer), `PublicSiteFooter`, and `UiSystemFeedback`.
   - Hero split into `HeroBioSection` / `HeroVisual` (avatar or `CrystalOrbScene` fallback with HUD orbit rings) / `HeroStatusRow` / `HeroSocialLinks` / `HeroBioDeepDive`; Skills/Projects/Education split into card/filter sub-components; `PortfolioError.vue` for SSR load failures; `ContactSection.vue` is a `mailto:` placeholder until Step `3.6`.
   - Extracted the admin Topbar "ceiling lamp" look into reusable `components/ui/LampBar.vue`.
   - Fixed the remaining `noUncheckedIndexedAccess` / GSAP type errors in `experiences/FormModal.vue`, `projects/Form.vue`, and `revisions/DiffModal.vue`.
11. **Local Study Notes (gitignored):**
   - Added `_learning/stage-3/03-portfolio-api-caching-transactions-and-audit-trail.md` and `_learning/stage-3/04-password-change-and-session-rotation.md`.

12. **Public Rendering Performance Pass (2026-12-08, no visual change):**
   - `assets/css/main.css`: light-mode `.crystal-ambient-bg` drift moved from an animated `background-position` (full repaint + every glass panel re-blurred each frame) to a `::after` 220% layer animated with `transform`; keyframes are the exact translate equivalents.
   - `useGsap` gained `{ pauseOffscreen: true }` + exported `pauseLoopsWhenOffscreen(el, ctx)`: infinite (`repeat: -1`) tweens pause while the scope is out of the viewport. Used by `HeroBioSection`, `HeroName`, `HeroVisual`.
   - `LampBar` dust `requestAnimationFrame` loop stops in light mode and restarts on the `dark` class (MutationObserver); per-mousemove `gsap.to` replaced by `gsap.quickTo` in `LampBar`, `HeroVisual`, `SiteHeader` brand (note: `quickTo` needs canonical names like `rotationX`, not the `rotateX` alias).
   - `GlassCard` interactive glow writes `--glow-x/--glow-y` directly instead of a reactive ref (no re-render per pointer event). `HeroBioSection` mousemove listener is now removed on unmount.
   - `SkillChip` `nested` prop drops its own `backdrop-blur` inside a glass card (the card is its backdrop root); used by `SkillCategoryCard`.
   - `AmbientBackdrop` orbs and the hero mouse glow replaced `filter: blur(110–140px)` with radial gradients whose stops bake in the numerically computed Gaussian falloff (layer extends 3σ). Headless Chromium pixel diff vs. the old CSS: max 3/255 (orbs/glow), 1/255 (drift).
   - Deliberately not done (would change UI): `content-visibility` on sections (clips card shadows on mobile, desynchronizes scroll-scrubbed ScrollTriggers), lazy `gsap` import on public pages (hero would flash before intros), CSS orbit rotation in `HeroVisual` (conflicts with the GSAP intro on the same elements).

2. **Public one-page scroll choreography (2026-12-08):**
   - `UiSectionFrame` gained `fullscreen` (section fills `100svh - --site-header-h`, content vertically centered, `data-snap-section` anchor) and `fitFooter` (also subtracts `--site-footer-h` so Contact + footer share the last screen). All six public sections use it.
   - `PublicScrollStage` wraps the sections in `pages/index.vue` and runs `composables/usePortfolioScroll.ts` (GSAP `ScrollTrigger` + `ScrollToPlugin` + `SplitText`, all via `gsap.matchMedia()`):
     - Measures the sticky header/footer (`data-site-header` / `data-site-footer` in `layouts/default.vue`) into the CSS vars.
     - Desktop only (`>=1024px`, fine pointer, motion allowed): a `ScrollTrigger` (`start: 0`, `end: 'max'`) with a custom `snap.snapTo` snaps in the scroll direction once velocity settles (12% commit threshold, `power2.out`, 0.3–0.7s, momentum carried into the tween). Long sections scroll freely; the footer zone is never snapped.
     - Same-page `#anchor` clicks (header nav, hero/contact CTAs) are intercepted in the capture phase and become GSAP scrolls that respect the header offset.
     - Reveal per section (`data-reveal-eyebrow/beam/title/subtitle` in `SectionHeader` hud-split, `data-reveal` items, `data-reveal-line` nested rows). The scrubbed recede-on-exit effect was removed. The hero keeps its own intro. Reduced motion disables everything (native anchors only).
   - Reveal targets wrap interactive `GlassCard`s (skills/project cards) in a plain `div`, because the tilt controller calls `killTweensOf` on the card root.

3. **Skills 3D HUD ring transitions (2026-12-08):**
   - `components/public/skills/HudScreen.vue` replaces `HudCenterScreen` + `HudSideScreen`: three recycled screens, all laid out at 470×292 with a focus layer (full detail) and a preview layer (summary, 1.5× type) crossfaded by the rig; side slots are a uniform `0.66` scale.
   - `composables/useSkillsHudScene.ts` places screens on a ring (radius 920, side angle 0.46 rad, matching the old side pose). Arrows / side-screen clicks / ←→ keys run one GSAP timeline (~0.56s): center shrinks to side scale → ring rotates (the slot that would cross the ring exits outward, receives new content while invisible, re-enters from the other side) → new center grows.
   - Console category clicks and tier-filter changes refresh in place (~0.36s): center content fades out, Vue swaps it, then fades in with a scan sweep + chip stagger; side screens fade out/in. The filter keeps the focused category when it survives.
   - One transition at a time in `HudStage.vue`: a click mid-animation queues (latest wins) and speeds the running timeline ×3. All motion values are plain numbers applied per frame (CSS3D matrices + layer opacity), no layout during motion; render loop still idles at 0%. Reduced motion snaps instantly.
   - Verified in headless Chromium by sampling slot transforms per frame (shrink → arc path with z dip → recycle at x≈±585 → grow). The 2-category layout (swap along the arc, ring shifted −60px) is implemented but not exercised by current seed data.

4. **Projects orbit HUD (2026-12-08):**
   - `ProjectsSection.vue` is now a 2-column orchestrator: `projects/OrbitStage.vue` (left) + `projects/DetailPanel.vue` (right, full detail: badges, role, summary, `MediaViewer.vue` video/thumbnail/gallery, full tech stack, Markdown case study, Case Study / Live / Repo). `ProjectCard.vue` and `ProjectThumbnail.vue` were removed (no other users).
   - `OrbitRingArt.vue` draws the reference-style HUD as separate SVG layers (outer hairlines, 4 glowing bars, gear teeth, dot ring, static progress track + focus reticle) so each ring spins with a compositor-only transform. `OrbitCard.vue` chips stay upright on radius 206 (600-unit rig, positioned in `cqw`).
   - `composables/useProjectOrbit.ts`: one continuous `position` tweened by GSAP (wind-up kick → `back.out` overshoot); every frame derives card poses (`utils/project-orbit.ts` `orbitCardPose`, also used for SSR first paint) and ring angles (alternating follow ratios + idle drift = counter-rotating gears). The 10s progress arc tween *is* the auto-cycle timer; ticker and cycle stop offscreen; reduced motion snaps and disables auto-cycle.
   - ≤ 8 projects: full ring. > 8: half ring "D" (rig clipped to its right half, flat edge + ▲/▼ at its ends, 34° spacing, ~5 cards fading near the edge), list loops.
   - Hold rules: mouse/pen hover on the panel; keyboard `:focus-visible` inside the panel; touch on the panel holds until the next card/arrow selection. Leaving restarts a fresh 10s.
   - Verified in headless Chromium with mocked 4/5/6/12-project payloads (light/dark, 1440 & 390 widths): autoplay advance at 10s, no advance during a 12s hover, fresh 10s after leaving, card click selects. `pnpm typecheck` passed.

5. **Public Rendering Performance Pass 2 (2026-12-08, no visual change):**
   - `projects/OrbitRingArt.vue`: each spinning ring is now a `div[data-orbit-layer]` wrapper (`will-change: transform`) holding an `svg.orbit-glow` that carries the drop-shadow glow. Before, the filter sat on the rotating composited layer, so the compositor re-blurred 4 full-rig layers every frame. Now it is rasterized once. The glow is an isotropic, zero-offset blur, so blurring and then rotating gives the same image; a frozen-frame pixel diff showed only sub-pixel anti-aliasing differences at line edges.
   - `useProjectOrbit.ts`: card poses (`transform`/`opacity`/`z-index`/`--f`) are written only when `position` changes. The idle ticker now updates only the ring layers.
   - `skills/HudScreen.vue`: the infinite `[data-laser-top]` shimmer (×3 screens) now uses `pauseLoopsWhenOffscreen`. Before, it kept ticking and repainting while Skills was offscreen.
   - `utils/project-orbit.ts`: `polar()` rounds coordinates to 0.001 viewBox units, so the SSR (Node) and browser trig results match. This removes the SVG hydration attribute mismatches.
   - Measured in headless Chromium (software compositor, rAF interval while idle, light mode): Projects went from ~57–87ms to ~28ms per frame. Other sections were unchanged (~19–40ms).
   - Open: dark mode stays ~80–95ms per frame in headless on every section. Isolation runs (lamp downlight, dust canvas, blend modes, backdrop blur, ambient layers) did not find one cause; even an almost empty dark page measured ~44ms. This may be a quirk of the headless software renderer, so check it in real Chrome DevTools (Performance → GPU) before changing anything.

## 2. Verification Status

- `tara-postgres` healthy (`127.0.0.1:5434`); seeded owner and portfolio records active.
- Full-workspace `pnpm typecheck` (`@tara/contracts`, `apps/api`, `apps/web` `vue-tsc`) and `pnpm build` (CJS/ESM contracts, API `tsc`, Nuxt 4 + Nitro production bundle) passed with exit code `0`.
- Live E2E SSR + API verification against built `apps/api/dist/app.js` + `apps/web/.output/server/index.mjs` passed all 6 check groups:
  1. `GET /` (`200`) renders `PUBLISHED` profile/skills/projects and hides `DRAFT` items (`Docker`, `Beta Digital Studio`, `internal-ai-benchmark-harness-draft`).
  2. `GET /projects/tara-portfolio-ai-platform` (`200`); `GET /projects/internal-ai-benchmark-harness-draft` (`404`).
  3. Unauthenticated Admin SSR routes (`/admin`, `/admin/skills`, `/admin/experiences`, `/admin/projects`, `/admin/education`, `/admin/certifications`, `/admin/revisions`) redirect `302` → `/admin/login`.
  4. Authenticated Admin SSR routes (including `/admin/projects/new`) return `200`.
  5. Admin create/publish/delete skill reflects immediately on SSR `GET /` (confirming `MemoryCache` invalidation) and records `CREATED`, `PUBLISHED`, `DELETED` in `PortfolioRevision`.
  6. Admin logout returns `204`.
- Password change (`DEC-044`) verified against the dev API with a temporary user (deleted afterwards): wrong current → `400 INVALID_CURRENT_PASSWORD`; `<12` chars / same as current → `400 VALIDATION_ERROR`; no cookie → `401`; bad Origin → `403`; success → `200` + rotated cookie, old cookie and a second device's session → `401`, old password login → `401`, new password login → `200`; 6th attempt in 15 min → `429`. `/admin/account` UI checked with Playwright at 390px and 1440px (inline validation errors, Account sheet + Sidebar entry points).
- `pnpm --filter @tara/contracts build`, `pnpm --dir apps/api typecheck`, and full-workspace `pnpm build` (CJS/ESM contracts, API `tsc`, Nuxt 4 + Nitro production bundle) passed with exit code `0` after Step `3.5`.
- Live Cloudflare R2 (`tara-media-dev`) E2E verification passed against running API (`http://localhost:4000`, `Origin: http://localhost:3000`): bad MIME → `415`; presign → `201`; direct `PUT` to R2 with CORS → `200`; `HEAD` `publicUrl` → `200`; attach via `POST /certifications` (`HeadObject` verified, `PENDING` → `ATTACHED`) → `201`; `DELETE /media/:id` while attached → `409 ASSET_IN_USE`; `DELETE /certifications/:id` → `204` + post-commit R2 delete (`HEAD` `publicUrl` → `404`).
- **2026-12-07 (end of day):** Full-workspace `pnpm typecheck` (`@tara/contracts`, `apps/api`, `apps/web` `nuxt typecheck`) passes with exit code `0` — the previously known `noUncheckedIndexedAccess` / GSAP errors are fixed. `pnpm build` and a browser walkthrough were **not** re-run after the Phase 2 public redesign.
- Scroll choreography checked with Playwright at 1440×900 (snap down Hero→Skills, nav click → Projects/Contact land at header offset, wheel up from Contact → Education) and 390×844 (no snap). `nuxt typecheck` passes.
- **Known:** `HeroBioSection` timeline targets `[data-gsap="meta-text"]`/`meta-line` that no longer exist (console warnings only; pre-existing).
- **Known:** Some new components still contain Vietnamese code comments (e.g. `components/public/SiteHeader.vue`, `components/admin/layout/Topbar.vue`), which conflicts with the English-only rule in `AGENTS.md`.
- **Next Immediate Step:**
  - Proceed to **Step `3.6` (Vertical Slice 4 — Public Contact Form & Admin Inbox: `contact` module)** in `_ai/tasks/stage-3.md`.

## 3. Technical Notes for Next Model / Session

- Keep `['@tara/contracts', 'zod']` in both `build.transpile` and `nitro.externals.inline` in `apps/web/nuxt.config.ts`; otherwise Nitro server output fails with `ERR_MODULE_NOT_FOUND` on `zod/v4/locales/en.js` in `.pnpm` workspaces.
- Shared schemas/DTOs belong in `packages/contracts/src/` (`@tara/contracts`); run `pnpm --filter @tara/contracts build` (included automatically in root `pnpm dev`, `pnpm typecheck`, and `pnpm build`) after editing contracts.
- Keep `import './shared/openapi/extend-zod.js';` as the first import in `apps/api/src/app.ts` and `registry.ts` so `extendZodWithOpenApi(z)` executes before any `@tara/contracts` schema calls `.openapi()`.
- Admin pages in `apps/web/app/pages/admin/**` must declare `definePageMeta({ layout: 'admin', middleware: 'auth' })` so they mount inside `<UApp>`. Use `useColorMode()` from `@nuxt/ui` for Dark/Light theme switching.
- **Critical Vue 3.5 + Tailwind v4 CSS Rule:** Never write `:global(.dark) .<class>` inside `<style scoped>` — always put `html.dark .<class>` rules inside an unscoped `<style>` block or `main.css`.
- Never execute external HTTP calls (LLM API, R2 `HeadObject`/`DeleteObject`, URL fetches) inside `prisma.$transaction`.
