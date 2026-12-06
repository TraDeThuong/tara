<script setup lang="ts">
const colorMode = useColorMode();

const modeLabel = computed(() =>
  colorMode.value === 'dark' ? 'DEV-ONLY · COSMIC ICE' : 'DEV-ONLY · CRYSTAL LIGHT',
);

const layers = [
  {
    layer: 'Layer 01',
    title: 'Tokens & Materiality',
    files: 'assets/css/main.css · app.config.ts',
    description:
      'Semantic CSS variables (:root + .dark), 3-role typography tokens, and multi-layer crystal, prism, chrome & chamfer utilities.',
  },
  {
    layer: 'Layer 02',
    title: '12 Reusable Primitives',
    files: 'components/ui/* (Buttons, Cards, Nav, Timeline, Tabs, Modal...)',
    description:
      'Multi-variant building blocks combining soft translucent depth with angular futuristic HUD geometry.',
  },
  {
    layer: 'Layer 03',
    title: 'Client-Only 3D & Motion',
    files: 'components/three/* · composables/useGsap.ts',
    description:
      'Lazy dynamic-imported Three.js scenes and GSAP ScrollTrigger contexts with reduced-motion fallbacks.',
  },
  {
    layer: 'Layer 04',
    title: 'Isolated Layouts',
    files: 'default.vue · admin.vue (<UApp>) · print.vue · design-system.vue',
    description:
      'Clean boundary separation between Public Portfolio, Admin CMS, ATS Print view, and this standalone Design System workspace.',
  },
];
</script>

<template>
  <div class="space-y-8">
    <div class="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
      <div class="space-y-4">
        <ClientOnly>
          <UiStatusBadge :label="modeLabel" pulse />
          <template #fallback>
            <UiStatusBadge label="DEV-ONLY · CRYSTAL LIGHT" pulse />
          </template>
        </ClientOnly>

        <h1 class="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
          <span class="text-crystal">TARA</span>
          <span class="mt-1.5 block text-2xl font-semibold text-(--ink-primary) sm:text-3xl">
            Standalone Design System &amp; Component Catalog
          </span>
        </h1>

        <p class="max-w-prose text-sm leading-relaxed text-(--ink-secondary) sm:text-base">
          Fully isolated visual language workspace for
          <strong class="font-semibold text-(--ink-primary)">Futuristic Holographic Glassmorphism × Cosmic 3D Interface</strong>.
          Explore every surface, button, navigation shell, timeline, tab, and modal style below, or jump into the
          2-pane Interactive Studio to compose layouts live.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <UiThemeToggle />
        <UiCrystalButton to="/design-system/studio" variant="crystal" size="lg">
          Launch Interactive Studio
        </UiCrystalButton>
      </div>
    </div>

    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <UiGlassCard
        v-for="item in layers"
        :key="item.layer"
        variant="hud"
        padding="md"
        interactive
      >
        <div class="space-y-2.5">
          <p class="font-mono text-[11px] font-medium uppercase tracking-widest text-(--accent-primary)">
            {{ item.layer }}
          </p>
          <h2 class="font-display text-base font-bold text-(--ink-primary)">
            {{ item.title }}
          </h2>
          <p class="font-mono text-[11px] text-(--ink-muted)">
            {{ item.files }}
          </p>
          <p class="text-xs leading-relaxed text-(--ink-secondary)">
            {{ item.description }}
          </p>
        </div>
      </UiGlassCard>
    </div>
  </div>
</template>
