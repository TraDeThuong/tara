# @tara/web — Nuxt 4 Frontend

Public Portfolio (`/`, `/projects/[slug]`) and Admin CMS (`/admin/**`) for TARA.

- **Stack:** Nuxt 4, Vue 3, TypeScript (`vue-tsc`), Tailwind CSS v4, `@nuxt/ui` v4 (scoped to `layouts/admin.vue`), GSAP, Three.js
- **Shared types & schemas:** `@tara/contracts` (`packages/contracts`)
- **Design system:** see [`docs/design-system.md`](../../docs/design-system.md); live gallery at `/design-system` (dev)

## Commands

Run from the repository root (these build `@tara/contracts` first):

```bash
pnpm dev:web      # Nuxt dev server on http://localhost:3000 (expects the API on :4000)
pnpm typecheck    # contracts + api + web (nuxt typecheck / vue-tsc)
pnpm build        # contracts + api + web (Nitro production bundle)
```

Full setup (database, environment, API) is described in the root [`README.md`](../../README.md).
