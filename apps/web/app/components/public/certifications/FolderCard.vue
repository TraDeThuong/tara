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
const backRimId = `folder-back-rim-${uid}`;
const frontGradId = `folder-front-${uid}`;
const frontRimId = `folder-front-rim-${uid}`;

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

  const dur = immediate || prefersReducedMotion() ? 0 : 0.44;
  const ease = active ? 'power3.out' : 'power2.out';

  if (active) {
    gsap.to(root, {
      scale: 1.04,
      x: -8,
      y: 0,
      opacity: 1,
      duration: dur,
      ease,
      overwrite: 'auto',
    });
    gsap.to(sheet, {
      y: -22,
      rotation: -1.6,
      opacity: 1,
      duration: dur ? 0.5 : 0,
      ease: 'back.out(1.4)',
      overwrite: 'auto',
    });
    gsap.to(flap, {
      rotateX: -19,
      y: 4,
      duration: dur,
      ease,
      overwrite: 'auto',
    });
    return;
  }

  if (hovered) {
    gsap.to(root, {
      scale: 0.99,
      x: -3,
      y: -4,
      opacity: 1,
      duration: dur ? 0.28 : 0,
      ease: 'power2.out',
      overwrite: 'auto',
    });
    gsap.to(sheet, {
      y: -9,
      rotation: -0.6,
      opacity: 0.88,
      duration: dur ? 0.28 : 0,
      ease: 'power2.out',
      overwrite: 'auto',
    });
    gsap.to(flap, {
      rotateX: -9,
      y: 2,
      duration: dur ? 0.28 : 0,
      ease: 'power2.out',
      overwrite: 'auto',
    });
    return;
  }

  gsap.to(root, {
    scale: 0.96,
    x: 0,
    y: 0,
    opacity: 0.84,
    duration: dur ? 0.34 : 0,
    ease: 'power2.out',
    overwrite: 'auto',
  });
  gsap.to(sheet, {
    y: 5,
    rotation: 0,
    opacity: 0.4,
    duration: dur ? 0.34 : 0,
    ease: 'power2.out',
    overwrite: 'auto',
  });
  gsap.to(flap, {
    rotateX: 0,
    y: 0,
    duration: dur ? 0.34 : 0,
    ease: 'power2.out',
    overwrite: 'auto',
  });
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
    <div class="relative aspect-360/152 w-full">
      <!-- Layer 1: Sculpted Back Plate with Raised Top-Right Tab -->
      <svg
        class="folder-back-svg pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 360 152"
        fill="none"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient :id="backGradId" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" class="folder-stop-back-start" />
            <stop offset="45%" class="folder-stop-back-mid" />
            <stop offset="100%" class="folder-stop-back-end" />
          </linearGradient>
          <linearGradient :id="backRimId" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="currentColor" stop-opacity="0.72" />
            <stop offset="55%" stop-color="currentColor" stop-opacity="0.24" />
            <stop offset="100%" stop-color="currentColor" stop-opacity="0.58" />
          </linearGradient>
        </defs>

        <!-- Back silhouette: stepped top-right tab -->
        <path
          d="M 1 28 Q 1 17 12 17 L 222 17 Q 231 17 236 9 Q 241 1 250 1 L 348 1 Q 359 1 359 12 L 359 141 Q 359 151 349 151 L 11 151 Q 1 151 1 141 Z"
          :fill="`url(#${backGradId})`"
        />
        <!-- Outer contour rim -->
        <path
          d="M 1 28 Q 1 17 12 17 L 222 17 Q 231 17 236 9 Q 241 1 250 1 L 348 1 Q 359 1 359 12 L 359 141 Q 359 151 349 151 L 11 151 Q 1 151 1 141 Z"
          :stroke="`url(#${backRimId})`"
          stroke-width="1.25"
          class="folder-rim-stroke"
        />

        <!-- Top-left directional mark (from reference aesthetic) -->
        <path
          d="M 15 26 L 21 32 M 21 26.5 L 21 32 L 15.5 32"
          stroke="currentColor"
          stroke-width="1.35"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="folder-glyph"
        />

        <!-- Top-right tab emblem -->
        <path
          d="M 336 16 L 342 7 L 348 16 L 343.2 16 L 342 13.4 L 340.8 16 Z"
          fill="currentColor"
          class="folder-glyph"
        />
      </svg>

      <!-- Layer 2: Peeking Credential Document Sheet inside the folder -->
      <div
        ref="sheetRef"
        aria-hidden="true"
        class="folder-sheet pointer-events-none absolute inset-x-3.5 top-3.5 bottom-6 rounded-xl border px-4 py-2.5 backdrop-blur-sm"
      >
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5">
            <span class="h-1.5 w-1.5 rounded-full bg-(--accent-primary)" />
            <span class="font-mono text-[9px] uppercase tracking-[0.2em] text-(--accent-primary)">
              Credential // {{ indexTag }}
            </span>
          </div>
          <span class="h-1 w-10 rounded-full bg-(--accent-primary)/35" />
        </div>
        <div class="mt-2 space-y-1.5 opacity-60">
          <div class="h-1 w-3/4 rounded-full bg-(--ink-muted)/40" />
          <div class="h-1 w-1/2 rounded-full bg-(--ink-muted)/30" />
        </div>
      </div>

      <!-- Layer 3: Sculpted Front Flap with Stepped Center-Right Tab -->
      <div
        ref="flapRef"
        class="folder-flap absolute inset-x-[1.5%] top-[18%] bottom-0 origin-bottom"
      >
        <svg
          class="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 348 124"
          fill="none"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient :id="frontGradId" x1="15%" y1="0%" x2="85%" y2="100%">
              <stop offset="0%" class="folder-stop-front-start" />
              <stop offset="55%" class="folder-stop-front-mid" />
              <stop offset="100%" class="folder-stop-front-end" />
            </linearGradient>
            <linearGradient :id="frontRimId" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="currentColor" stop-opacity="0.35" />
              <stop offset="50%" stop-color="currentColor" stop-opacity="0.72" />
              <stop offset="100%" stop-color="currentColor" stop-opacity="0.28" />
            </linearGradient>
          </defs>

          <!-- Front flap silhouette: stepped center-right tab -->
          <path
            d="M 1 24 Q 1 14 11 14 L 138 14 Q 147 14 152 7 Q 157 1 166 1 L 336 1 Q 347 1 347 12 L 347 114 Q 347 123 338 123 L 10 123 Q 1 123 1 114 Z"
            :fill="`url(#${frontGradId})`"
          />
          <path
            d="M 1 24 Q 1 14 11 14 L 138 14 Q 147 14 152 7 Q 157 1 166 1 L 336 1 Q 347 1 347 12 L 347 114 Q 347 123 338 123 L 10 123 Q 1 123 1 114 Z"
            :stroke="`url(#${frontRimId})`"
            stroke-width="1.2"
            class="folder-front-rim"
          />
        </svg>

        <!-- Flap Label Content -->
        <div class="relative z-10 flex h-full flex-col justify-between px-5 pt-6 pb-3.5 sm:px-6">
          <div class="min-w-0 space-y-1">
            <p class="truncate font-mono text-[10px] uppercase tracking-[0.16em] text-(--folder-subtitle)">
              {{ cert.issuer }}
            </p>
            <h3
              class="line-clamp-2 font-display text-base leading-snug font-bold tracking-tight transition-colors duration-300 sm:text-[1.05rem]"
              :class="active ? 'text-(--folder-title-active)' : 'text-(--folder-title)'"
            >
              {{ cert.name }}
            </h3>
          </div>

          <div class="flex items-center justify-between gap-2 pt-1 font-mono text-[10px]">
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
              {{ active ? 'OPEN' : `FILE_${indexTag}` }}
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
.folder-card {
  --folder-title: #d7e3f4;
  --folder-title-active: #ffffff;
  --folder-subtitle: #92a6c4;
  --folder-meta: #7f94b2;
  perspective: 900px;
  transform-style: preserve-3d;
  filter: drop-shadow(0 12px 24px rgba(2, 6, 23, 0.32));
  transition: filter 0.35s ease;
}

.folder-card.is-active {
  filter: drop-shadow(0 18px 34px rgba(2, 6, 23, 0.45)) drop-shadow(0 0 18px var(--accent-glow));
}

.folder-stop-back-start {
  stop-color: #3a4354;
}
.folder-stop-back-mid {
  stop-color: #1e2532;
}
.folder-stop-back-end {
  stop-color: #131822;
}

.folder-stop-front-start {
  stop-color: #262e3d;
}
.folder-stop-front-mid {
  stop-color: #171c26;
}
.folder-stop-front-end {
  stop-color: #0e1219;
}

.folder-rim-stroke {
  color: rgba(203, 224, 248, 0.55);
}

.folder-front-rim {
  color: rgba(186, 214, 246, 0.42);
}

.folder-card:hover .folder-front-rim,
.folder-card.is-active .folder-front-rim {
  color: var(--accent-primary);
}

.folder-card.is-active .folder-rim-stroke {
  color: var(--accent-primary);
}

.folder-glyph {
  color: rgba(215, 227, 244, 0.55);
}

.folder-card.is-active .folder-glyph {
  color: var(--accent-primary);
}

.folder-sheet {
  border-color: var(--glass-border);
  background: linear-gradient(155deg, rgba(241, 247, 255, 0.94), rgba(214, 232, 252, 0.86));
  box-shadow: 0 -4px 16px rgba(15, 27, 45, 0.14);
}

:global(.dark) .folder-sheet {
  border-color: rgba(125, 211, 252, 0.38);
  background: linear-gradient(155deg, rgba(24, 38, 66, 0.96), rgba(14, 23, 43, 0.96));
  box-shadow: 0 -6px 20px rgba(2, 6, 23, 0.55);
}

.folder-flap {
  transform-style: preserve-3d;
  backface-visibility: hidden;
}
</style>
