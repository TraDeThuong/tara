<script setup lang="ts">
const api = useApi();
const isDev = import.meta.dev;

const {
  data: health,
  error,
  status,
  refresh,
} = await useAsyncData('api-health', () => api.checkHealth());

const heroScopeRef = ref<HTMLElement | null>(null);

useGsap(heroScopeRef, ({ gsap, reducedMotion }) => {
  if (reducedMotion) {
    return;
  }

  gsap.from('[data-gsap="hero-item"]', {
    y: 20,
    opacity: 0,
    duration: 0.7,
    stagger: 0.08,
    ease: 'power3.out',
    clearProps: 'transform,opacity',
  });
});
</script>

<template>
  <div>
    <UiSectionFrame id="about" spacious>
      <div
        ref="heroScopeRef"
        class="grid items-center gap-8 lg:grid-cols-12 lg:gap-10"
      >
        <div class="space-y-5 lg:col-span-7">
          <div data-gsap="hero-item">
            <UiStatusBadge label="Design System Baseline · Crystal Light" pulse />
          </div>

          <h1
            data-gsap="hero-item"
            class="font-display text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl"
          >
            <span class="text-crystal">TARA</span>
            <span class="mt-2 block text-2xl font-semibold text-(--ink-primary) sm:text-3xl">
              Futuristic Portfolio &amp; AI Career Platform
            </span>
          </h1>

          <p
            data-gsap="hero-item"
            class="max-w-prose text-base leading-relaxed text-(--ink-secondary)"
          >
            Phase 1 unified aesthetic foundation combining translucent holographic glassmorphism,
            Crystal Light &amp; Cosmic Ice dual theming, GSAP choreography, and client-only
            Three.js 3D accents.
          </p>

          <div data-gsap="hero-item" class="flex flex-wrap items-center gap-3 pt-1">
            <UiCrystalButton
              :to="isDev ? '/design-system' : undefined"
              :href="isDev ? undefined : '#foundation-preview'"
              variant="primary"
              size="lg"
            >
              {{ isDev ? 'Open Design System' : 'Explore System Preview' }}
            </UiCrystalButton>
            <UiCrystalButton to="/admin/login" variant="glass" size="lg">
              Admin Workspace
            </UiCrystalButton>
          </div>
        </div>

        <div data-gsap="hero-item" class="lg:col-span-5">
          <UiGlassCard variant="hud" padding="sm" interactive>
            <ThreeCrystalOrbScene aspect-class="h-[300px] sm:h-[360px]" />
          </UiGlassCard>
        </div>
      </div>
    </UiSectionFrame>

    <UiSectionFrame id="foundation-preview">
      <UiSectionHeader
        eyebrow="Step 3.2 // Foundation"
        title="Reusable UI Primitives & Live Stack Check"
        subtitle="Shared glass surfaces, skill tier chips, and live API/PostgreSQL health verified before Vertical Slice 1."
      />

      <div class="grid gap-6 md:grid-cols-2">
        <UiGlassCard variant="soft" padding="lg" interactive>
          <div class="space-y-4">
            <p class="font-mono text-xs uppercase tracking-wider text-(--accent-primary)">
              Skill Tiers Preview
            </p>
            <div class="flex flex-wrap gap-2.5">
              <UiSkillChip name="TypeScript" proficiency="CORE" />
              <UiSkillChip name="Nuxt 4" proficiency="PROFICIENT" />
              <UiSkillChip name="Three.js" proficiency="EXPLORING" />
            </div>
            <p class="text-sm leading-relaxed text-(--ink-secondary)">
              Components in <code class="font-mono text-xs text-(--ink-primary)">components/ui/*</code>
              will power every Public section and support iterative section-by-section redesigns.
            </p>
          </div>
        </UiGlassCard>

        <UiGlassCard variant="hud" padding="lg" interactive>
          <div class="space-y-4">
            <div class="flex items-center justify-between gap-2">
              <p class="font-mono text-xs uppercase tracking-wider text-(--accent-primary)">
                API &amp; PostgreSQL Health
              </p>
              <UiStatusBadge
                :label="health?.database === 'connected' ? 'CONNECTED' : 'CHECKING'"
                :tone="error ? 'danger' : health?.database === 'connected' ? 'success' : 'warning'"
              />
            </div>

            <p class="text-xs text-(--ink-muted)">
              API Base:
              <code class="rounded bg-(--surface-subtle) px-1.5 py-0.5 font-mono text-(--ink-primary)">
                {{ api.baseURL }}
              </code>
            </p>

            <div class="rounded-xl border border-(--glass-border) bg-(--surface-subtle)/60 p-4 text-sm">
              <div v-if="status === 'pending'" class="text-(--ink-muted)">
                Checking API &amp; database connectivity...
              </div>
              <div v-else-if="error" class="space-y-1 text-(--status-danger)">
                <p class="font-medium">Connection check failed</p>
                <p class="text-xs opacity-90">{{ error.message }}</p>
              </div>
              <div v-else-if="health" class="space-y-2">
                <div class="flex items-center justify-between">
                  <span class="text-(--ink-muted)">Service</span>
                  <span class="font-mono text-(--ink-primary)">{{ health.service }}</span>
                </div>
                <div class="flex items-center justify-between">
                  <span class="text-(--ink-muted)">API Status</span>
                  <span class="font-semibold text-(--status-success)">{{ health.status }}</span>
                </div>
                <div class="flex items-center justify-between">
                  <span class="text-(--ink-muted)">Database</span>
                  <span class="font-semibold text-(--status-success)">{{ health.database }}</span>
                </div>
              </div>
            </div>

            <UiCrystalButton variant="glass" size="sm" @click="refresh()">
              Re-check /health
            </UiCrystalButton>
          </div>
        </UiGlassCard>
      </div>
    </UiSectionFrame>
  </div>
</template>
