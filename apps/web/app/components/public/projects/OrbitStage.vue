<script setup lang="ts">
import { mod, orbitCardPose, orbitModeFor } from '~/utils/project-orbit';

/**
 * Left half of the Projects section: the glowing HUD ring with project cards riding on it.
 * Up to 8 projects use the full ring; more switch to a half ring ("D", flat edge on the
 * left) showing ~5 cards with ▲ / ▼ arrows. The focus slot is fixed at 3 o'clock.
 */
const props = defineProps<{
  titles: string[];
  activeIndex: number;
  /** Hold the auto-cycle (visitor is reading the detail panel). */
  paused: boolean;
}>();

const emit = defineEmits<{
  select: [index: number];
}>();

const rigEl = ref<HTMLElement | null>(null);

const count = computed(() => props.titles.length);
const mode = computed(() => orbitModeFor(count.value));

const { reducedMotion } = useProjectOrbit({
  rigEl,
  count: () => count.value,
  mode: () => mode.value,
  activeIndex: () => props.activeIndex,
  paused: () => props.paused,
  onAdvance: () => step(1),
});

/** SSR / first-paint poses; afterwards the orbit writes styles directly every frame. */
const initialPoses = props.titles.map((_, index) =>
  orbitCardPose(index, props.activeIndex, props.titles.length, orbitModeFor(props.titles.length)),
);

function initialStyle(index: number) {
  const pose = initialPoses[index];
  if (!pose) return undefined;
  return {
    transform: pose.transform,
    opacity: pose.opacity,
    zIndex: pose.zIndex,
    visibility: pose.hidden ? ('hidden' as const) : undefined,
    '--f': pose.focus,
  };
}

function step(direction: 1 | -1) {
  if (count.value < 2) return;
  emit('select', mod(props.activeIndex + direction, count.value));
}

const statusLabel = computed(() => {
  if (count.value < 2 || reducedMotion.value) return 'Manual';
  return props.paused ? 'Paused · Reading' : 'Auto · 10s';
});

const counter = computed(() => ({
  current: String(props.activeIndex + 1).padStart(2, '0'),
  total: String(count.value).padStart(2, '0'),
}));

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
    event.preventDefault();
    step(1);
  } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
    event.preventDefault();
    step(-1);
  }
}
</script>

<template>
  <div
    class="orbit-stage relative mx-auto select-none"
    :class="mode === 'arc' ? 'orbit-stage--arc' : 'orbit-stage--ring'"
    role="group"
    aria-roledescription="carousel"
    aria-label="Projects orbit"
    @keydown="handleKeydown"
  >
    <!-- Half ring: flat edge with ▲ / ▼ at its ends -->
    <template v-if="mode === 'arc'">
      <span class="orbit-flat-edge" aria-hidden="true" />
      <button
        type="button"
        class="orbit-arrow top-0"
        aria-label="Previous project"
        @click="step(-1)"
      >
        <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M5 15l7-7 7 7" />
        </svg>
      </button>
      <button
        type="button"
        class="orbit-arrow bottom-0"
        aria-label="Next project"
        @click="step(1)"
      >
        <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>
    </template>

    <div class="orbit-clip">
      <div ref="rigEl" class="orbit-rig relative aspect-square">
        <PublicProjectsOrbitRingArt :mode="mode" />

        <!-- Readout: center of the ring, or just inside the flat edge on the half ring -->
        <div
          class="orbit-readout pointer-events-none absolute top-1/2 flex flex-col gap-[0.6cqw]"
          :class="mode === 'arc' ? 'left-[49.5%] max-w-[19cqw] -translate-y-1/2 items-start' : 'left-1/2 -translate-1/2 items-center text-center'"
        >
          <span class="font-mono text-[clamp(8px,1.5cqw,11px)] uppercase tracking-[0.3em] text-(--ink-muted)">
            Project
          </span>
          <span class="font-display text-[clamp(26px,7.5cqw,56px)] leading-none font-bold text-(--ink-primary) [text-shadow:0_0_24px_var(--accent-glow)]">
            {{ counter.current }}<span class="text-[0.4em] text-(--ink-muted)"> / {{ counter.total }}</span>
          </span>
          <span
            class="flex items-center gap-[0.8cqw] font-mono text-[clamp(8px,1.4cqw,10px)] uppercase tracking-[0.2em]"
            :class="paused ? 'text-(--status-warning)' : 'text-(--accent-primary)'"
          >
            <span class="h-[0.9cqw] min-h-1.5 w-[0.9cqw] min-w-1.5 rounded-full bg-current" :class="!paused && count > 1 && 'animate-pulse'" />
            {{ statusLabel }}
          </span>
        </div>

        <PublicProjectsOrbitCard
          v-for="(title, index) in titles"
          :key="index"
          :title="title"
          :index="index"
          :active="index === activeIndex"
          :style="initialStyle(index)"
          @select="emit('select', index)"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.orbit-rig {
  container-type: inline-size;
}

/* Full ring: square, sized by the column and the viewport height. */
.orbit-stage--ring {
  width: min(100%, 60svh, 560px);
}

.orbit-stage--ring .orbit-rig {
  width: 100%;
}

/* Half ring: show only the right half of the rig; the clip edge is the flat side of the "D". */
.orbit-stage--arc {
  --rig: min(60svh, 580px, 175vw);
  width: calc(var(--rig) * 0.53);
}

.orbit-stage--arc .orbit-clip {
  overflow: hidden;
}

.orbit-stage--arc .orbit-rig {
  width: var(--rig);
  margin-left: calc(var(--rig) * -0.47);
}

.orbit-flat-edge {
  position: absolute;
  top: 56px;
  bottom: 56px;
  left: 1px;
  z-index: 1;
  width: 2px;
  border-radius: 2px;
  background: linear-gradient(to bottom, transparent, var(--accent-primary) 18%, var(--accent-primary) 82%, transparent);
  box-shadow: 0 0 10px var(--accent-glow), 0 0 22px var(--accent-glow);
  pointer-events: none;
}

.orbit-arrow {
  position: absolute;
  left: 0;
  z-index: 20;
  display: flex;
  height: 40px;
  width: 40px;
  cursor: pointer;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  border: 1px solid var(--glass-border-accent);
  background: var(--glass-bg-strong);
  color: var(--ink-primary);
  box-shadow: 0 0 20px -8px var(--accent-glow);
  backdrop-filter: blur(10px);
  transition:
    transform 0.2s ease,
    color 0.2s ease,
    border-color 0.2s ease;
}

.orbit-arrow:hover {
  transform: scale(1.08);
  border-color: var(--accent-primary);
  color: var(--accent-primary);
}

.orbit-arrow:focus-visible {
  outline: 2px solid var(--accent-primary);
  outline-offset: 2px;
}
</style>
