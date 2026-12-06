<script setup lang="ts">
import type { HolographicAuthStatus } from '~/components/three/InteractiveCosmicOrb.vue';

defineProps<{
  visualState: HolographicAuthStatus;
  pointerX: number;
  pointerY: number;
}>();
</script>

<template>
  <div class="pointer-events-none relative z-10 flex w-full flex-col items-center">
    <!-- Dark-Mode Only: Volumetric Light Beam projecting upward from the center of the metallic pedestal -->
    <div
      aria-hidden="true"
      class="holo-projector-beam pointer-events-none absolute bottom-[58px] left-1/2 z-10 h-[320px] w-[min(94vw,760px)] -translate-x-1/2 select-none sm:bottom-[68px] sm:h-[380px]"
      :data-state="visualState"
    >
      <div class="holo-beam-cone absolute inset-0" />
      <div class="holo-beam-rays absolute inset-0" />
      <div class="holo-beam-source absolute -bottom-2.5 left-1/2 -translate-x-1/2" />
    </div>

    <!-- Synchronized Blurred Reflection on the Metallic Platform -->
    <div
      aria-hidden="true"
      class="holo-screen-reflection relative z-10 -mt-2 h-16 w-[84%] max-w-[880px] select-none sm:h-20"
      :data-state="visualState"
    >
      <div class="holo-reflection-plane h-full w-full rounded-[30px]" />
    </div>

    <!-- Compact Three.js Brushed Stainless-Steel Metallic Pedestal underneath -->
    <div class="relative z-0 -mt-12 w-full max-w-[460px] sm:-mt-14 sm:max-w-[520px]">
      <ThreeMetallicPedestalScene
        :status="visualState"
        :pointer-x="pointerX"
        :pointer-y="pointerY"
      />
    </div>
  </div>
</template>

<style scoped>
/* ============================================================================
 * Dark-Mode Holographic Projector Beam (toggled via unscoped html.dark below)
 * ============================================================================ */

.holo-beam-cone {
  clip-path: polygon(48.5% 100%, 51.5% 100%, 96% 0%, 4% 0%);
  background: linear-gradient(
    to top,
    rgba(103, 232, 249, 0.36) 0%,
    rgba(56, 189, 248, 0.16) 36%,
    rgba(99, 102, 241, 0.06) 68%,
    transparent 100%
  );
  filter: blur(22px);
  opacity: 0.9;
  transition: background 0.35s ease, opacity 0.35s ease;
}

.holo-beam-rays {
  clip-path: polygon(49.4% 100%, 50.6% 100%, 78% 0%, 22% 0%);
  background:
    repeating-linear-gradient(
      90deg,
      rgba(224, 242, 254, 0.22) 0px,
      rgba(56, 189, 248, 0.04) 10px,
      transparent 22px,
      rgba(103, 232, 249, 0.16) 34px
    ),
    linear-gradient(
      to top,
      rgba(224, 242, 254, 0.45) 0%,
      rgba(56, 189, 248, 0.15) 45%,
      transparent 96%
    );
  mask-image: linear-gradient(to top, #000 0%, rgba(0, 0, 0, 0.55) 55%, transparent 100%);
  -webkit-mask-image: linear-gradient(to top, #000 0%, rgba(0, 0, 0, 0.55) 55%, transparent 100%);
  filter: blur(8px);
  animation: beam-breathe 4.2s ease-in-out infinite;
}

.holo-beam-source {
  width: 72px;
  height: 28px;
  border-radius: 9999px;
  background: radial-gradient(
    ellipse at center,
    rgba(255, 255, 255, 0.96) 0%,
    rgba(103, 232, 249, 0.72) 45%,
    transparent 78%
  );
  filter: blur(5px);
  transition: background 0.35s ease;
}

/* Error State: Crimson Red Projector Cone */
.holo-projector-beam[data-state='error'] .holo-beam-cone {
  background: linear-gradient(
    to top,
    rgba(248, 113, 113, 0.42) 0%,
    rgba(239, 68, 68, 0.18) 40%,
    transparent 100%
  );
}

.holo-projector-beam[data-state='error'] .holo-beam-rays {
  background: linear-gradient(
    to top,
    rgba(254, 202, 202, 0.48) 0%,
    rgba(239, 68, 68, 0.18) 48%,
    transparent 96%
  );
}

.holo-projector-beam[data-state='error'] .holo-beam-source {
  background: radial-gradient(
    ellipse at center,
    rgba(254, 226, 226, 0.98) 0%,
    rgba(239, 68, 68, 0.78) 48%,
    transparent 78%
  );
}

/* Success State: Radiant Cyan-White Surge */
.holo-projector-beam[data-state='success'] .holo-beam-cone {
  background: linear-gradient(
    to top,
    rgba(224, 242, 254, 0.52) 0%,
    rgba(103, 232, 249, 0.28) 45%,
    rgba(56, 189, 248, 0.1) 75%,
    transparent 100%
  );
  opacity: 1;
}

.holo-projector-beam[data-state='success'] .holo-beam-rays {
  background: linear-gradient(
    to top,
    rgba(255, 255, 255, 0.65) 0%,
    rgba(103, 232, 249, 0.3) 55%,
    transparent 98%
  );
}

.holo-projector-beam[data-state='success'] .holo-beam-source {
  background: radial-gradient(
    ellipse at center,
    rgba(255, 255, 255, 1) 0%,
    rgba(103, 232, 249, 0.9) 50%,
    transparent 80%
  );
}

@keyframes beam-breathe {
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

/* Mirrored Screen Reflection on the Metallic Platform */
.holo-screen-reflection {
  perspective: 900px;
  mask-image: linear-gradient(to bottom, rgba(0, 0, 0, 0.9) 0%, transparent 92%);
  -webkit-mask-image: linear-gradient(to bottom, rgba(0, 0, 0, 0.9) 0%, transparent 92%);
}

.holo-reflection-plane {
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

.holo-screen-reflection[data-state='error'] .holo-reflection-plane {
  border-color: rgba(239, 68, 68, 0.88);
  background: linear-gradient(180deg, rgba(239, 68, 68, 0.34) 0%, transparent 100%);
  box-shadow: 0 0 28px rgba(239, 68, 68, 0.55);
  opacity: 0.48;
}

.holo-screen-reflection[data-state='success'] .holo-reflection-plane {
  border-color: rgba(255, 255, 255, 0.98);
  background: linear-gradient(180deg, rgba(224, 242, 254, 0.55) 0%, transparent 100%);
  box-shadow: 0 0 36px rgba(103, 232, 249, 0.85);
  opacity: 0.68;
}

@media (prefers-reduced-motion: reduce) {
  .holo-beam-rays {
    animation: none !important;
  }
}
</style>

<style>
.holo-projector-beam {
  display: none;
}

html.dark .holo-projector-beam {
  display: block;
}

html.dark .holo-reflection-plane {
  opacity: 0.46;
  box-shadow: 0 0 32px rgba(56, 189, 248, 0.56);
}
</style>
