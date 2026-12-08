<script setup lang="ts">
import type { JournalHorizonNode, JournalProfileDto } from '@tara/contracts';
import { prefersReducedMotion } from '~/composables/useGsap';
import { renderSafeMarkdown } from '~/utils/markdown';

const props = defineProps<{
  profile: JournalProfileDto;
}>();

const horizonScopeRef = ref<HTMLElement | null>(null);
const beamPathRef = ref<SVGPathElement | null>(null);
const activeIndex = ref(0);
const stageMousePos = ref({ x: 50, y: 50 });
const isStageHovered = ref(false);

let gsapInstance: typeof import('gsap')['default'] | null = null;

const horizons = computed<JournalHorizonNode[]>(() => props.profile.horizons);
const safeActiveIndex = computed(() => {
  const len = horizons.value.length;
  if (len === 0) return 0;
  return Math.min(Math.max(0, activeIndex.value), len - 1);
});

const renderedFuture = computed(() => renderSafeMarkdown(props.profile.futureMarkdown));

// Quadratic Bezier curve across the 960x180 SVG stage:
// P0=(80, 132), P1=(480, 26), P2=(880, 72)
const SVG_P0 = { x: 80, y: 132 };
const SVG_P1 = { x: 480, y: 26 };
const SVG_P2 = { x: 880, y: 72 };
const ARC_PATH = `M ${SVG_P0.x} ${SVG_P0.y} Q ${SVG_P1.x} ${SVG_P1.y} ${SVG_P2.x} ${SVG_P2.y}`;
const TOTAL_ARC_LENGTH = 840;

function bezierPoint(t: number): { x: number; y: number } {
  const inv = 1 - t;
  const x = inv * inv * SVG_P0.x + 2 * inv * t * SVG_P1.x + t * t * SVG_P2.x;
  const y = inv * inv * SVG_P0.y + 2 * inv * t * SVG_P1.y + t * t * SVG_P2.y;
  return {
    x: Math.round(x * 100) / 100,
    y: Math.round(y * 100) / 100,
  };
}

interface PositionedNode {
  node: JournalHorizonNode;
  index: number;
  t: number;
  x: number;
  y: number;
  leftPercent: number;
  topPercent: number;
}

const positionedNodes = computed<PositionedNode[]>(() => {
  const list = horizons.value;
  const count = list.length;
  return list.map((node, index) => {
    const t = count <= 1 ? 0.5 : index / (count - 1);
    const point = bezierPoint(t);
    return {
      node,
      index,
      t,
      x: point.x,
      y: point.y,
      leftPercent: Math.round((point.x / 960) * 10000) / 100,
      topPercent: Math.round((point.y / 180) * 10000) / 100,
    };
  });
});

const activeNode = computed(() => horizons.value[safeActiveIndex.value] ?? null);

const activeProgressPercent = computed(() => {
  const node = positionedNodes.value[safeActiveIndex.value];
  return Math.round((node ? node.t : 0) * 100);
});

const targetDashOffset = computed(() => {
  const node = positionedNodes.value[safeActiveIndex.value];
  const progress = node ? node.t : 0;
  return Math.round((1 - progress) * TOTAL_ARC_LENGTH);
});

const stageGridClass = computed(() => {
  const len = horizons.value.length;
  if (len <= 2) return 'md:grid-cols-2';
  if (len === 3) return 'md:grid-cols-3';
  return 'md:grid-cols-2 lg:grid-cols-4';
});

function handleStageMouseMove(e: MouseEvent) {
  const el = e.currentTarget as HTMLElement | null;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  stageMousePos.value = {
    x: ((e.clientX - rect.left) / rect.width) * 100,
    y: ((e.clientY - rect.top) / rect.height) * 100,
  };
}

function syncBeam(animate: boolean) {
  const path = beamPathRef.value;
  if (!path) return;
  const length = path.getTotalLength() || TOTAL_ARC_LENGTH;
  const node = positionedNodes.value[safeActiveIndex.value];
  const offset = (1 - (node ? node.t : 0)) * length;

  path.style.strokeDasharray = `${length}`;

  if (!animate || !gsapInstance || prefersReducedMotion()) {
    path.style.strokeDashoffset = `${offset}`;
    return;
  }

  gsapInstance.to(path, {
    strokeDashoffset: offset,
    duration: 0.65,
    ease: 'power3.out',
  });
}

function selectStage(index: number) {
  activeIndex.value = index;
}

useGsap(horizonScopeRef, ({ gsap, reducedMotion }) => {
  gsapInstance = gsap;
  syncBeam(!reducedMotion);
});

watch(safeActiveIndex, () => {
  syncBeam(true);
});

watch(
  () => horizons.value.length,
  () => {
    nextTick(() => syncBeam(false));
  },
);
</script>

<template>
  <div ref="horizonScopeRef">
    <UiSectionFrame id="horizon" spacious>
      <UiSectionHeader
        eyebrow="Future Direction"
        title="Where I Am Heading"
        subtitle="My written outlook paired with the interactive trajectory guiding what I learn and build next."
        style-variant="hud-split"
      />

      <!-- Part 1: Personal Future Direction Manifesto Card -->
      <UiGlassCard variant="crystal" padding="lg" class="relative mb-8 overflow-hidden">
        <!-- Decorative Architectural Circuit Corner -->
        <svg
          aria-hidden="true"
          class="pointer-events-none absolute top-0 right-0 h-36 w-80 opacity-45"
          viewBox="0 0 320 144"
          fill="none"
        >
          <path
            d="M320 22 H210 L178 54 H96 M320 38 H218 L186 70 H132"
            stroke="var(--accent-primary)"
            stroke-opacity="0.35"
            stroke-width="1"
          />
          <path d="M92 54h8M96 50v8 M128 70h8M132 66v8" stroke="var(--accent-secondary)" stroke-width="1.2" />
        </svg>

        <div class="relative z-10 space-y-5">
          <!-- Micro Telemetry Header -->
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-(--glass-border)/80 pb-3.5">
            <div class="flex items-center gap-2.5">
              <span class="rounded border border-(--accent-primary)/30 bg-(--accent-primary)/10 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-[0.2em] text-(--accent-primary) uppercase">
                01 // Strategic Outlook
              </span>
              <span class="hidden font-mono text-[10px] tracking-[0.18em] text-(--ink-muted) uppercase sm:inline">
                DIRECTION_BRIEF.MD
              </span>
            </div>
            <span class="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.18em] text-(--ink-muted) uppercase">
              <span class="inline-block h-1.5 w-1.5 rounded-full bg-(--accent-secondary)" />
              Long-Term Vector
            </span>
          </div>

          <!-- Prose with Luminous Side Rail -->
          <div class="relative border-l-2 border-(--accent-primary)/40 pl-5 sm:pl-7">
            <span
              aria-hidden="true"
              class="absolute top-0 -left-[2px] h-12 w-[2px] bg-gradient-to-b from-(--accent-primary) to-(--accent-secondary)"
            />
            <div class="tara-prose max-w-4xl" v-html="renderedFuture" />
          </div>
        </div>
      </UiGlassCard>

      <!-- Part 2: Interactive Horizon Trajectory Console (SVG + GSAP + Synchronized HUD Cards) -->
      <UiGlassCard
        v-if="horizons.length > 0"
        variant="hud"
        padding="lg"
        class="horizon-console relative overflow-hidden"
        :style="{
          '--spot-x': `${stageMousePos.x}%`,
          '--spot-y': `${stageMousePos.y}%`,
        }"
        @mousemove="handleStageMouseMove"
        @mouseenter="isStageHovered = true"
        @mouseleave="isStageHovered = false"
      >
        <!-- Interactive Cursor Spotlight -->
        <span
          aria-hidden="true"
          class="horizon-console-spotlight pointer-events-none absolute inset-0 transition-opacity duration-500"
          :class="isStageHovered ? 'opacity-100' : 'opacity-0'"
        />

        <!-- Tech Blueprint Grid + Ambient Glow -->
        <span aria-hidden="true" class="horizon-console-grid pointer-events-none absolute inset-0" />
        <span
          aria-hidden="true"
          class="pointer-events-none absolute -top-24 right-1/4 h-64 w-64 rounded-full bg-(--accent-primary)/14 blur-3xl"
        />
        <span
          aria-hidden="true"
          class="pointer-events-none absolute -bottom-24 left-1/4 h-64 w-64 rounded-full bg-(--accent-secondary)/14 blur-3xl"
        />

        <div class="relative z-10 space-y-8">
          <!-- Telemetry Header -->
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-(--glass-border) pb-4">
            <div class="flex flex-wrap items-center gap-2.5">
              <span class="relative flex h-2.5 w-2.5" aria-hidden="true">
                <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-(--accent-primary) opacity-65" />
                <span class="relative inline-flex h-2.5 w-2.5 rounded-full bg-(--accent-primary) shadow-[0_0_10px_var(--accent-primary)]" />
              </span>
              <span class="font-mono text-xs font-semibold tracking-[0.2em] text-(--accent-primary) uppercase">
                02 // Trajectory Vector :: Interactive Horizon Map
              </span>
            </div>

            <div v-if="activeNode" class="flex flex-wrap items-center gap-2.5 font-mono text-xs">
              <span class="rounded-md border border-(--glass-border) bg-(--surface-subtle)/70 px-2.5 py-1 text-(--ink-muted)">
                LOCK:
                <span class="font-semibold text-(--ink-primary)">{{ activeNode.phase }}</span>
              </span>
              <span class="hidden rounded-md border border-(--accent-primary)/30 bg-(--accent-primary)/10 px-2.5 py-1 text-(--accent-primary) sm:inline-block">
                VECTOR {{ activeProgressPercent }}%
              </span>
            </div>
          </div>

          <!-- Desktop Orbital Flight Path Stage -->
          <div class="relative hidden pt-7 select-none md:block">
            <div class="relative h-48 w-full">
              <svg
                viewBox="0 0 960 180"
                preserveAspectRatio="none"
                class="h-full w-full overflow-visible"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="horizon-beam-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stop-color="var(--accent-primary)" />
                    <stop offset="60%" stop-color="var(--accent-secondary)" />
                    <stop offset="100%" stop-color="var(--accent-tertiary)" />
                  </linearGradient>

                  <linearGradient id="horizon-spark-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stop-color="var(--accent-primary)" stop-opacity="0" />
                    <stop offset="70%" stop-color="#ffffff" stop-opacity="0.95" />
                    <stop offset="100%" stop-color="var(--accent-secondary)" stop-opacity="0" />
                  </linearGradient>

                  <filter id="horizon-beam-glow" x="-15%" y="-35%" width="130%" height="170%">
                    <feGaussianBlur stdDeviation="4.5" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                <!-- Subtle HUD Coordinate Grid & Top/Bottom Micro Rulers -->
                <g stroke="var(--glass-border)" stroke-width="1" opacity="0.5">
                  <line x1="24" y1="36" x2="936" y2="36" stroke-dasharray="2 6" />
                  <line x1="24" y1="90" x2="936" y2="90" stroke-dasharray="2 6" />
                  <line x1="24" y1="144" x2="936" y2="144" stroke-dasharray="2 6" />
                  <!-- Vertical Sector Dividers -->
                  <line x1="280" y1="12" x2="280" y2="168" stroke-dasharray="2 8" opacity="0.45" />
                  <line x1="480" y1="8" x2="480" y2="172" stroke-dasharray="2 8" opacity="0.6" />
                  <line x1="680" y1="12" x2="680" y2="168" stroke-dasharray="2 8" opacity="0.45" />
                </g>

                <!-- Ruler Ticks Along Bottom Baseline -->
                <g stroke="var(--accent-primary)" stroke-opacity="0.32" stroke-width="1">
                  <path d="M80 176v-8M160 176v-4M240 176v-6M320 176v-4M400 176v-6M480 176v-10M560 176v-6M640 176v-4M720 176v-6M800 176v-4M880 176v-8" />
                </g>

                <!-- Decorative 45-Degree Tech Circuit Traces Flanking the Trajectory -->
                <g stroke="var(--accent-primary)" stroke-opacity="0.28" stroke-width="1.1" fill="none">
                  <!-- Left Origin Lead-in Bus -->
                  <path d="M0 156 H46 L70 132 H80" />
                  <path d="M0 166 H52 L74 144 H115" stroke-opacity="0.18" />
                  <!-- Right Horizon Exit Bus -->
                  <path d="M880 72 H902 L926 48 H960" />
                  <path d="M855 84 H908 L932 60 H960" stroke-opacity="0.18" />
                  <!-- Precision Crosshairs -->
                  <path d="M111 144h8M115 140v8 M851 84h8M855 80v8 M476 16h8M480 12v8" />
                </g>

                <!-- Vertical Drop Stems & Target Anchor Ticks from Waypoints -->
                <g>
                  <template v-for="item in positionedNodes" :key="`stem-${item.index}`">
                    <line
                      :x1="item.x"
                      :y1="item.y"
                      :x2="item.x"
                      y2="174"
                      :stroke="item.index === safeActiveIndex ? 'var(--accent-primary)' : 'var(--glass-border)'"
                      :stroke-width="item.index === safeActiveIndex ? 1.75 : 1"
                      stroke-dasharray="3 4"
                      :opacity="item.index === safeActiveIndex ? 0.95 : 0.45"
                    />
                    <!-- Horizontal Anchor Bar at Bottom of Active Stem -->
                    <line
                      v-if="item.index === safeActiveIndex"
                      :x1="item.x - 14"
                      y1="175"
                      :x2="item.x + 14"
                      y2="175"
                      stroke="var(--accent-secondary)"
                      stroke-width="2"
                    />
                  </template>
                </g>

                <!-- Base Dashed Trajectory Guide Rail -->
                <path
                  :d="ARC_PATH"
                  fill="none"
                  stroke="var(--glass-border)"
                  stroke-width="2"
                  stroke-dasharray="5 6"
                />

                <!-- Ambient Outer Glow Under-Path -->
                <path
                  :d="ARC_PATH"
                  fill="none"
                  stroke="url(#horizon-beam-gradient)"
                  stroke-width="10"
                  stroke-linecap="round"
                  opacity="0.14"
                />

                <!-- Active Luminous Beam Path (GSAP Controlled) -->
                <path
                  ref="beamPathRef"
                  :d="ARC_PATH"
                  fill="none"
                  stroke="url(#horizon-beam-gradient)"
                  stroke-width="3.5"
                  stroke-linecap="round"
                  filter="url(#horizon-beam-glow)"
                  :stroke-dasharray="TOTAL_ARC_LENGTH"
                  :stroke-dashoffset="targetDashOffset"
                />

                <!-- Continuous Traveling Telemetry Energy Pulse -->
                <path
                  :d="ARC_PATH"
                  fill="none"
                  stroke="url(#horizon-spark-gradient)"
                  stroke-width="2.5"
                  stroke-linecap="round"
                  class="horizon-arc-pulse"
                />
              </svg>

              <!-- Interactive Waypoint Controls Positioned Along the Curve -->
              <button
                v-for="item in positionedNodes"
                :key="`waypoint-${item.index}`"
                type="button"
                :aria-pressed="item.index === safeActiveIndex"
                :aria-label="`Select horizon stage ${item.node.phase}: ${item.node.title}`"
                class="group absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer focus:outline-none"
                :style="{
                  left: `${item.leftPercent}%`,
                  top: `${item.topPercent}%`,
                }"
                @click="selectStage(item.index)"
                @mouseenter="selectStage(item.index)"
              >
                <!-- Phase Coordinate Pill Above Node -->
                <span
                  class="mb-2.5 flex -translate-y-7 items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold whitespace-nowrap backdrop-blur-md transition-all duration-300"
                  :class="
                    item.index === safeActiveIndex
                      ? 'border-(--glass-border-accent) bg-(--glass-bg-strong) text-(--accent-primary) shadow-[0_8px_20px_-4px_var(--accent-glow)]'
                      : 'border-(--glass-border) bg-(--glass-bg)/85 text-(--ink-muted) group-hover:border-(--glass-border-accent) group-hover:text-(--ink-primary)'
                  "
                >
                  <span class="opacity-60">0{{ item.index + 1 }}</span>
                  <span class="opacity-40">/</span>
                  <span>{{ item.node.phase }}</span>
                </span>

                <!-- Glowing Orbital Waypoint Core with Rotating Reticle -->
                <span
                  class="relative mx-auto -mt-5 flex h-7 w-7 items-center justify-center rounded-full border transition-transform duration-300 group-hover:scale-110"
                  :class="
                    item.index === safeActiveIndex
                      ? 'scale-115 border-(--accent-primary) bg-(--surface-canvas) shadow-[0_0_22px_var(--accent-glow)]'
                      : item.index < safeActiveIndex
                        ? 'border-(--accent-primary)/75 bg-(--surface-canvas)'
                        : 'border-(--glass-border) bg-(--surface-canvas)'
                  "
                >
                  <!-- Rotating Dashed Outer Target Ring on Active Node -->
                  <span
                    v-if="item.index === safeActiveIndex"
                    aria-hidden="true"
                    class="horizon-reticle-spin pointer-events-none absolute -inset-1.5 rounded-full border border-dashed border-(--accent-secondary)/80"
                  />
                  <span
                    v-if="item.index === safeActiveIndex"
                    class="absolute inset-0 animate-ping rounded-full bg-(--accent-primary)/30"
                  />
                  <span
                    class="h-2.5 w-2.5 rounded-full transition-colors"
                    :class="
                      item.index <= safeActiveIndex
                        ? 'bg-gradient-to-br from-(--accent-primary) to-(--accent-secondary)'
                        : 'bg-(--ink-muted)/45'
                    "
                  />
                </span>
              </button>
            </div>
          </div>

          <!-- Synchronized Horizon Stage Cards (Mobile vertical glowing rail + Desktop grid) -->
          <div class="relative pl-6 md:pl-0">
            <!-- Mobile Vertical Trajectory Rail -->
            <div
              aria-hidden="true"
              class="absolute top-3 bottom-3 left-2 w-0.5 rounded-full bg-gradient-to-b from-(--accent-primary) via-(--accent-secondary) to-(--glass-border) md:hidden"
            />

            <div class="grid gap-4" :class="stageGridClass">
              <button
                v-for="(node, idx) in horizons"
                :key="`${node.phase}-${idx}`"
                type="button"
                :aria-pressed="idx === safeActiveIndex"
                class="group relative flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border p-5 text-left transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-(--accent-primary)"
                :class="
                  idx === safeActiveIndex
                    ? '-translate-y-0.5 border-(--glass-border-accent) bg-(--glass-bg-strong) shadow-[0_16px_38px_-14px_var(--accent-glow)]'
                    : 'border-(--glass-border) bg-(--glass-bg)/60 opacity-85 hover:-translate-y-0.5 hover:border-(--glass-border-accent)/75 hover:opacity-100'
                "
                @click="selectStage(idx)"
                @mouseenter="selectStage(idx)"
              >
                <!-- Subtle Circuit Corner Line Inside Active Card -->
                <svg
                  v-if="idx === safeActiveIndex"
                  aria-hidden="true"
                  class="pointer-events-none absolute right-0 bottom-0 h-20 w-36 opacity-50"
                  viewBox="0 0 144 80"
                  fill="none"
                >
                  <path
                    d="M144 58 H94 L76 40 H36 M144 68 H100 L82 50 H56"
                    stroke="var(--accent-primary)"
                    stroke-opacity="0.45"
                    stroke-width="1"
                  />
                </svg>

                <!-- Mobile Waypoint Dot -->
                <span
                  aria-hidden="true"
                  class="absolute top-6 -left-[22px] flex h-3.5 w-3.5 items-center justify-center rounded-full border md:hidden"
                  :class="
                    idx === safeActiveIndex
                      ? 'border-(--accent-primary) bg-(--accent-primary) shadow-[0_0_10px_var(--accent-primary)]'
                      : 'border-(--glass-border) bg-(--surface-canvas)'
                  "
                />

                <!-- Top Luminous Laser Bar on Active Card -->
                <span
                  v-if="idx === safeActiveIndex"
                  aria-hidden="true"
                  class="absolute inset-x-5 top-0 h-[2px] rounded-full bg-gradient-to-r from-(--accent-primary) via-(--accent-secondary) to-(--accent-tertiary)"
                />

                <!-- Card Telemetry Header -->
                <div class="relative z-10 mb-3.5 flex items-center justify-between gap-2">
                  <span
                    class="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 font-mono text-[11px] font-semibold tracking-wider uppercase transition-colors"
                    :class="
                      idx === safeActiveIndex
                        ? 'border-(--glass-border-accent) bg-(--accent-primary)/14 text-(--accent-primary)'
                        : 'border-(--glass-border) bg-(--surface-subtle)/60 text-(--ink-muted)'
                    "
                  >
                    <span
                      class="h-1.5 w-1.5 rounded-full"
                      :class="idx === safeActiveIndex ? 'bg-(--accent-primary)' : 'bg-(--ink-muted)/50'"
                    />
                    {{ node.phase }}
                  </span>

                  <span
                    class="font-mono text-[11px] tracking-widest uppercase"
                    :class="idx === safeActiveIndex ? 'font-semibold text-(--accent-secondary)' : 'text-(--ink-muted)'"
                  >
                    STG//0{{ idx + 1 }}
                  </span>
                </div>

                <!-- Title & Summary -->
                <h3 class="relative z-10 font-display text-base font-bold text-(--ink-primary) sm:text-lg">
                  {{ node.title }}
                </h3>

                <p class="relative z-10 mt-2 flex-1 text-sm leading-relaxed text-(--ink-secondary)">
                  {{ node.summary }}
                </p>

                <!-- Focus Areas Parameter Tags -->
                <div
                  v-if="node.focusAreas.length > 0"
                  class="relative z-10 mt-4 flex flex-wrap gap-1.5 border-t border-(--glass-border)/70 pt-3"
                >
                  <span
                    v-for="area in node.focusAreas"
                    :key="area"
                    class="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[11px] transition-colors"
                    :class="
                      idx === safeActiveIndex
                        ? 'border-(--accent-primary)/30 bg-(--accent-primary)/8 text-(--ink-primary)'
                        : 'border-(--glass-border) bg-(--surface-subtle)/70 text-(--ink-secondary)'
                    "
                  >
                    <span
                      class="h-1 w-1 rounded-full"
                      :class="idx === safeActiveIndex ? 'bg-(--accent-secondary)' : 'bg-(--ink-muted)/60'"
                    />
                    {{ area }}
                  </span>
                </div>
              </button>
            </div>
          </div>
        </div>
      </UiGlassCard>
    </UiSectionFrame>
  </div>
</template>

<style scoped>
/* Cursor-following holographic glow inside the Horizon Console */
.horizon-console-spotlight {
  background: radial-gradient(
    460px circle at var(--spot-x, 50%) var(--spot-y, 50%),
    color-mix(in srgb, var(--accent-primary) 13%, transparent),
    transparent 70%
  );
}

/* Architectural Grid + Micro Matrix Dots */
.horizon-console-grid {
  background-image:
    linear-gradient(var(--glass-border) 1px, transparent 1px),
    linear-gradient(90deg, var(--glass-border) 1px, transparent 1px),
    radial-gradient(var(--accent-primary) 1px, transparent 1px);
  background-size: 32px 32px, 32px 32px, 32px 32px;
  background-position: 0 0, 0 0, 16px 16px;
  opacity: 0.2;
  mask-image: radial-gradient(90% 90% at 50% 45%, #000 35%, transparent 100%);
}

/* Continuous Light Spark Traveling Along the Bezier Trajectory */
.horizon-arc-pulse {
  stroke-dasharray: 42 840;
  stroke-dashoffset: 882;
  animation: horizon-spark-flow 4.2s cubic-bezier(0.4, 0, 0.2, 1) infinite;
}

/* Rotating Dashed Target Reticle Around Active Waypoint */
.horizon-reticle-spin {
  animation: horizon-reticle-rotate 9s linear infinite;
}

@keyframes horizon-spark-flow {
  0% {
    stroke-dashoffset: 882;
    opacity: 0;
  }
  15% {
    opacity: 0.95;
  }
  85% {
    opacity: 0.95;
  }
  100% {
    stroke-dashoffset: 0;
    opacity: 0;
  }
}

@keyframes horizon-reticle-rotate {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .horizon-arc-pulse,
  .horizon-reticle-spin {
    animation: none;
  }
}
</style>