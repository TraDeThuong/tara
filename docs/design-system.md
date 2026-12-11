# TARA — Unified Design System & UI Architecture

> **Related Specifications:** [Product Spec](product-spec.md) · [Architecture](architecture.md) · [Decisions Log](decisions.md) · [Stage 3 Tasks](../_ai/tasks/stage-3.md)

---

## 1. Visual Identity & Aesthetic Direction

- **Theme Concept:** **Futuristic Holographic Glassmorphism × Cosmic 3D Interface**
  - Combines luminous, translucent glass layering and sharp geometric HUD framing with organic depth, orbital light halos, and subtle interactive 3D geometry.
- **Default Mode & Polarity (`DEC-043`):**
  - **Default on First Visit:** **Crystal Light (`light`)** — crisp glacial/ice-white backdrop, frosted refraction panels, luminous cyan-periwinkle specular edges, and deep slate-navy ink for effortless recruiter readability.
  - **Secondary Toggle:** **Cosmic Ice (`dark`)** — deep space indigo-obsidian backdrop, translucent dark-glass HUD panels, holographic cyan-violet glow, and orbital accents.
  - **Unified State:** Managed exclusively via `@nuxt/ui`'s bundled `@nuxtjs/color-mode` (`useColorMode()`, `preference: 'light'`, `fallback: 'light'`, `classSuffix: ''`), toggling `.dark` on `<html>` across both Public Portfolio and Admin CMS without SSR hydration mismatches (`DEC-039`).
- **Two-Phase Delivery Across the Entire Web App (Public + Admin CMS):**
  1. **Phase 1 — Unified Baseline:** Build the shared Design System tokens, reusable `components/ui/*` primitives, `Three.js` & `GSAP` wrappers, and clean, simple baseline layouts across both Public Portfolio (`/`, `/projects/[slug]`) and Admin CMS (`/admin/**`).
  2. **Phase 2 — Iterative Section Deep-Dives:** Redesign and elevate individual Public sections and Admin CMS screens one by one based on the owner's custom layout and visual briefs, without altering backend APIs, `@tara/contracts`, or frontend composables.
- **Strict Print Isolation (`layouts/print.vue`):**
  - Stage 4 ATS Tailored CV Print-to-PDF views (`layouts/print.vue`) are **strictly isolated** from glassmorphism, backdrop blurs, `Three.js` canvases, `GSAP` animations, and `<UApp>` portals—rendering pure high-contrast monochrome HTML + `@media print` CSS for 100% ATS parseability.

---

## 2. Color Token System

All surface, glass, ink, border, and accent styles flow through semantic CSS variables defined in `apps/web/app/assets/css/main.css`, enabling seamless switching between **Crystal Light (`:root`)** and **Cosmic Ice (`.dark`)**.

### 2.1 Semantic Token Palette

| Token | Crystal Light (`:root` Default) | Cosmic Ice (`.dark`) | Role |
| :--- | :--- | :--- | :--- |
| `--surface-canvas` | `#F3F8FD` | `#030712` | Base page background canvas |
| `--surface-subtle` | `#E6F0FA` | `#091122` | Secondary band / elevated canvas backdrop |
| `--surface-elevated` | `#FFFFFF` | `#0F1A33` | Nested inner panels inside glass cards (use with alpha, e.g. `bg-(--surface-elevated)/40`) |
| `--glass-bg` | `rgba(255, 255, 255, 0.62)` | `rgba(10, 17, 34, 0.72)` | Standard translucent glass card surface |
| `--glass-bg-strong` | `rgba(255, 255, 255, 0.82)` | `rgba(13, 22, 43, 0.88)` | Elevated overlays, nav bar, modals, Admin panels |
| `--glass-border` | `rgba(148, 197, 238, 0.45)` | `rgba(56, 189, 248, 0.24)` | Crisp 1px frosted border |
| `--glass-border-accent` | `rgba(56, 189, 248, 0.55)` | `rgba(41, 199, 255, 0.58)` | Active/hover HUD edge & specular highlight |
| `--ink-primary` | `#0F1B2D` | `#F8FBFF` | Primary headings & high-contrast body text |
| `--ink-secondary` | `#334766` | `#C9DBEF` | Supporting descriptions & card summaries |
| `--ink-muted` | `#647A99` | `#8CA3C4` | Captions, dates, metadata, HUD micro-labels |
| `--accent-primary` | `#0284C7` *(Ice Cyan-Blue)* | `#29C7FF` *(Hologram Cyan)* | Primary actions, active indicators, links |
| `--accent-secondary` | `#6366F1` *(Iridescent Indigo)* | `#9171FF` *(Cosmic Violet)* | Secondary gradient stop & crystal prism accents |
| `--accent-tertiary` | `#0891B2` | `#22D3EE` | Third decorative stop (ambient orbs, holo ring, lamp glow) |
| `--accent-glow` | `rgba(56, 189, 248, 0.24)` | `rgba(41, 199, 255, 0.36)` | Ambient halo & hover luminescence |
| `--status-success` | `#059669` | `#22E59B` | `PUBLISHED`, `CORE`, healthy states |
| `--status-warning` | `#D97706` | `#FACC15` | `DRAFT`, `EXPLORING`, caution states |
| `--status-danger` | `#DC2626` | `#FF5E7E` | Validation errors & destructive actions |
| `--tone-success` | `#047857` | `#34D399` | Text-safe status tone (AA ≥ 4.5:1): proven, healthy, positive delta |
| `--tone-warning` | `#B45309` | `#FBBF24` | Text-safe caution tone: medium severity, gaps, unverified |
| `--tone-danger` | `#BE123C` | `#FB7185` | Text-safe critical tone: high severity, expired, failed |
| `--tone-info` | `#0369A1` | `#38BDF8` | Text-safe informational / primary data tone |
| `--tone-accent` | `#6D28D9` | `#A78BFA` | Text-safe AI / neural accent tone |
| `--tone-signal` | `#0E7490` | `#22D3EE` | Text-safe HUD telemetry / editorial tone |
| `--glass-sheen` | `rgba(255, 255, 255, 0.34)` | `rgba(255, 255, 255, 0.24)` | Specular spotlight / shimmer sweep on buttons |
| `--glow-core` | `#FFFFFF` | `#F0F9FF` | Hot white core of light emitters (lamp tube, dust motes) |
| `--overlay-scrim` | `rgba(15, 27, 45, 0.45)` | `rgba(2, 6, 18, 0.78)` | Modal / lightbox / blocking-loader backdrop |
| `--surface-media` | `#050A14` | *(inherits)* | Dark letterbox behind video & media (both modes) |
| `--ink-on-media` | `#F8FBFF` | *(inherits)* | Text/icons placed on `--surface-media` or `--overlay-scrim` |

> `--tone-*` tokens are exposed as Tailwind colours (`text-tone-success`, `bg-tone-warning/10`, `border-tone-danger/30`, `from-tone-info` …) via `@theme inline`. Use them for coloured text, icons, bars and tinted chips in dense dashboards instead of `text-emerald-400`-style palette classes, which fail contrast on Crystal Light. Neon glows (`shadow-[…]`, `drop-shadow`) belong behind the `dark:` variant only. ECharts (canvas) reads the mirrored values from `composables/useChartTheme.ts`.

> Components must not use raw hex/rgba values or Tailwind palette classes (`bg-slate-*`, `text-sky-*`, `bg-white/*`…). Use tokens via `bg-(--token)`, `bg-(--token)/<alpha>` or `color-mix(in srgb, var(--token) N%, transparent)`. Alpha-only masks (`#000`/`#fff` in `mask-image`) are exempt.

### 2.2 `@nuxt/ui` v4 Synchronization (`app/app.config.ts`)
- Admin CMS (`/admin/**` scoped inside `<UApp>` in `layouts/admin.vue`) aligns `@nuxt/ui` theme tokens with the same palette:
  - `ui.colors.primary = 'sky'` (maps to `#0284C7` / `#38BDF8` ice-cyan family)
  - `ui.colors.neutral = 'slate'` (harmonizes cool-blue slate surfaces with `--surface-canvas` and `--ink-*`)
- Admin containers and cards reuse the shared glass/border tokens from `main.css` so Admin CMS feels like the same product family as the Public Portfolio from day one, while preserving full Nuxt UI accessibility for forms, tables, modals, and toasts.

---

## 3. Typography System (`@nuxt/fonts`)

Loaded automatically via `@nuxt/ui` / `@nuxt/fonts` and mapped to Tailwind CSS v4 font families in `main.css`. Three intentional type roles give technical personality without sacrificing recruiter reading comfort:

| Role | Font Family | Weights | CSS Token | Usage & Discipline |
| :--- | :--- | :--- | :--- | :--- |
| **Display / Futuristic** | `Orbitron` | `600`, `700`, `800` | `--font-display` | Hero name/brand statement, section display titles, optional metallic/crystal glass treatment (`.text-crystal`). Use sparingly for major focal headers. |
| **Body & UI** | `Plus Jakarta Sans` | `400`, `500`, `600`, `700` | `--font-sans` | Bio copy, experience achievements, project write-ups, navigation, and all Admin CMS forms/tables. Constrain long-form prose to `65ch–75ch` (`max-w-prose`). |
| **Technical / HUD** | `JetBrains Mono` | `400`, `500` | `--font-mono` | Tech stack chips, skill proficiency levels (`CORE`/`PROFICIENT`/`EXPLORING`), date ranges, HUD coordinates/version tags, and revision diffs. |

### Type Scale & Readability Guardrails
- **Hero Display:** `clamp(2.25rem, 5vw, 4.25rem)`, `line-height: 1.08`, tight tracking (`-0.02em`).
- **Section Heading (`h2`):** `clamp(1.5rem, 2.8vw, 2.25rem)`, `line-height: 1.18`.
- **Body Copy:** `1rem` (`16px`) base with `1.65` line-height; minimum contrast ratio `>= 4.5:1` for `--ink-primary` and `--ink-secondary` over `--glass-bg`.
- **Glass Text Effect (`.text-crystal`):** Applied only to short Hero display text (multi-stop icy metallic gradient + subtle drop highlight) with solid high-contrast fallback when forced-colors or reduced-transparency mode is active.

---

## 4. Shape Language & Glass Materiality (`Angular × Soft`)

The visual grammar balances **soft translucent depth** with **crisp futuristic HUD geometry**:

- **Soft Containment:** Primary content cards, modals, and floating nav bars use `rounded-2xl` (`16px`) or `rounded-3xl` (`24px`), layered `backdrop-filter: blur(18px) saturate(140%)`, and subtle inner top-edge specular highlights (`inset 0 1px 0 rgba(255,255,255,0.65)` in Light; `rgba(255,255,255,0.12)` in Dark).
- **Angular Precision:** Structural HUD frames (`variant="hud"` on `GlassCard`), section dividers, and orbital overlays introduce crisp `1px` hairlines, chamfered/corner-reticle accents, and technical coordinate markers without cluttering copy.
- **Material Utility Classes (`apps/web/app/assets/css/main.css`):**
  - `.glass-panel`: Standard frosted surface + border + soft depth shadow.
  - `.glass-panel-strong`: Higher opacity surface for sticky header, modals, and Admin drawers.
  - `.glass-hud-frame`: Adds precision corner reticles and subtle top-edge light sheen.
  - `.crystal-gradient-text`: Iridescent ice-cyan to periwinkle-indigo display gradient.

---

## 5. Reusable Component Architecture (`apps/web/app/`)

Strict separation into 4 composable layers ensures individual sections can be redesigned independently during Phase 2 without breaking API wiring or state:

```text
apps/web/app/
├── app.config.ts                # @nuxt/ui theme colors (sky + slate)
├── assets/css/
│   ├── main.css                 # Semantic tokens (:root + .dark), font tokens, glass utilities, .tara-prose
│   └── crystal-cursor.css       # Custom crystal cursor states (default / pointer / text / grab)
├── composables/
│   ├── useApi.ts                # Typed HTTP + SSR cookie forwarding
│   ├── useAuth.ts               # Admin auth state + changePassword (Stage 3.1)
│   ├── usePortfolio.ts          # Public & Admin Portfolio APIs (Stage 3.3/3.4)
│   ├── useMediaUpload.ts        # R2 Presigned Upload-on-Save (Stage 3.5)
│   ├── useContact.ts            # Public contact & Admin inbox (Stage 3.6)
│   ├── useJournal.ts            # Public /journal & Admin 2-tab Journal CMS (Stage 3.7 — planned)
│   ├── useAdminNav.ts           # Single nav source for admin Sidebar + MobileNav
│   ├── useContentFilters.ts     # Client-side status / rail / search filtering for admin lists
│   ├── useAppToast.ts           # Global toast queue (tones, auto-dismiss, ApiClientError mapping)
│   ├── useConfirm.ts            # Promise-based confirm dialog with async onConfirm loading lock
│   ├── useLoadingOverlay.ts     # Global blocking overlay with nested show/hide counter
│   ├── useToastMotion.ts        # GSAP enter/leave motion for toast cards
│   ├── useCrystalCursor.ts      # Custom cursor tracking (disabled on touch & reduced motion)
│   └── useGsap.ts               # SSR-safe GSAP + ScrollTrigger context helper
├── layouts/
│   ├── default.vue              # Public shell: AmbientBackdrop + SiteHeader + SiteFooter + SystemFeedback (zero <UApp>)
│   ├── admin.vue                # Admin CMS shell (<UApp> scoped here + Sidebar / Topbar / MobileNav)
│   ├── design-system.vue        # /design-system gallery & studio shell
│   └── print.vue                # Bare ATS Print-to-PDF layout (Stage 4, zero glass/3D/GSAP)
├── components/
│   ├── ui/                      # Layer 2: Reusable Design System Primitives
│   │   ├── GlassCard.vue        # Glass surface variants, interactive pointer sheen
│   │   ├── CrystalButton.vue    # Variants: 'primary' | 'glass' | 'ghost', sizes, NuxtLink/button polymorphic
│   │   │                        #   (+ CrystalButtonEffects.vue, utils/crystal-button-styles.ts)
│   │   ├── SectionFrame.vue     # Consistent max-width container, spacing rhythm, anchor id
│   │   ├── SectionHeader.vue    # HUD eyebrow, display title, optional subtitle
│   │   ├── SkillChip.vue        # Visualizes CORE / PROFICIENT / EXPLORING tiers
│   │   ├── StatusBadge.vue      # Semantic PUBLISHED / DRAFT / availability badge
│   │   ├── StatMetric.vue · TimelineItem.vue · Tabs.vue · InputField.vue · Divider.vue · CategoryNav.vue
│   │   ├── NavbarFrame.vue · LampBar.vue  # Top bar shells (LampBar: ceiling-lamp look, lit in dark mode ≥1024px)
│   │   ├── ModalSurface.vue     # Shared glass modal surface
│   │   ├── ThemeToggle.vue      # Crystal Light <-> Cosmic Ice toggle via useColorMode()
│   │   ├── EmptyState.vue · Skeleton.vue · Loading.vue
│   │   ├── CrystalCursor.vue    # App-wide custom cursor (useCrystalCursor + crystal-cursor.css)
│   │   └── SystemFeedback.vue   # <ClientOnly> host for ToastContainer + ConfirmHost + LoadingOverlayHost
│   │                            #   (ToastCard / ToastIcon / ConfirmModal are their building blocks)
│   ├── three/                   # Layer 3: Client-Only Lazy Three.js Scenes
│   │   ├── CosmicCanvas.vue     # Shared WebGL lifecycle wrapper (DPR cap, IntersectionObserver, disposal)
│   │   ├── CrystalOrbScene.vue  # Hero interactive orb + orbital rings (theme-reactive; hero fallback without avatar)
│   │   └── InteractiveCosmicOrb.vue · MetallicPedestalScene.vue · NebulaPedestalScene.vue  # /admin/login scenes
│   ├── public/                  # Layer 4A: Public Portfolio Domain Sections (re-designable per section)
│   │                            #   SiteHeader, SiteFooter, AmbientBackdrop, Hero* (BioSection, Visual, StatusRow,
│   │                            #   SocialLinks, BioDeepDive), Skills*, Experience*, Projects* (projects/Orbit*),
│   │                            #   EducationCertsSection / CertificationItem (Lightbox), ContactSection, PortfolioError
│   ├── admin/                   # Layer 4B: Admin CMS Domain Components (re-designable per screen)
│   │                            #   layout/ (Sidebar, Topbar, MobileNav, LoginHeader), shared FilterBar, PageHeader,
│   │                            #   RowActions, StatusBadge, ViewSwitcher, ImageUploadField, and per-entity folders
│   │                            #   (overview, skills, experiences, projects, education, certifications, revisions, login)
│   └── design-system/           # /design-system gallery & studio sections
└── pages/                       # Route entries connecting layouts, composables, and sections
```

**System Feedback Rule:** Admin pages surface results through `useAppToast()` (`toast.success(...)`, `toast.fromError(err, title, fallback)`), destructive actions through `await useConfirm().open({...})`, and long blocking operations through `useLoadingOverlay()`. The hosts render once via `<UiSystemFeedback />` in each layout (`default`, `admin`, `design-system`), so pages never mount their own toast/modal containers.

---

## 6. Motion & Animation Architecture (`GSAP`)

- **Packages:** `gsap` (includes `ScrollTrigger` and core timeline/tween engine).
- **Client-Safe Composable (`apps/web/app/composables/useGsap.ts`):**
  - Dynamically registers `ScrollTrigger` on client only (`import.meta.client`).
  - Wraps all animations in `gsap.context(() => { ... }, rootRef)` inside `onMounted()` and guarantees clean teardown via `ctx.revert()` inside `onUnmounted()` (preventing memory leaks or duplicate triggers across Nuxt route transitions).
  - Automatically checks `window.matchMedia('(prefers-reduced-motion: reduce)').matches` — skipping non-essential motion and leaving elements immediately visible at final opacity/position.
- **Choreography & Performance Discipline:**
  - Animate **GPU-composited properties only** (`transform`, `opacity`, `clipPath` sparingly); never animate `backdrop-filter` radius, `box-shadow`, or layout properties (`width`, `top`, `margin`) continuously.
  - **Restraint Rule:** One orchestrated Hero entrance sequence on load, smooth scroll-triggered section reveals (`once: true` to avoid distracting re-triggers while recruiters read), and subtle pointer-reactive sheen on `GlassCard` surfaces.

---

## 7. 3D Graphics Architecture (`Three.js`)

- **Packages:** `three` + `@types/three` (devDependency).
- **Strict Client & Route Isolation:**
  - Every `Three.js` scene **must** be wrapped in `<ClientOnly>` and load `three` via dynamic `import('three')` inside `onMounted()`.
  - Because `import('three')` is dynamically imported only inside Public Portfolio components (`components/three/*`), `/admin/**` and `/print` routes incur **zero Three.js bundle weight**.
- **SSR & Low-Power Fallback:**
  - While SSR renders or hydration completes—and whenever `prefers-reduced-motion: reduce` is enabled or WebGL initialization fails—`CosmicCanvas.vue` renders a lightweight CSS/SVG crystalline halo fallback with zero layout shift (CLS = 0).
- **Lifecycle & GPU Hygiene (`CosmicCanvas.vue`):**
  - Cap `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))` to protect Retina/4K battery and frame rate.
  - Scale down particle/geometry complexity on narrow viewports (`< 768px`).
  - Pause `requestAnimationFrame` automatically when `document.hidden` is true or when the canvas scrolls out of viewport (`IntersectionObserver`).
  - Dispose every `BufferGeometry`, `Material`, `Texture`, and `WebGLRenderer` (`renderer.dispose()`) inside `onUnmounted()`.
- **Theme Synchronization:**
  - `CrystalOrbScene.vue` watches `useColorMode().value` and smoothly updates scene lighting, refraction/wireframe tint, and particle colors when toggling between **Crystal Light** (ice-white/cyan/periwinkle) and **Cosmic Ice** (deep-indigo/hologram-cyan/violet).

---

## 8. Iterative Section Redesign Protocol (Phase 1 → Phase 2)

During **Stage 3**, all sections launch cleanly on the **Phase 1 Unified Baseline** (backed by real PostgreSQL data and `@tara/contracts`). The owner can then iteratively provide custom layout/visual briefs for any section in **Phase 2**, updating only that section's `.vue` component(s):

| Surface | Phase 1 (Unified Baseline) | Phase 2 (Owner-Directed Deep-Dive) |
| :--- | :--- | :--- |
| **Public Hero & Nav** | Clean split/centered Hero + `CrystalOrbScene` 3D orb + sticky glass nav + `ThemeToggle` | Custom Hero composition, interactive HUD telemetry, bespoke 3D focal behavior |
| **Public Skills** | Category-grouped `GlassCard` panels with `CORE` / `PROFICIENT` / `EXPLORING` `SkillChip`s | **Done (2026-12-08):** 3D CSS3D HUD ring (`HudStage`, `HudScreen`, `HudControlConsole` with active-key follow, custom scroll rail, 3s autoplay, long-list auto-scroll) + `CoreStack` (`Skill.featured`, max 5) in Hero & Skills header (`DEC-050`) |
| **Public Experience** | Clean vertical timeline with holographic node markers & expandable tech tags | **Done (2026-12-08):** Interactive GSAP vertical timeline with scroll-linked spine energy beam, diamond node markers, and 3D tilt cards (`ExperienceTimelineItem.vue`) |
| **Public Projects & Detail** | Featured spotlight + 3-column glass grid + `/projects/[slug]` Markdown, gallery & conditional video | **Done (2026-12-08):** HUD orbit ring (left, cards on the ring, focus slot at 3 o'clock, gear-style counter-rotating GSAP rings, half-ring "D" + ▲/▼ above 8 projects) + full detail screen (right); 10s auto-cycle paused while hovering the panel |
| **Public Education, Certs & Contact** | Clean 2-column Education/Certs glass cards + validated Contact form | **Done (2026-12-08):** Holographic `EducationDisplayCase.vue` with projector pedestal, university logo (`DEC-045`), and hover callout wires; Certifications `DetailScreen.vue` + stacked `FolderCard.vue` tablist + Lightbox; interactive Contact form inside reusable `UiHoloConsole` + `UiHoloPedestal` (Three.js metallic pedestal + volumetric beam); end-of-home `JournalCta.vue` in `SiteFooter.vue` |
| **Public Journal (`/journal` & `/journal/[slug]`)** | Bento core-value cards + Interactive SVG/GSAP Horizon Trajectory HUD + `.tara-prose` article feed & reader (`DEC-047`, Step `3.7`) | Iterative visual refinements on the Horizon Trajectory HUD & article cards |
| **Admin CMS (`/admin/**`)** | Clean `@nuxt/ui` v4 workspace inside `layouts/admin.vue` themed to Crystal/Cosmic tokens (incl. 2-tab `/admin/journal`) | Custom-designed Admin dashboard, visual editors, and Career AI Workspace layouts |

**Progress (2026-12-08):** Phase 2 redesigns are complete across all primary Public Portfolio sections (`SiteHeader`, `AmbientBackdrop`, `Hero*`, `Skills` 3D HUD + `CoreStack`, `ExperienceTimelineItem`, `Projects` orbit HUD + `DetailPanel`, `EducationDisplayCase`, `Certifications` `DetailScreen`/`FolderCard`, `ContactSection` on `UiHoloConsole`/`UiHoloPedestal`, `JournalCta`, `PublicScrollStage`), `/journal`, and the Admin CMS (per-entity list/card/stats components, shared `FilterBar`, `MobileNav`, `LampBar` topbar, global System Feedback, and YAML/JSON import).
