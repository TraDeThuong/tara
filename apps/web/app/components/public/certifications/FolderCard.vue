<script setup lang="ts">
import type { CertificationDto } from '@tara/contracts';
import gsap from 'gsap';

const props = defineProps<{
  cert: CertificationDto;
  index: number;
  active: boolean;
}>();

const emit = defineEmits<{
  select: [];
}>();

const uid = useId();
const backGradId = `folder-back-${uid}`;
const tabGradId = `folder-tab-${uid}`;
const frontGradId = `folder-front-${uid}`;

const rootRef = ref<HTMLElement | null>(null);
const sheetRef = ref<HTMLElement | null>(null);
const flapRef = ref<HTMLElement | null>(null);

const isHovered = ref(false);

const indexTag = computed(() => String(props.index + 1).padStart(2, '0'));
const issueYear = computed(() => {
  const parsed = new Date(props.cert.issueDate);
  if (Number.isNaN(parsed.getTime())) return '';
  return String(parsed.getUTCFullYear());
});

function killFolderTweens() {
  const targets = [rootRef.value, sheetRef.value, flapRef.value].filter(Boolean);
  if (targets.length > 0) {
    gsap.killTweensOf(targets);
  }
}

function applyState(active: boolean, hovered: boolean, immediate = false) {
  const root = rootRef.value;
  const sheet = sheetRef.value;
  const flap = flapRef.value;
  if (!root || !sheet || !flap) return;

  const reduced = immediate || prefersReducedMotion();
  const state = active ? 'active' : hovered ? 'hover' : 'idle';
  const dur = reduced ? 0 : state === 'active' ? 0.42 : 0.28;
  const ease = state === 'active' ? 'power3.out' : 'power2.out';

  const presets = {
    active: {
      root: { scale: 1, x: -6, y: 0, opacity: 1 },
      sheet: { y: -12, rotation: -1.2, opacity: 1 },
      flap: { rotateX: -14, y: 2 },
    },
    hover: {
      root: { scale: 0.985, x: -2, y: -2, opacity: 1 },
      sheet: { y: -5, rotation: -0.4, opacity: 0.9 },
      flap: { rotateX: -6, y: 1 },
    },
    idle: {
      root: { scale: 0.97, x: 0, y: 0, opacity: 0.92 },
      sheet: { y: 4, rotation: 0, opacity: 0.55 },
      flap: { rotateX: 0, y: 0 },
    },
  }[state];

  gsap.to(root, { ...presets.root, duration: dur, ease, overwrite: 'auto' });
  gsap.to(sheet, {
    ...presets.sheet,
    duration: dur,
    ease: state === 'active' && !reduced ? 'back.out(1.4)' : ease,
    overwrite: 'auto',
  });
  gsap.to(flap, { ...presets.flap, duration: dur, ease, overwrite: 'auto' });
}

function onPointerEnter(event: PointerEvent) {
  if (event.pointerType === 'touch') return;
  isHovered.value = true;
  if (!props.active) {
    applyState(false, true);
  }
}

function onPointerLeave(event: PointerEvent) {
  if (event.pointerType === 'touch') return;
  isHovered.value = false;
  if (!props.active) {
    applyState(false, false);
  }
}

watch(
  () => props.active,
  (isActive) => {
    applyState(isActive, isHovered.value);
  },
);

onMounted(() => {
  applyState(props.active, false, true);
});

onBeforeUnmount(() => {
  killFolderTweens();
});
</script>

<template>
  <button
    ref="rootRef"
    type="button"
    role="tab"
    :aria-selected="active"
    data-folder-card
    class="folder-card group relative block w-full cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-(--accent-primary) focus-visible:ring-offset-2 focus-visible:ring-offset-(--surface-canvas)"
    :class="active ? 'is-active z-20' : 'z-10'"
    @click="emit('select')"
    @pointerenter="onPointerEnter"
    @pointerleave="onPointerLeave"
  >
    <div class="relative aspect-360/142 w-full">
      <!-- Layer 1: Back plate with raised top-right tab -->
      <svg
        class="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 360 132"
        fill="none"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient :id="backGradId" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" class="folder-stop-back-start" />
            <stop offset="100%" class="folder-stop-back-end" />
          </linearGradient>
          <linearGradient :id="tabGradId" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" class="folder-stop-tab-start" />
            <stop offset="100%" class="folder-stop-tab-end" />
          </linearGradient>
        </defs>

        <path
          d="M 1 25 Q 1 16 10 16 L 226 16 Q 234 16 238 8.5 Q 242 1 250 1 L 349 1 Q 359 1 359 11 L 359 123 Q 359 131 351 131 L 9 131 Q 1 131 1 123 Z"
          :fill="`url(#${backGradId})`"
          vector-effect="non-scaling-stroke"
          stroke-width="1"
          class="folder-back-rim"
        />
        <!-- Tab highlight: lights up with the accent gradient when active -->
        <path
          d="M 226 16 Q 234 16 238 8.5 Q 242 1 250 1 L 349 1 Q 359 1 359 11 L 359 16 Z"
          :fill="`url(#${tabGradId})`"
          class="folder-tab"
        />
        <circle cx="346" cy="8.5" r="2.4" class="folder-tab-dot" />
      </svg>

      <!-- Layer 2: Credential sheet peeking out of the folder -->
      <div
        ref="sheetRef"
        aria-hidden="true"
        class="folder-sheet pointer-events-none absolute inset-x-4 top-2.5 bottom-8 rounded-lg border px-3 py-1.5"
      >
        <div class="flex items-center gap-1.5">
          <span class="h-1 w-1 rounded-full bg-(--accent-primary)" />
          <span class="font-mono text-[8.5px] uppercase tracking-[0.2em] text-(--accent-primary)">
            Credential // {{ indexTag }}
          </span>
          <span class="ml-auto h-0.5 w-8 rounded-full bg-(--accent-primary)/30" />
        </div>
      </div>

      <!-- Layer 3: Front flap -->
      <div
        ref="flapRef"
        class="folder-flap absolute inset-x-[1.5%] top-[18%] bottom-0 origin-bottom"
      >
        <svg
          class="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 348 107"
          fill="none"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient :id="frontGradId" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" class="folder-stop-front-start" />
              <stop offset="100%" class="folder-stop-front-end" />
            </linearGradient>
          </defs>

          <path
            d="M 1 21 Q 1 12 10 12 L 132 12 Q 140 12 144 6.5 Q 148 1 156 1 L 338 1 Q 347 1 347 10 L 347 99 Q 347 106 340 106 L 8 106 Q 1 106 1 99 Z"
            :fill="`url(#${frontGradId})`"
            vector-effect="non-scaling-stroke"
            stroke-width="1"
            class="folder-front-rim"
          />
          <!-- Top sheen line along the flap edge -->
          <path
            d="M 10 12.5 L 132 12.5 Q 140 12.5 144 7 Q 148 1.5 156 1.5 L 338 1.5"
            vector-effect="non-scaling-stroke"
            stroke-width="1"
            class="folder-sheen"
          />
        </svg>

        <div class="relative z-10 flex h-full flex-col justify-between px-4 pt-5 pb-3 sm:px-5">
          <div class="min-w-0">
            <p class="truncate font-mono text-[9px] uppercase tracking-[0.14em] text-(--folder-subtitle)">
              {{ cert.issuer }}
            </p>
            <h3
              class="mt-1 line-clamp-2 font-display text-[12.5px] leading-snug font-semibold tracking-tight transition-colors duration-300"
              :class="active ? 'text-(--folder-title-active)' : 'text-(--folder-title)'"
            >
              {{ cert.name }}
            </h3>
          </div>

          <div class="flex items-center justify-between gap-2 font-mono text-[9px]">
            <span
              class="inline-flex items-center gap-1.5 tracking-[0.18em] uppercase transition-colors duration-300"
              :class="active ? 'text-(--accent-primary)' : 'text-(--folder-meta)'"
            >
              <span
                class="h-1.5 w-1.5 rounded-full transition-all duration-300"
                :class="
                  active
                    ? 'bg-(--accent-primary) shadow-[0_0_8px_var(--accent-glow)]'
                    : 'bg-(--folder-meta)/50'
                "
              />
              {{ active ? 'Open' : `File_${indexTag}` }}
            </span>
            <span v-if="issueYear" class="tracking-widest text-(--folder-meta)">
              {{ issueYear }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </button>
</template>

<style scoped>
/* Theme-aware palette: light = paper white on steel blue, dark = navy on deep ink. */
.folder-card {
  --folder-back-start: #d6e6f7;
  --folder-back-end: #bfd5ee;
  --folder-back-rim: rgba(100, 150, 205, 0.45);
  --folder-front-start: #ffffff;
  --folder-front-end: #edf4fc;
  --folder-front-rim: rgba(148, 190, 232, 0.75);
  --folder-sheen: rgba(255, 255, 255, 0.95);
  --folder-tab-idle: #a9c4e4;
  --folder-sheet-bg: linear-gradient(180deg, #ffffff, #f2f7fd);
  --folder-sheet-border: rgba(148, 197, 238, 0.6);
  --folder-title: #1d2f4a;
  --folder-title-active: #0f1b2d;
  --folder-subtitle: #647a99;
  --folder-meta: #7a8fae;
  --folder-shadow: rgba(15, 27, 45, 0.1);

  perspective: 900px;
  transform-style: preserve-3d;
  filter: drop-shadow(0 6px 12px var(--folder-shadow));
  transition: filter 0.35s ease;
}

html.dark .folder-card {
  --folder-back-start: #15233d;
  --folder-back-end: #0c1528;
  --folder-back-rim: rgba(56, 189, 248, 0.22);
  --folder-front-start: #13203a;
  --folder-front-end: #0a1222;
  --folder-front-rim: rgba(125, 211, 252, 0.22);
  --folder-sheen: rgba(186, 230, 253, 0.18);
  --folder-tab-idle: #1f3456;
  --folder-sheet-bg: linear-gradient(180deg, #1a2a4a, #111d36);
  --folder-sheet-border: rgba(125, 211, 252, 0.3);
  --folder-title: #c9dbef;
  --folder-title-active: #f8fbff;
  --folder-subtitle: #8ca3c4;
  --folder-meta: #7088aa;
  --folder-shadow: rgba(0, 0, 0, 0.45);
}

.folder-card.is-active {
  filter: drop-shadow(0 10px 20px var(--folder-shadow)) drop-shadow(0 0 14px var(--accent-glow));
}

.folder-stop-back-start {
  stop-color: var(--folder-back-start);
}
.folder-stop-back-end {
  stop-color: var(--folder-back-end);
}
.folder-stop-front-start {
  stop-color: var(--folder-front-start);
}
.folder-stop-front-end {
  stop-color: var(--folder-front-end);
}
.folder-stop-tab-start,
.folder-stop-tab-end {
  stop-color: var(--folder-tab-idle);
  transition: stop-color 0.35s ease;
}
.folder-card.is-active .folder-stop-tab-start {
  stop-color: var(--accent-primary);
}
.folder-card.is-active .folder-stop-tab-end {
  stop-color: var(--accent-secondary);
}

.folder-back-rim {
  stroke: var(--folder-back-rim);
  transition: stroke 0.3s ease;
}
.folder-front-rim {
  stroke: var(--folder-front-rim);
  transition: stroke 0.3s ease;
}
.folder-card:hover .folder-front-rim,
.folder-card.is-active .folder-front-rim,
.folder-card.is-active .folder-back-rim {
  stroke: var(--glass-border-accent);
}

.folder-sheen {
  stroke: var(--folder-sheen);
}

.folder-tab-dot {
  fill: var(--folder-meta);
  opacity: 0.6;
  transition: fill 0.3s ease, opacity 0.3s ease;
}
.folder-card.is-active .folder-tab-dot {
  fill: #ffffff;
  opacity: 0.95;
}

.folder-sheet {
  border-color: var(--folder-sheet-border);
  background: var(--folder-sheet-bg);
  box-shadow: 0 -2px 10px var(--folder-shadow);
}

.folder-flap {
  transform-style: preserve-3d;
  backface-visibility: hidden;
}
</style>
