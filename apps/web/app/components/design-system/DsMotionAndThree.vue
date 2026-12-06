<script setup lang="ts">
const staggerScopeRef = ref<HTMLElement | null>(null);
const reducedMotionActive = ref(false);
const activeThreeScene = ref<'nebula-pedestal' | 'crystal-orb'>('nebula-pedestal');

const gsapCards = [
  { step: '01', title: 'Context Scoped', note: 'gsap.context() inside onMounted()' },
  { step: '02', title: 'Clean Teardown', note: 'ctx.revert() inside onUnmounted()' },
  { step: '03', title: 'GPU Composited', note: 'Only transform & opacity animated' },
  { step: '04', title: 'A11y Safe', note: 'Respects prefers-reduced-motion' },
];

const threeGuardrails = [
  '<ClientOnly> + dynamic import("three") — zero SSR or /admin bundle overhead',
  'DPR capped at Math.min(window.devicePixelRatio, 2)',
  'Paused automatically via IntersectionObserver & document.hidden',
  'Full BufferGeometry, Material & WebGLRenderer disposal on unmount',
  'Reactive useColorMode() palette transitions (Crystal Light <-> Cosmic Ice)',
];

async function replayStagger() {
  if (!import.meta.client || !staggerScopeRef.value) {
    return;
  }
  if (prefersReducedMotion()) {
    reducedMotionActive.value = true;
    return;
  }
  const { default: gsap } = await import('gsap');
  const items = staggerScopeRef.value.querySelectorAll('[data-ds-stagger]');
  gsap.fromTo(
    items,
    { y: 18, opacity: 0, scale: 0.97 },
    {
      y: 0,
      opacity: 1,
      scale: 1,
      duration: 0.55,
      stagger: 0.08,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    },
  );
}

useGsap(staggerScopeRef, ({ gsap, reducedMotion }) => {
  reducedMotionActive.value = reducedMotion;
  if (reducedMotion) {
    return;
  }
  gsap.from('[data-ds-stagger]', {
    y: 16,
    opacity: 0,
    duration: 0.55,
    stagger: 0.08,
    ease: 'power3.out',
    clearProps: 'transform,opacity',
  });
});
</script>

<template>
  <div class="space-y-8">
    <UiSectionHeader
      eyebrow="05 // 3D & Motion Lab"
      title="Three.js Interactive Scene & GSAP Choreography"
      subtitle="Toggle Crystal Light / Cosmic Ice to watch the 3D scene re-light in real time, or replay GSAP stagger motion."
    />

    <div class="grid gap-6 lg:grid-cols-12">
      <UiGlassCard variant="hud" padding="md" interactive class="lg:col-span-6">
        <div class="space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-1 rounded-xl border border-(--glass-border) bg-(--surface-subtle)/70 p-0.5">
              <button
                type="button"
                class="rounded-lg px-2.5 py-1 font-mono text-[11px] transition-colors cursor-pointer"
                :class="
                  activeThreeScene === 'nebula-pedestal'
                    ? 'bg-(--glass-bg-strong) font-semibold text-(--accent-primary)'
                    : 'text-(--ink-secondary) hover:text-(--ink-primary)'
                "
                @click="activeThreeScene = 'nebula-pedestal'"
              >
                Nebula Pedestal
              </button>
              <button
                type="button"
                class="rounded-lg px-2.5 py-1 font-mono text-[11px] transition-colors cursor-pointer"
                :class="
                  activeThreeScene === 'crystal-orb'
                    ? 'bg-(--glass-bg-strong) font-semibold text-(--accent-primary)'
                    : 'text-(--ink-secondary) hover:text-(--ink-primary)'
                "
                @click="activeThreeScene = 'crystal-orb'"
              >
                Crystal Orb
              </button>
            </div>
            <UiThemeToggle />
          </div>

          <ThreeNebulaPedestalScene
            v-if="activeThreeScene === 'nebula-pedestal'"
            aspect-class="h-[290px] sm:h-[330px]"
          />
          <ThreeCrystalOrbScene
            v-else
            aspect-class="h-[290px] sm:h-[330px]"
          />

          <ul class="space-y-1.5 border-t border-(--glass-border) pt-3 text-xs text-(--ink-secondary)">
            <li v-for="rule in threeGuardrails" :key="rule" class="flex items-start gap-2">
              <span class="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-(--accent-primary)" />
              <span>{{ rule }}</span>
            </li>
          </ul>
        </div>
      </UiGlassCard>

      <UiGlassCard variant="soft" padding="lg" class="lg:col-span-6">
        <div ref="staggerScopeRef" class="flex h-full flex-col justify-between gap-6">
          <div class="space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 class="font-display text-base font-bold text-(--ink-primary)">
                  GSAP + ScrollTrigger (useGsap)
                </h3>
                <p class="font-mono text-[11px] text-(--ink-muted)">
                  prefers-reduced-motion: {{ reducedMotionActive ? 'reduce' : 'no-preference' }}
                </p>
              </div>
              <UiCrystalButton variant="primary" size="sm" @click="replayStagger">
                Replay GSAP Stagger
              </UiCrystalButton>
            </div>

            <div class="grid gap-3 sm:grid-cols-2">
              <div
                v-for="card in gsapCards"
                :key="card.step"
                data-ds-stagger
                class="rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/60 p-4"
              >
                <p class="font-mono text-[11px] text-(--accent-primary)">{{ card.step }}</p>
                <p class="mt-1 font-display text-sm font-semibold text-(--ink-primary)">
                  {{ card.title }}
                </p>
                <p class="mt-1 text-xs text-(--ink-secondary)">{{ card.note }}</p>
              </div>
            </div>
          </div>

          <p class="border-t border-(--glass-border) pt-3 text-xs text-(--ink-muted)">
            Public pages animate once cleanly on load/scroll; Admin CMS stays snappy and distraction-free.
          </p>
        </div>
      </UiGlassCard>
    </div>
  </div>
</template>
