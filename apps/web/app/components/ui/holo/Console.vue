<script setup lang="ts">
/**
 * Reusable floating holographic console shell (extracted visual language of the admin
 * login stage): glass frame, HUD hairline + corner brackets, cursor glare, pointer tilt,
 * float animation, state-driven border glow and an optional metallic pedestal.
 *
 * Content is provided through the `left` and `right` slots. On small screens the
 * console degrades to a simple stacked card (no tilt, no float, no pedestal).
 */
export type HoloConsoleState = 'idle' | 'submitting' | 'success';

const props = withDefaults(
  defineProps<{
    state?: HoloConsoleState;
    /** Show the metallic pedestal + projector light underneath (desktop only). */
    pedestal?: boolean;
    /** Tailwind grid template for the two halves on desktop. */
    columnsClass?: string;
    ariaLabel?: string;
  }>(),
  {
    state: 'idle',
    pedestal: true,
    columnsClass: 'lg:grid-cols-[1.15fr_1fr]',
    ariaLabel: undefined,
  },
);

const DESKTOP_QUERY = '(min-width: 1024px) and (pointer: fine)';

const stageRef = ref<HTMLElement | null>(null);
const pointer = reactive({ x: 0, y: 0, pctX: 50, pctY: 50 });
const reducedMotion = ref(false);
const isDesktop = ref(false);
const isFocused = ref(false);

let mediaQuery: MediaQueryList | null = null;

function syncDesktop() {
  isDesktop.value = mediaQuery?.matches ?? false;
}

onMounted(() => {
  reducedMotion.value = prefersReducedMotion();
  mediaQuery = window.matchMedia(DESKTOP_QUERY);
  syncDesktop();
  mediaQuery.addEventListener('change', syncDesktop);
});

onUnmounted(() => {
  mediaQuery?.removeEventListener('change', syncDesktop);
});

const motionEnabled = computed(() => isDesktop.value && !reducedMotion.value);

function handlePointerMove(event: PointerEvent) {
  if (!motionEnabled.value) return;
  const el = stageRef.value;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  const relX = (event.clientX - rect.left) / rect.width;
  const relY = (event.clientY - rect.top) / rect.height;

  pointer.pctX = Math.max(0, Math.min(100, relX * 100));
  pointer.pctY = Math.max(0, Math.min(100, relY * 100));
  pointer.x = Math.max(-1, Math.min(1, relX * 2 - 1));
  pointer.y = Math.max(-1, Math.min(1, relY * 2 - 1));
}

function handlePointerLeave() {
  pointer.x = 0;
  pointer.y = 0;
  pointer.pctX = 50;
  pointer.pctY = 50;
}

function handleFocusIn() {
  isFocused.value = true;
}

function handleFocusOut(event: FocusEvent) {
  const next = event.relatedTarget as Node | null;
  if (!next || !stageRef.value?.contains(next)) {
    isFocused.value = false;
  }
}

const tiltStyle = computed(() => {
  if (!motionEnabled.value) return undefined;
  // Damp the tilt while typing so the form stays readable.
  const damp = isFocused.value ? 0.22 : 1;
  const rotateY = pointer.x * 3.5 * damp;
  const rotateX = -pointer.y * 2 * damp + 1.2;
  return {
    transform: `perspective(1600px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`,
    '--glare-x': `${pointer.pctX.toFixed(1)}%`,
    '--glare-y': `${pointer.pctY.toFixed(1)}%`,
  } as Record<string, string>;
});
</script>

<template>
  <div
    ref="stageRef"
    class="relative flex w-full flex-col items-center"
    :aria-label="props.ariaLabel"
    @pointermove="handlePointerMove"
    @pointerleave="handlePointerLeave"
    @focusin="handleFocusIn"
    @focusout="handleFocusOut"
  >
    <div
      class="relative z-20 w-full"
      :class="motionEnabled ? 'holo-console-float' : ''"
    >
      <div
        :style="tiltStyle"
        class="holo-console-frame relative w-full overflow-hidden rounded-[30px] transition-[border-color,box-shadow,transform] duration-300 ease-out"
        :data-state="state"
      >
        <!-- Dark-mode bottom-up projector illumination -->
        <div aria-hidden="true" class="holo-console-uplight pointer-events-none absolute inset-0 z-0" />

        <!-- Cursor-reactive specular glare -->
        <div aria-hidden="true" class="holo-console-glare pointer-events-none absolute inset-0 z-20" />

        <!-- Inner HUD hairline + precision corner brackets -->
        <div
          aria-hidden="true"
          class="holo-console-hairline pointer-events-none absolute inset-3 z-20 rounded-[20px]"
        >
          <span class="holo-console-corner holo-console-corner--tl" />
          <span class="holo-console-corner holo-console-corner--tr" />
          <span class="holo-console-corner holo-console-corner--bl" />
          <span class="holo-console-corner holo-console-corner--br" />
        </div>

        <div class="relative z-10 grid grid-cols-1" :class="columnsClass">
          <slot name="left" :state="state" />
          <slot name="right" :state="state" />
        </div>
      </div>
    </div>

    <UiHoloPedestal
      v-if="pedestal"
      class="hidden lg:flex"
      :state="state"
      :active="isDesktop"
      :pointer-x="pointer.x"
      :pointer-y="pointer.y"
    />
  </div>
</template>

<style scoped>
.holo-console-frame {
  --glare-x: 50%;
  --glare-y: 50%;
  transform-style: preserve-3d;
  background: linear-gradient(
    150deg,
    rgba(255, 255, 255, 0.34) 0%,
    rgba(224, 242, 254, 0.14) 55%,
    rgba(255, 255, 255, 0.26) 100%
  );
  border: 1.5px solid rgba(186, 230, 253, 0.92);
  box-shadow:
    0 28px 68px -18px rgba(15, 27, 45, 0.25),
    0 0 34px -4px rgba(56, 189, 248, 0.38),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.95),
    inset 0 -1px 0 rgba(125, 211, 252, 0.5);
}

.holo-console-glare {
  background: radial-gradient(
    420px circle at var(--glare-x) var(--glare-y),
    rgba(255, 255, 255, 0.24),
    transparent 65%
  );
  mix-blend-mode: overlay;
}

.holo-console-frame[data-state='submitting'] {
  border-color: rgba(125, 211, 252, 1);
  box-shadow:
    0 28px 68px -18px rgba(15, 27, 45, 0.25),
    0 0 42px -2px rgba(56, 189, 248, 0.52),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.95),
    inset 0 -1px 0 rgba(125, 211, 252, 0.6);
}

/* Success: radiant white/cyan surge (same language as the login success state) */
.holo-console-frame[data-state='success'] {
  border-color: rgba(255, 255, 255, 0.98);
  box-shadow:
    0 24px 68px -14px rgba(56, 189, 248, 0.58),
    0 0 58px 4px rgba(103, 232, 249, 0.76),
    inset 0 0 32px rgba(224, 242, 254, 0.48),
    inset 0 1.5px 0 rgba(255, 255, 255, 1);
}

.holo-console-hairline {
  border: 1px solid rgba(255, 255, 255, 0.45);
  transition: border-color 0.3s ease;
}

.holo-console-corner {
  position: absolute;
  width: 12px;
  height: 12px;
  border-color: rgba(56, 189, 248, 0.75);
  border-style: solid;
}

.holo-console-corner--tl {
  top: -1px;
  left: -1px;
  border-width: 2px 0 0 2px;
  border-top-left-radius: 10px;
}

.holo-console-corner--tr {
  top: -1px;
  right: -1px;
  border-width: 2px 2px 0 0;
  border-top-right-radius: 10px;
}

.holo-console-corner--bl {
  bottom: -1px;
  left: -1px;
  border-width: 0 0 2px 2px;
  border-bottom-left-radius: 10px;
}

.holo-console-corner--br {
  bottom: -1px;
  right: -1px;
  border-width: 0 2px 2px 0;
  border-bottom-right-radius: 10px;
}

.holo-console-float {
  animation: holo-console-float 6.5s ease-in-out infinite;
}

@keyframes holo-console-float {
  0%,
  100% {
    transform: translate3d(0, 0, 0);
  }
  50% {
    transform: translate3d(0, -7px, 0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .holo-console-float {
    animation: none !important;
  }
}
</style>

<style>
/* Unscoped dark-mode rules (avoids Vue scoped + Tailwind v4 :global() stripping) */
html.dark .holo-console-frame {
  background: transparent;
  border-color: rgba(56, 189, 248, 0.45);
  border-top-color: rgba(56, 189, 248, 0.22);
  border-bottom-color: rgba(125, 211, 252, 0.92);
  box-shadow:
    0 32px 76px -18px rgba(2, 6, 23, 0.9),
    0 12px 42px -8px rgba(56, 189, 248, 0.34),
    inset 0 1px 0 rgba(186, 230, 253, 0.18),
    inset 0 -2px 14px rgba(56, 189, 248, 0.28);
}

html.dark .holo-console-frame[data-state='submitting'] {
  border-color: rgba(125, 211, 252, 0.75);
  border-bottom-color: rgba(165, 243, 252, 1);
}

html.dark .holo-console-frame[data-state='success'] {
  border-color: rgba(255, 255, 255, 0.98);
  box-shadow:
    0 24px 68px -14px rgba(56, 189, 248, 0.62),
    0 0 60px 4px rgba(103, 232, 249, 0.8),
    inset 0 0 34px rgba(224, 242, 254, 0.5),
    inset 0 1.5px 0 rgba(255, 255, 255, 1);
}

.holo-console-uplight {
  display: none;
}

html.dark .holo-console-uplight {
  display: block;
  background:
    radial-gradient(75% 58% at 50% 108%, rgba(103, 232, 249, 0.24) 0%, rgba(56, 189, 248, 0.11) 38%, transparent 74%),
    linear-gradient(180deg, rgba(2, 6, 18, 0.62) 0%, rgba(4, 10, 24, 0.24) 48%, rgba(14, 42, 74, 0.08) 100%);
  transition: background 0.35s ease;
}

html.dark .holo-console-frame[data-state='success'] .holo-console-uplight {
  background:
    radial-gradient(80% 62% at 50% 108%, rgba(224, 242, 254, 0.34) 0%, rgba(103, 232, 249, 0.18) 45%, transparent 76%),
    linear-gradient(180deg, rgba(2, 8, 22, 0.44) 0%, rgba(8, 24, 48, 0.16) 55%, rgba(22, 78, 99, 0.14) 100%);
}

html.dark .holo-console-glare {
  background: radial-gradient(
    440px circle at var(--glare-x) var(--glare-y),
    rgba(125, 211, 252, 0.14),
    transparent 65%
  );
}

html.dark .holo-console-hairline {
  border-color: rgba(125, 211, 252, 0.24);
}
</style>
