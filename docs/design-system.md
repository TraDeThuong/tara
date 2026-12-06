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
| `--surface-canvas` | `#F3F8FD` | `#070C18` | Base page background canvas |
| `--surface-subtle` | `#E6F0FA` | `#0E172B` | Secondary band / elevated canvas backdrop |
| `--glass-bg` | `rgba(255, 255, 255, 0.62)` | `rgba(15, 24, 46, 0.58)` | Standard translucent glass card surface |
| `--glass-bg-strong` | `rgba(255, 255, 255, 0.82)` | `rgba(19, 31, 58, 0.78)` | Elevated overlays, nav bar, modals, Admin panels |
| `--glass-border` | `rgba(148, 197, 238, 0.45)` | `rgba(125, 211, 252, 0.18)` | Crisp 1px frosted border |
| `--glass-border-accent` | `rgba(56, 189, 248, 0.55)` | `rgba(103, 232, 249, 0.42)` | Active/hover HUD edge & specular highlight |
| `--ink-primary` | `#0F1B2D` | `#EEF5FF` | Primary headings & high-contrast body text |
| `--ink-secondary` | `#334766` | `#B8CBE3` | Supporting descriptions & card summaries |
| `--ink-muted` | `#647A99` | `#7A90B2` | Captions, dates, metadata, HUD micro-labels |
| `--accent-primary` | `#0284C7` *(Ice Cyan-Blue)* | `#38BDF8` *(Hologram Cyan)* | Primary actions, active indicators, links |
| `--accent-secondary` | `#6366F1` *(Iridescent Indigo)* | `#A78BFA` *(Cosmic Violet)* | Secondary gradient stop & crystal prism accents |
| `--accent-glow` | `rgba(56, 189, 248, 0.24)` | `rgba(56, 189, 248, 0.30)` | Ambient halo & hover luminescence |
| `--status-success` | `#059669` | `#34D399` | `PUBLISHED`, `CORE`, healthy states |
| `--status-warning` | `#D97706` | `#FBBF24` | `DRAFT`, `EXPLORING`, caution states |
| `--status-danger` | `#DC2626` | `#F87171` | Validation errors & destructive actions |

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
├── assets/css/main.css          # Semantic tokens (:root + .dark), font tokens, glass utilities
├── composables/
│   ├── useApi.ts                # Typed HTTP + SSR cookie forwarding
│   ├── useAuth.ts               # Admin auth state (Stage 3.1)
│   ├── usePortfolio.ts          # Public & Admin Portfolio APIs (Stage 3.3/3.4)
│   ├── useMediaUpload.ts        # R2 Presigned Upload-on-Save (Stage 3.5)
│   ├── useContact.ts            # Public contact & Admin inbox (Stage 3.6)
│   └── useGsap.ts               # SSR-safe GSAP + ScrollTrigger context helper
├── layouts/
│   ├── default.vue              # Public Portfolio shell (pure Tailwind + ambient backdrop, zero <UApp>)
│   ├── admin.vue                # Admin CMS shell (<UApp> scoped here + glass sidebar/topbar)
│   └── print.vue                # Bare ATS Print-to-PDF layout (Stage 4, zero glass/3D/GSAP)
├── components/
│   ├── ui/                      # Layer 2: Reusable Design System Primitives
│   │   ├── GlassCard.vue        # Variants: 'soft' | 'hud' | 'subtle', interactive pointer sheen
│   │   ├── CrystalButton.vue    # Variants: 'primary' | 'glass' | 'ghost', sizes, NuxtLink/button polymorphic
│   │   ├── SectionFrame.vue     # Consistent max-width container, spacing rhythm, anchor id
│   │   ├── SectionHeader.vue    # HUD eyebrow, display title, optional subtitle
│   │   ├── SkillChip.vue        # Visualizes CORE / PROFICIENT / EXPLORING tiers
│   │   ├── StatusBadge.vue      # Semantic PUBLISHED / DRAFT / availability badge
│   │   ├── ThemeToggle.vue      # Crystal Light <-> Cosmic Ice toggle via useColorMode()
│   │   └── EmptyState.vue       # Consistent empty/fallback presentation
│   ├── three/                   # Layer 3: Client-Only Lazy Three.js Scenes
│   │   ├── CosmicCanvas.vue     # Shared WebGL lifecycle wrapper (DPR cap, IntersectionObserver, disposal)
│   │   └── CrystalOrbScene.vue  # Hero interactive icosahedron/orb + orbital rings (theme-reactive)
│   ├── public/                  # Layer 4A: Public Portfolio Domain Sections (re-designable per section)
│   └── admin/                   # Layer 4B: Admin CMS Domain Components (re-designable per screen)
└── pages/                       # Route entries connecting layouts, composables, and sections
```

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
| **Public Skills** | Category-grouped `GlassCard` panels with `CORE` / `PROFICIENT` / `EXPLORING` `SkillChip`s | Custom proficiency visualization (e.g., orbital/radar/matrix layout) |
| **Public Experience** | Clean vertical timeline with holographic node markers & expandable tech tags | Custom interactive timeline / role showcase |
| **Public Projects & Detail** | Featured spotlight + 3-column glass grid + `/projects/[slug]` Markdown, gallery & conditional video | Custom case-study storytelling layout & interactive media showcase |
| **Public Education, Certs & Contact** | Clean 2-column Education/Certs glass cards + validated Contact form | Custom credential showcase & interactive contact card |
| **Admin CMS (`/admin/**`)** | Clean `@nuxt/ui` v4 workspace inside `layouts/admin.vue` themed to Crystal/Cosmic tokens | Custom-designed Admin dashboard, visual editors, and Career AI Workspace layouts |
