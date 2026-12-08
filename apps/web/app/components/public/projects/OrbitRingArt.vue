<script setup lang="ts">
import {
  ORBIT_CARD_RADIUS,
  ORBIT_TRACK_RADIUS,
  ORBIT_VIEWBOX,
  arcPath,
  dotRing,
  gearTicks,
  progressPath,
  type OrbitMode,
} from '~/utils/project-orbit';

/**
 * Static artwork of the Projects orbit HUD. Each rotating ring is its own SVG layer
 * (`data-orbit-layer`) so the rig can spin it with a compositor-only transform; the
 * glow filter is rasterized once per layer instead of every frame.
 */
const props = defineProps<{
  mode: OrbitMode;
}>();

const VB = `0 0 ${ORBIT_VIEWBOX} ${ORBIT_VIEWBOX}`;

/** Outer hairline arcs with gaps (like the reference HUD). */
const outerArcs = [
  arcPath(291, -168, -100),
  arcPath(291, -88, 62),
  arcPath(291, 74, 176),
  arcPath(298, -40, 34),
  arcPath(298, 118, 152),
  arcPath(284, 160, 214),
];

/** Four thick glowing bars at 12 / 3 / 6 / 9 o'clock. */
const bars = [0, 90, 180, 270].map((center) => arcPath(266, center - 24, center + 24));

const teeth = gearTicks(250, 72, 5, 6);
const dots = dotRing(150, 48, 12);

const progressD = computed(() => progressPath(props.mode));
</script>

<template>
  <div class="orbit-art pointer-events-none absolute inset-0" aria-hidden="true">
    <!-- Outer hairlines (fastest, counter-rotating) -->
    <div data-orbit-layer="outer" class="orbit-layer orbit-layer--spin">
      <svg class="orbit-glow" :viewBox="VB">
        <path v-for="(d, i) in outerArcs" :key="i" :d="d" class="orbit-stroke" stroke-width="2" fill="none" />
      </svg>
    </div>

    <!-- Thick bars + thin ring through them -->
    <div data-orbit-layer="bars" class="orbit-layer orbit-layer--spin">
      <svg class="orbit-glow" :viewBox="VB">
        <circle cx="300" cy="300" r="277" class="orbit-stroke opacity-60" stroke-width="1.2" fill="none" />
        <path v-for="(d, i) in bars" :key="i" :d="d" class="orbit-bar" stroke-width="17" fill="none" />
        <path v-for="(d, i) in bars" :key="`hl-${i}`" :d="d" class="orbit-bar-core" stroke-width="3" fill="none" />
      </svg>
    </div>

    <!-- Gear teeth -->
    <div data-orbit-layer="teeth" class="orbit-layer orbit-layer--spin">
      <svg class="orbit-glow" :viewBox="VB">
        <line
          v-for="(t, i) in teeth"
          :key="i"
          :x1="t.x1"
          :y1="t.y1"
          :x2="t.x2"
          :y2="t.y2"
          class="orbit-stroke"
          :class="t.major ? 'opacity-90' : 'opacity-45'"
          :stroke-width="t.major ? 2 : 1.2"
        />
      </svg>
    </div>

    <!-- Inner dot ring (moves with the cards) -->
    <div data-orbit-layer="dots" class="orbit-layer orbit-layer--spin">
      <svg class="orbit-glow" :viewBox="VB">
        <circle v-for="(d, i) in dots" :key="i" :cx="d.cx" :cy="d.cy" :r="d.r" class="orbit-dot" />
      </svg>
    </div>

    <!-- Static: progress track, focus reticle -->
    <svg class="orbit-layer orbit-glow" :viewBox="VB">
      <path :d="progressD" class="orbit-stroke opacity-30" stroke-width="1.5" fill="none" />
      <path
        data-orbit-progress
        :d="progressD"
        pathLength="1"
        stroke-dasharray="1"
        stroke-dashoffset="1"
        class="orbit-progress"
        stroke-width="4"
        stroke-linecap="round"
        fill="none"
      />

      <g data-orbit-reticle class="orbit-reticle">
        <path :d="arcPath(ORBIT_CARD_RADIUS - 42, -14, 14)" class="orbit-stroke" stroke-width="2.5" fill="none" />
        <path :d="arcPath(ORBIT_TRACK_RADIUS + 6, -14, 14)" class="orbit-stroke" stroke-width="2.5" fill="none" />
        <path d="M 600 300 L 586 291 L 586 309 Z" class="orbit-dot" />
      </g>
    </svg>
  </div>
</template>

<style scoped>
/*
 * The spinning wrapper is the composited layer; the glow filter sits on the SVG inside it,
 * so it is rasterized once into that layer instead of being re-applied by the compositor on
 * every frame. The glow is an isotropic blur with no offset, so blur-then-rotate renders the
 * same pixels as the former rotate-then-blur.
 */
.orbit-layer {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  color: var(--accent-primary);
}

.orbit-layer--spin {
  will-change: transform;
}

.orbit-glow {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
  filter: drop-shadow(0 0 4px var(--accent-glow)) drop-shadow(0 0 10px var(--accent-glow));
}

.orbit-stroke {
  stroke: currentColor;
}

.orbit-dot {
  fill: var(--accent-tertiary);
}

.orbit-bar {
  stroke: var(--accent-tertiary);
  opacity: 0.75;
}

.orbit-bar-core {
  stroke: var(--glow-core);
  opacity: 0.85;
}

.orbit-progress {
  stroke: var(--accent-tertiary);
}

.orbit-reticle {
  transform-box: view-box;
  transform-origin: 300px 300px;
}

:global(.dark) .orbit-layer {
  color: #7dd3fc;
}

:global(.dark) .orbit-glow {
  filter: drop-shadow(0 0 5px rgba(56, 189, 248, 0.75)) drop-shadow(0 0 16px rgba(56, 189, 248, 0.45));
}

:global(.dark) .orbit-bar {
  stroke: #bae6fd;
  opacity: 0.92;
}
</style>
