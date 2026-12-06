<script setup lang="ts">
import type { HolographicAuthStatus } from '~/components/three/InteractiveCosmicOrb.vue';

defineProps<{
  visualState: HolographicAuthStatus;
  submitting: boolean;
  telemetryCoords: string;
  statusDotClass: string;
}>();

const emit = defineEmits<{
  'drag-change': [dragging: boolean];
}>();
</script>

<template>
  <div
    class="holo-orb-chamber relative flex min-h-[320px] items-center justify-center overflow-hidden p-6 sm:min-h-[400px] lg:min-h-[500px]"
    :data-state="visualState"
  >
    <!-- Frosted glass layer with a real circular hole punched in the middle -->
    <div aria-hidden="true" class="holo-cutout-glass pointer-events-none absolute inset-0" />

    <!-- Outer Rotating Optical Reticle Ring -->
    <div
      aria-hidden="true"
      class="holo-reticle-orbit pointer-events-none absolute"
      :class="{ 'holo-reticle-orbit--fast': submitting }"
    />

    <!-- Glowing beveled circular aperture rim -->
    <div
      aria-hidden="true"
      class="holo-aperture-rim pointer-events-none relative flex items-center justify-center"
    >
      <span class="holo-aperture-tick holo-aperture-tick--top" />
      <span class="holo-aperture-tick holo-aperture-tick--bottom" />
      <span class="holo-aperture-tick holo-aperture-tick--left" />
      <span class="holo-aperture-tick holo-aperture-tick--right" />
    </div>

    <!-- 3D Three.js Cosmic Orb centered in the enlarged circular cutout (drag 360°) -->
    <div class="absolute z-10 h-[250px] w-[250px] sm:h-[310px] sm:w-[310px] lg:h-[350px] lg:w-[350px]">
      <ThreeInteractiveCosmicOrb
        :status="visualState"
        @drag-change="emit('drag-change', $event)"
      />
    </div>

    <!-- Top Telemetry Header inside Left Chamber -->
    <div class="pointer-events-none absolute top-6 right-6 left-6 z-20 flex items-center justify-between">
      <div class="flex items-center gap-2">
        <span
          class="h-1.5 w-1.5 rounded-full transition-all duration-300"
          :class="statusDotClass"
        />
        <span class="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-(--ink-secondary)">
          Orbital Core
        </span>
      </div>

      <span class="font-mono text-[10px] tracking-wider text-(--ink-muted) tabular-nums">
        {{ telemetryCoords }}
      </span>
    </div>

    <!-- Bottom Interactive Pill -->
    <div
      class="pointer-events-none absolute bottom-5 z-20 flex items-center gap-2 rounded-full border border-white/50 bg-white/45 px-3.5 py-1 font-mono text-[10px] text-(--ink-secondary) shadow-xs backdrop-blur-md dark:border-sky-300/25 dark:bg-slate-900/55"
    >
      <span class="inline-block h-1 w-1 rounded-full bg-sky-400" />
      <span>Drag 360° · Double-click reset</span>
    </div>
  </div>
</template>

<style scoped>
/* Left Chamber Transparent Optical Glass with Enlarged Circular Cutout Mask */
.holo-cutout-glass {
  background: linear-gradient(
    145deg,
    rgba(255, 255, 255, 0.11) 0%,
    rgba(224, 242, 254, 0.03) 100%
  );
  backdrop-filter: blur(3px);
  -webkit-backdrop-filter: blur(3px);
  -webkit-mask-image: radial-gradient(circle 114px at 50% 50%, transparent 99%, #000 100%);
  mask-image: radial-gradient(circle 114px at 50% 50%, transparent 99%, #000 100%);
}

@media (min-width: 640px) {
  .holo-cutout-glass {
    -webkit-mask-image: radial-gradient(circle 148px at 50% 50%, transparent 99%, #000 100%);
    mask-image: radial-gradient(circle 148px at 50% 50%, transparent 99%, #000 100%);
  }
}

@media (min-width: 1024px) {
  .holo-cutout-glass {
    -webkit-mask-image: radial-gradient(circle 164px at 50% 50%, transparent 99%, #000 100%);
    mask-image: radial-gradient(circle 164px at 50% 50%, transparent 99%, #000 100%);
  }
}

/* Outer Rotating Dashed Optical Ring */
.holo-reticle-orbit {
  width: 256px;
  height: 256px;
  border-radius: 9999px;
  border: 1px dashed rgba(56, 189, 248, 0.45);
  animation: holo-spin 28s linear infinite;
}

@media (min-width: 640px) {
  .holo-reticle-orbit {
    width: 328px;
    height: 328px;
  }
}

@media (min-width: 1024px) {
  .holo-reticle-orbit {
    width: 364px;
    height: 364px;
  }
}

.holo-reticle-orbit--fast {
  animation-duration: 4s;
  border-color: rgba(56, 189, 248, 0.85);
}

@keyframes holo-spin {
  to {
    transform: rotate(360deg);
  }
}

/* Beveled Circular Aperture Rim framing the Cutout */
.holo-aperture-rim {
  width: 228px;
  height: 228px;
  border-radius: 9999px;
  border: 1.5px solid rgba(255, 255, 255, 0.9);
  box-shadow:
    0 0 26px rgba(56, 189, 248, 0.42),
    inset 0 0 24px rgba(56, 189, 248, 0.24),
    inset 0 2px 6px rgba(15, 27, 45, 0.16);
  transition: border-color 0.3s ease, box-shadow 0.3s ease;
}

@media (min-width: 640px) {
  .holo-aperture-rim {
    width: 296px;
    height: 296px;
  }
}

@media (min-width: 1024px) {
  .holo-aperture-rim {
    width: 328px;
    height: 328px;
  }
}

.holo-orb-chamber[data-state='error'] .holo-aperture-rim {
  border-color: rgba(239, 68, 68, 0.92);
  box-shadow:
    0 0 32px rgba(239, 68, 68, 0.55),
    inset 0 0 26px rgba(239, 68, 68, 0.26);
}

.holo-orb-chamber[data-state='success'] .holo-aperture-rim {
  border-color: rgba(255, 255, 255, 0.98);
  box-shadow:
    0 0 38px rgba(103, 232, 249, 0.78),
    inset 0 0 30px rgba(224, 242, 254, 0.45);
}

.holo-aperture-tick {
  position: absolute;
  background: rgba(255, 255, 255, 0.9);
  box-shadow: 0 0 8px rgba(56, 189, 248, 0.7);
}

.holo-aperture-tick--top,
.holo-aperture-tick--bottom {
  width: 1.5px;
  height: 11px;
  left: 50%;
  transform: translateX(-50%);
}

.holo-aperture-tick--top {
  top: -5.5px;
}

.holo-aperture-tick--bottom {
  bottom: -5.5px;
}

.holo-aperture-tick--left,
.holo-aperture-tick--right {
  width: 11px;
  height: 1.5px;
  top: 50%;
  transform: translateY(-50%);
}

.holo-aperture-tick--left {
  left: -5.5px;
}

.holo-aperture-tick--right {
  right: -5.5px;
}

@media (prefers-reduced-motion: reduce) {
  .holo-reticle-orbit {
    animation: none !important;
  }
}
</style>

<style>
html.dark .holo-cutout-glass {
  background: linear-gradient(
    180deg,
    rgba(2, 6, 18, 0.54) 0%,
    rgba(7, 18, 38, 0.24) 58%,
    rgba(28, 86, 128, 0.16) 100%
  );
}

html.dark .holo-aperture-rim {
  border-color: rgba(103, 232, 249, 0.76);
  box-shadow:
    0 0 30px rgba(56, 189, 248, 0.38),
    inset 0 0 26px rgba(56, 189, 248, 0.26),
    inset 0 2px 8px rgba(2, 6, 23, 0.55);
}

html.dark .holo-orb-chamber[data-state='error'] .holo-aperture-rim {
  border-color: rgba(239, 68, 68, 0.92);
  box-shadow:
    0 0 32px rgba(239, 68, 68, 0.55),
    inset 0 0 26px rgba(239, 68, 68, 0.26);
}

html.dark .holo-orb-chamber[data-state='success'] .holo-aperture-rim {
  border-color: rgba(255, 255, 255, 0.98);
  box-shadow:
    0 0 38px rgba(103, 232, 249, 0.78),
    inset 0 0 30px rgba(224, 242, 254, 0.45);
}
</style>
