<script setup lang="ts">
import type { SkillCategoryGroup } from '~/components/public/skills/types';

const props = defineProps<{
  categories: SkillCategoryGroup[];
  activeIndex: number;
}>();

const emit = defineEmits<{
  select: [index: number];
}>();

// --- Keycap row scrolling -----------------------------------------------------
// The native scrollbar is hidden; a custom rail mirrors the row's scroll position,
// and the row follows the HUD so the active key is always in view.
const rowRef = ref<HTMLElement | null>(null);
const railRef = ref<HTMLElement | null>(null);

const scrollState = reactive({
  overflow: false,
  /** Visible share of the row (0–1) → thumb width. */
  visible: 1,
  /** Scroll progress (0–1) → thumb position. */
  progress: 0,
  atStart: true,
  atEnd: true,
});

function measure() {
  const row = rowRef.value;
  if (!row) return;
  const max = row.scrollWidth - row.clientWidth;
  scrollState.overflow = max > 1;
  scrollState.visible = row.scrollWidth > 0 ? Math.min(1, row.clientWidth / row.scrollWidth) : 1;
  scrollState.progress = max > 0 ? Math.min(1, Math.max(0, row.scrollLeft / max)) : 0;
  scrollState.atStart = row.scrollLeft <= 1;
  scrollState.atEnd = row.scrollLeft >= max - 1;
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Scroll only the row horizontally (never the page) so the key sits in the middle. */
function centerKey(index: number, smooth = true) {
  const row = rowRef.value;
  const key = row?.querySelector<HTMLElement>(`[data-key-index="${index}"]`);
  if (!row || !key) return;
  const left = key.offsetLeft - (row.clientWidth - key.offsetWidth) / 2;
  row.scrollTo({ left, behavior: smooth && !prefersReducedMotion() ? 'smooth' : 'auto' });
}

watch(
  () => props.activeIndex,
  (index) => centerKey(index),
);

watch(
  () => props.categories.length,
  async () => {
    await nextTick();
    measure();
    centerKey(props.activeIndex, false);
  },
);

let resizeObserver: ResizeObserver | null = null;

onMounted(() => {
  measure();
  centerKey(props.activeIndex, false);
  if (rowRef.value) {
    resizeObserver = new ResizeObserver(() => measure());
    resizeObserver.observe(rowRef.value);
  }
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
});

/** Fade the row edges only on the sides that still hide keys. */
const rowMask = computed(() => {
  if (!scrollState.overflow) return undefined;
  const start = scrollState.atStart ? '#000 0' : 'transparent 0, #000 36px';
  const end = scrollState.atEnd ? '#000 100%' : '#000 calc(100% - 36px), transparent 100%';
  const mask = `linear-gradient(to right, ${start}, ${end})`;
  return { maskImage: mask, WebkitMaskImage: mask };
});

const thumbStyle = computed(() => {
  const width = Math.max(scrollState.visible * 100, 12);
  return {
    width: `${width}%`,
    left: `${scrollState.progress * (100 - width)}%`,
  };
});

// Thumb drag: move the row by the same share of its scroll width.
let drag: { pointerId: number; startX: number; startScroll: number } | null = null;
const dragging = ref(false);

function onThumbPointerDown(event: PointerEvent) {
  const row = rowRef.value;
  if (!row) return;
  event.preventDefault();
  event.stopPropagation();
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  drag = { pointerId: event.pointerId, startX: event.clientX, startScroll: row.scrollLeft };
  dragging.value = true;
}

function onThumbPointerMove(event: PointerEvent) {
  const row = rowRef.value;
  const rail = railRef.value;
  if (!drag || drag.pointerId !== event.pointerId || !row || !rail) return;
  const ratio = row.scrollWidth / rail.clientWidth;
  row.scrollLeft = drag.startScroll + (event.clientX - drag.startX) * ratio;
}

function onThumbPointerUp(event: PointerEvent) {
  if (drag?.pointerId !== event.pointerId) return;
  drag = null;
  dragging.value = false;
}

/** Click on the rail: centre the thumb on the click point. */
function onRailPointerDown(event: PointerEvent) {
  const row = rowRef.value;
  const rail = railRef.value;
  if (!row || !rail) return;
  const rect = rail.getBoundingClientRect();
  const thumbWidth = rect.width * Math.max(scrollState.visible, 0.12);
  const progress = (event.clientX - rect.left - thumbWidth / 2) / Math.max(rect.width - thumbWidth, 1);
  const max = row.scrollWidth - row.clientWidth;
  row.scrollTo({
    left: Math.min(1, Math.max(0, progress)) * max,
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
  });
}
</script>

<template>
  <!-- 3D CNC Mechanical Macro-Deck Chassis -->
  <div
    class="macro-deck pointer-events-auto relative flex w-full max-w-[690px] flex-col justify-between rounded-2xl border border-(--glass-border-accent)/75 border-b-[7px] border-b-(--deck-edge) bg-(--glass-bg-strong) bg-[radial-gradient(120%_100%_at_50%_0%,var(--accent-glow),transparent_70%)] px-4 pt-2.5 pb-3.5 shadow-(--deck-shadow) [backface-visibility:hidden] [contain:layout_paint]"
    role="tablist"
    aria-label="Filter skills by category"
  >
    <!-- Top Specular CNC Chamfer -->
    <div
      class="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-(--accent-primary) to-transparent opacity-90"
    />

    <!-- 4 Corner Hex Screws -->
    <span
      aria-hidden="true"
      class="pointer-events-none absolute top-2 left-2 h-1.5 w-1.5 rounded-full border border-(--deck-screw-border) bg-(--deck-screw-bg) shadow-[inset_0_1px_1px_rgba(255,255,255,0.25)]"
    />
    <span
      aria-hidden="true"
      class="pointer-events-none absolute top-2 right-2 h-1.5 w-1.5 rounded-full border border-(--deck-screw-border) bg-(--deck-screw-bg) shadow-[inset_0_1px_1px_rgba(255,255,255,0.25)]"
    />
    <span
      aria-hidden="true"
      class="pointer-events-none absolute bottom-2 left-2 h-1.5 w-1.5 rounded-full border border-(--deck-screw-border) bg-(--deck-screw-bg) shadow-[inset_0_1px_1px_rgba(255,255,255,0.25)]"
    />
    <span
      aria-hidden="true"
      class="pointer-events-none absolute right-2 bottom-2 h-1.5 w-1.5 rounded-full border border-(--deck-screw-border) bg-(--deck-screw-bg) shadow-[inset_0_1px_1px_rgba(255,255,255,0.25)]"
    />

    <!-- Top Bezel Status & Layer LEDs -->
    <div class="flex items-center justify-between gap-3 px-2">
      <div class="flex min-w-0 items-center gap-2">
        <span
          class="inline-block h-2 w-2 shrink-0 rounded-xs bg-(--accent-primary) shadow-[0_0_8px_var(--accent-primary)]"
        />
        <span class="truncate font-mono text-[10px] font-semibold tracking-[0.2em] text-(--accent-primary) uppercase">
          MACRO-DECK // SKILL SELECTOR
        </span>
      </div>

      <!-- Layer Indicator LEDs + Module Count -->
      <div class="flex shrink-0 items-center gap-3">
        <div class="hidden items-center gap-1 sm:flex" aria-hidden="true">
          <span
            v-for="(group, idx) in categories"
            :key="`led-${group.category}`"
            class="h-1 w-2.5 rounded-full transition-all duration-200"
            :class="
              activeIndex === idx
                ? 'bg-(--accent-primary) shadow-[0_0_8px_var(--accent-primary)]'
                : 'bg-(--deck-led-off)'
            "
          />
        </div>
        <span class="font-mono text-[10px] tracking-wider text-(--ink-muted)">
          {{ categories.length }} {{ categories.length === 1 ? 'MODULE' : 'MODULES' }}
        </span>
      </div>
    </div>

    <!-- Recessed PCB Switch Plate -->
    <div
      class="relative mt-2 rounded-xl border border-(--deck-plate-border) bg-(--deck-plate-bg) px-2.5 pt-2 pb-2 shadow-(--deck-plate-shadow)"
    >
      <!-- Subtle Switch Plate Grid Texture -->
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 rounded-xl bg-[radial-gradient(var(--deck-plate-dot)_1px,transparent_1px)] [background-size:8px_8px] opacity-60"
      />

      <!-- Scrollable 3D Keycaps Row (native scrollbar hidden; custom rail below) -->
      <div
        ref="rowRef"
        class="keycap-row relative flex items-center gap-2.5 overflow-x-auto px-0.5 pt-0.5 pb-2.5"
        :style="rowMask"
        @scroll.passive="measure"
      >
        <button
          v-for="(group, index) in categories"
          :key="group.category"
          type="button"
          role="tab"
          :aria-selected="activeIndex === index"
          :data-key-index="index"
          class="group relative inline-flex min-w-[84px] shrink-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl px-4 pt-1.5 pb-2 font-mono transition-all duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] select-none first:ml-auto last:mr-auto"
          :class="
            activeIndex === index
              ? 'translate-y-[3px] border border-(--accent-primary)/85 border-x-[2px] border-b-[3px] border-b-(--accent-primary)/45 bg-gradient-to-b from-(--accent-primary)/28 via-(--accent-primary)/14 to-(--deck-key-active-bottom) text-(--accent-primary) shadow-(--deck-key-active-shadow) active:translate-y-[4.5px] active:border-b-[1.5px]'
              : 'translate-y-0 border border-(--deck-key-border) border-x-[2px] border-b-[6px] border-b-(--deck-key-edge) bg-gradient-to-b from-(--deck-key-top) via-(--deck-key-mid) to-(--deck-key-bottom) text-(--ink-secondary) shadow-(--deck-key-shadow) hover:-translate-y-[1px] hover:border-(--glass-border-accent)/75 hover:border-b-(--deck-key-edge) hover:text-(--ink-primary) hover:shadow-(--deck-key-shadow-hover) active:translate-y-[4px] active:border-b-[2px] active:shadow-(--deck-key-shadow-active)'
          "
          @click="emit('select', index)"
        >
          <!-- Concave Keycap Top Dish Highlight -->
          <span
            aria-hidden="true"
            class="pointer-events-none absolute inset-[2px] rounded-[9px] bg-[radial-gradient(100%_90%_at_50%_15%,rgba(255,255,255,0.12),transparent_70%)] opacity-80"
          />

          <!-- Centered Backlit Keycap LED Bar -->
          <span
            aria-hidden="true"
            class="relative h-1 w-5 rounded-full transition-all duration-200"
            :class="
              activeIndex === index
                ? 'bg-(--accent-primary) shadow-[0_0_8px_var(--accent-primary)]'
                : 'bg-(--deck-led-off) group-hover:bg-(--accent-primary)/50'
            "
          />

          <!-- Single Clean Keycap Legend -->
          <span
            class="relative text-xs font-semibold tracking-tight whitespace-nowrap transition-all"
            :class="activeIndex === index ? 'drop-shadow-[0_0_8px_var(--accent-glow)]' : ''"
          >
            {{ group.category }}
          </span>

          <!-- South-Facing RGB Underglow Bleed -->
          <span
            aria-hidden="true"
            class="pointer-events-none absolute inset-x-1.5 -bottom-[5px] h-[3px] rounded-full blur-[2px] transition-opacity duration-200"
            :class="
              activeIndex === index
                ? 'bg-(--accent-primary) opacity-100'
                : 'bg-(--accent-primary) opacity-0 group-hover:opacity-45'
            "
          />
        </button>
      </div>

      <!-- Custom Scroll Rail: recessed groove + glowing draggable slider -->
      <div
        v-show="scrollState.overflow"
        class="relative mt-1 flex items-center gap-2.5 px-1"
      >
        <span
          aria-hidden="true"
          class="font-mono text-[9px] tracking-[0.18em] text-(--ink-muted) tabular-nums"
        >
          {{ String(activeIndex + 1).padStart(2, '0') }}
        </span>

        <div
          ref="railRef"
          class="deck-rail group/rail relative h-2 flex-1 cursor-pointer rounded-full"
          aria-hidden="true"
          @pointerdown="onRailPointerDown"
        >
          <div
            class="deck-thumb absolute inset-y-0 cursor-grab touch-none rounded-full transition-[left] duration-150 ease-out active:cursor-grabbing"
            :class="{ 'is-dragging transition-none': dragging }"
            :style="thumbStyle"
            @pointerdown="onThumbPointerDown"
            @pointermove="onThumbPointerMove"
            @pointerup="onThumbPointerUp"
            @pointercancel="onThumbPointerUp"
          >
            <span class="deck-thumb-grip" />
          </div>
        </div>

        <span
          aria-hidden="true"
          class="font-mono text-[9px] tracking-[0.18em] text-(--ink-muted) tabular-nums"
        >
          {{ String(categories.length).padStart(2, '0') }}
        </span>
      </div>
    </div>
  </div>
</template>
<style scoped>
/* Macro-deck palette: Crystal Light (default) */
.macro-deck {
  --deck-edge: #b9cfe6;
  --deck-shadow: 0 22px 44px -18px rgba(15, 27, 45, 0.28), 0 0 36px -12px var(--accent-glow),
    inset 0 1px 0 rgba(255, 255, 255, 0.95), inset 0 -2px 4px rgba(15, 27, 45, 0.08);
  --deck-screw-bg: #c9dbee;
  --deck-screw-border: rgba(100, 122, 153, 0.35);
  --deck-led-off: rgba(15, 27, 45, 0.14);
  --deck-plate-bg: rgba(214, 230, 246, 0.7);
  --deck-plate-border: rgba(148, 197, 238, 0.55);
  --deck-plate-shadow: inset 0 3px 10px rgba(15, 27, 45, 0.14), inset 0 0 0 1px rgba(255, 255, 255, 0.55);
  --deck-plate-dot: rgba(15, 27, 45, 0.07);
  --deck-rail-bg: rgba(15, 27, 45, 0.08);
  --deck-rail-shadow: inset 0 1px 2px rgba(15, 27, 45, 0.22), 0 1px 0 rgba(255, 255, 255, 0.8);

  --deck-key-border: rgba(148, 197, 238, 0.75);
  --deck-key-edge: #b6cce3;
  --deck-key-top: #ffffff;
  --deck-key-mid: #f5f9fd;
  --deck-key-bottom: #e3eef9;
  --deck-key-shadow: 0 5px 10px -3px rgba(15, 27, 45, 0.22), inset 0 1px 0 rgba(255, 255, 255, 1);
  --deck-key-shadow-hover: 0 8px 16px -4px rgba(15, 27, 45, 0.26), 0 0 16px -4px var(--accent-glow),
    inset 0 1px 0 rgba(255, 255, 255, 1);
  --deck-key-shadow-active: 0 1px 3px rgba(15, 27, 45, 0.25);
  --deck-key-active-bottom: rgba(255, 255, 255, 0.85);
  --deck-key-active-shadow: 0 2px 6px rgba(15, 27, 45, 0.2), 0 0 22px -2px var(--accent-glow),
    inset 0 1px 1px rgba(255, 255, 255, 0.9);
}

/* Hide the native scrollbar: the custom rail replaces it. */
.keycap-row {
  scrollbar-width: none;
}
.keycap-row::-webkit-scrollbar {
  display: none;
}

/* Recessed groove milled into the switch plate */
.deck-rail {
  background: var(--deck-rail-bg);
  box-shadow: var(--deck-rail-shadow);
}

/* Glowing slider with a three-line grip */
.deck-thumb {
  background: linear-gradient(
    180deg,
    color-mix(in srgb, var(--accent-primary) 70%, white) 0%,
    var(--accent-primary) 55%,
    color-mix(in srgb, var(--accent-primary) 75%, black) 100%
  );
  box-shadow:
    0 0 10px -1px var(--accent-glow),
    0 1px 2px rgba(0, 0, 0, 0.25),
    inset 0 1px 0 rgba(255, 255, 255, 0.55);
}
.deck-rail:hover .deck-thumb,
.deck-thumb.is-dragging {
  box-shadow:
    0 0 16px 1px var(--accent-glow),
    0 1px 2px rgba(0, 0, 0, 0.25),
    inset 0 1px 0 rgba(255, 255, 255, 0.65);
}
.deck-thumb-grip {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 10px;
  height: 4px;
  transform: translate(-50%, -50%);
  background: repeating-linear-gradient(
    90deg,
    rgba(255, 255, 255, 0.85) 0 1px,
    transparent 1px 4.5px
  );
  opacity: 0.9;
}
</style>

<style>
/* Cosmic Ice (dark) keeps the original hardware look */
html.dark .macro-deck {
  --deck-edge: rgba(0, 0, 0, 0.9);
  --deck-shadow: 0 24px 48px -12px rgba(0, 0, 0, 0.9), 0 0 36px -10px var(--accent-glow),
    inset 0 1px 0 rgba(255, 255, 255, 0.22), inset 0 -2px 4px rgba(0, 0, 0, 0.6);
  --deck-screw-bg: rgba(0, 0, 0, 0.7);
  --deck-screw-border: rgba(255, 255, 255, 0.15);
  --deck-led-off: rgba(255, 255, 255, 0.12);
  --deck-plate-bg: rgba(0, 0, 0, 0.55);
  --deck-plate-border: rgba(0, 0, 0, 0.8);
  --deck-plate-shadow: inset 0 5px 14px rgba(0, 0, 0, 0.9), inset 0 0 0 1px rgba(255, 255, 255, 0.05);
  --deck-plate-dot: rgba(255, 255, 255, 0.06);
  --deck-rail-bg: rgba(0, 0, 0, 0.55);
  --deck-rail-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.95), 0 1px 0 rgba(255, 255, 255, 0.06);

  --deck-key-border: rgba(255, 255, 255, 0.15);
  --deck-key-edge: rgba(0, 0, 0, 0.95);
  --deck-key-top: rgba(255, 255, 255, 0.11);
  --deck-key-mid: rgba(255, 255, 255, 0.04);
  --deck-key-bottom: rgba(0, 0, 0, 0.6);
  --deck-key-shadow: 0 6px 10px -2px rgba(0, 0, 0, 0.9), inset 0 1px 0 rgba(255, 255, 255, 0.24);
  --deck-key-shadow-hover: 0 8px 16px -2px rgba(0, 0, 0, 0.95), 0 0 16px -4px var(--accent-glow),
    inset 0 1px 0 rgba(255, 255, 255, 0.34);
  --deck-key-shadow-active: 0 1px 3px rgba(0, 0, 0, 0.95);
  --deck-key-active-bottom: rgba(0, 0, 0, 0.75);
  --deck-key-active-shadow: 0 2px 8px rgba(0, 0, 0, 0.95), 0 0 24px -2px var(--accent-glow),
    inset 0 1px 1px rgba(255, 255, 255, 0.4);
}

</style>
