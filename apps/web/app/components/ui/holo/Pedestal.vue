<script setup lang="ts">
import type { HoloConsoleState } from './Console.vue';

/**
 * Metallic pedestal + projector light beam + screen reflection for `UiHoloConsole`.
 * Unlike the admin login pedestal, the projector beam is visible in both light and dark mode.
 */
withDefaults(
  defineProps<{
    state?: HoloConsoleState;
    /** Mount the WebGL pedestal scene (false keeps the reserved space empty). */
    active?: boolean;
    pointerX?: number;
    pointerY?: number;
  }>(),
  {
    state: 'idle',
    active: true,
    pointerX: 0,
    pointerY: 0,
  },
);
</script>

<template>
  <div class="pointer-events-none relative z-10 w-full flex-col items-center">
    <!-- Volumetric projector beam rising from the pedestal toward the console -->
    <div
      aria-hidden="true"
      class="holo-pedestal-beam pointer-events-none absolute bottom-[68px] left-1/2 z-10 h-[380px] w-[min(94vw,760px)] -translate-x-1/2 select-none"
      :data-state="state"
    >
      <div class="holo-pedestal-cone absolute inset-0" />
      <div class="holo-pedestal-rays absolute inset-0" />
      <div class="holo-pedestal-source absolute -bottom-2.5 left-1/2 -translate-x-1/2" />
    </div>

    <!-- Blurred reflection of the console on the platform -->
    <div
      aria-hidden="true"
      class="holo-pedestal-reflection relative z-10 -mt-2 h-20 w-[84%] max-w-[880px] select-none"
      :data-state="state"
    >
      <div class="holo-pedestal-reflection-plane h-full w-full rounded-[30px]" />
    </div>

    <!-- Brushed-steel pedestal (Three.js) -->
    <div class="relative z-0 -mt-14 h-[185px] w-full max-w-[520px]">
      <ThreeMetallicPedestalScene
        v-if="active"
        :status="state"
        :pointer-x="pointerX"
        :pointer-y="pointerY"
      />
    </div>
  </div>
</template>

<style scoped>
.holo-pedestal-cone {
  clip-path: polygon(48.5% 100%, 51.5% 100%, 96% 0%, 4% 0%);
  background: linear-gradient(
    to top,
    rgba(56, 189, 248, 0.42) 0%,
    rgba(56, 189, 248, 0.18) 36%,
    rgba(99, 102, 241, 0.07) 68%,
    transparent 100%
  );
  filter: blur(22px);
  opacity: 0.9;
  transition: background 0.35s ease, opacity 0.35s ease;
}

.holo-pedestal-rays {
  clip-path: polygon(49.4% 100%, 50.6% 100%, 78% 0%, 22% 0%);
  background:
    repeating-linear-gradient(
      90deg,
      rgba(186, 230, 253, 0.3) 0px,
      rgba(56, 189, 248, 0.06) 10px,
      transparent 22px,
      rgba(56, 189, 248, 0.2) 34px
    ),
    linear-gradient(
      to top,
      rgba(125, 211, 252, 0.55) 0%,
      rgba(56, 189, 248, 0.18) 45%,
      transparent 96%
    );
  mask-image: linear-gradient(to top, #000 0%, rgba(0, 0, 0, 0.55) 55%, transparent 100%);
  -webkit-mask-image: linear-gradient(to top, #000 0%, rgba(0, 0, 0, 0.55) 55%, transparent 100%);
  filter: blur(8px);
  animation: holo-pedestal-breathe 4.2s ease-in-out infinite;
}

.holo-pedestal-source {
  width: 72px;
  height: 28px;
  border-radius: 9999px;
  background: radial-gradient(
    ellipse at center,
    rgba(255, 255, 255, 0.96) 0%,
    rgba(56, 189, 248, 0.78) 45%,
    transparent 78%
  );
  filter: blur(5px);
  transition: background 0.35s ease;
}

.holo-pedestal-beam[data-state='submitting'] .holo-pedestal-rays {
  animation-duration: 1.4s;
}

/* Success: radiant cyan-white surge */
.holo-pedestal-beam[data-state='success'] .holo-pedestal-cone {
  background: linear-gradient(
    to top,
    rgba(186, 230, 253, 0.6) 0%,
    rgba(103, 232, 249, 0.32) 45%,
    rgba(56, 189, 248, 0.12) 75%,
    transparent 100%
  );
  opacity: 1;
}

.holo-pedestal-beam[data-state='success'] .holo-pedestal-rays {
  background: linear-gradient(
    to top,
    rgba(255, 255, 255, 0.7) 0%,
    rgba(103, 232, 249, 0.34) 55%,
    transparent 98%
  );
}

.holo-pedestal-beam[data-state='success'] .holo-pedestal-source {
  background: radial-gradient(
    ellipse at center,
    rgba(255, 255, 255, 1) 0%,
    rgba(103, 232, 249, 0.92) 50%,
    transparent 80%
  );
}

@keyframes holo-pedestal-breathe {
  0%,
  100% {
    opacity: 0.78;
    transform: scaleX(0.98);
  }
  50% {
    opacity: 1;
    transform: scaleX(1.03);
  }
}

.holo-pedestal-reflection {
  perspective: 900px;
  mask-image: linear-gradient(to bottom, rgba(0, 0, 0, 0.9) 0%, transparent 92%);
  -webkit-mask-image: linear-gradient(to bottom, rgba(0, 0, 0, 0.9) 0%, transparent 92%);
}

.holo-pedestal-reflection-plane {
  transform: rotateX(70deg) scaleY(-0.5);
  transform-origin: top center;
  border: 2px solid rgba(103, 232, 249, 0.65);
  background: linear-gradient(
    180deg,
    rgba(186, 230, 253, 0.32) 0%,
    rgba(196, 181, 253, 0.16) 55%,
    transparent 100%
  );
  box-shadow: 0 0 26px rgba(56, 189, 248, 0.42);
  filter: blur(8px);
  opacity: 0.34;
  transition: border-color 0.3s ease, box-shadow 0.3s ease, opacity 0.3s ease;
}

.holo-pedestal-reflection[data-state='success'] .holo-pedestal-reflection-plane {
  border-color: rgba(255, 255, 255, 0.98);
  background: linear-gradient(180deg, rgba(224, 242, 254, 0.55) 0%, transparent 100%);
  box-shadow: 0 0 36px rgba(103, 232, 249, 0.85);
  opacity: 0.68;
}

@media (prefers-reduced-motion: reduce) {
  .holo-pedestal-rays {
    animation: none !important;
  }
}
</style>

<style>
/* Dark mode: softer, more luminous cyan beam (matches the login projector) */
html.dark .holo-pedestal-cone {
  background: linear-gradient(
    to top,
    rgba(103, 232, 249, 0.36) 0%,
    rgba(56, 189, 248, 0.16) 36%,
    rgba(99, 102, 241, 0.06) 68%,
    transparent 100%
  );
}

html.dark .holo-pedestal-beam[data-state='success'] .holo-pedestal-cone {
  background: linear-gradient(
    to top,
    rgba(224, 242, 254, 0.52) 0%,
    rgba(103, 232, 249, 0.28) 45%,
    rgba(56, 189, 248, 0.1) 75%,
    transparent 100%
  );
}

html.dark .holo-pedestal-reflection-plane {
  opacity: 0.46;
  box-shadow: 0 0 32px rgba(56, 189, 248, 0.56);
}

html.dark .holo-pedestal-reflection[data-state='success'] .holo-pedestal-reflection-plane {
  opacity: 0.68;
}
</style>
