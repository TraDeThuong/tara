<script setup lang="ts">
import type { ResolvedCrystalButtonVariant } from '~/utils/crystal-button-styles';

/**
 * Decorative layers painted behind CrystalButton content: holo ring, cursor spotlight,
 * shimmer sweep and HUD corner reticles. Relies on the parent's `group` + `crystal-btn-root`
 * classes and its `--mx` / `--my` CSS variables.
 */
defineProps<{
  variant: ResolvedCrystalButtonVariant;
}>();
</script>

<template>
  <!-- 1. Rotating holographic border ring (holo-outline only) -->
  <span
    v-if="variant === 'holo-outline'"
    aria-hidden="true"
    class="crystal-holo-ring pointer-events-none absolute inset-0 z-0 rounded-[inherit]"
  />

  <!-- 2. Cursor-tracked spotlight reflection -->
  <span
    aria-hidden="true"
    class="crystal-spotlight pointer-events-none absolute inset-0 z-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
  />

  <!-- 3. Diagonal crystal shimmer sweep -->
  <span
    v-if="['crystal', 'chrome', 'glass'].includes(variant)"
    aria-hidden="true"
    class="crystal-shimmer-sweep pointer-events-none absolute inset-0 z-0"
  />

  <!-- 4. Animated 4-corner targeting reticles (HUD variant only) -->
  <template v-if="variant === 'hud'">
    <span
      aria-hidden="true"
      class="pointer-events-none absolute top-1 left-1 z-0 h-1.5 w-1.5 border-t border-l border-current opacity-60 transition-all duration-300 group-hover:top-0.5 group-hover:left-0.5 group-hover:h-2 group-hover:w-2 group-hover:opacity-100"
    />
    <span
      aria-hidden="true"
      class="pointer-events-none absolute top-1 right-1 z-0 h-1.5 w-1.5 border-t border-r border-current opacity-60 transition-all duration-300 group-hover:top-0.5 group-hover:right-0.5 group-hover:h-2 group-hover:w-2 group-hover:opacity-100"
    />
    <span
      aria-hidden="true"
      class="pointer-events-none absolute bottom-1 left-1 z-0 h-1.5 w-1.5 border-b border-l border-current opacity-60 transition-all duration-300 group-hover:bottom-0.5 group-hover:left-0.5 group-hover:h-2 group-hover:w-2 group-hover:opacity-100"
    />
    <span
      aria-hidden="true"
      class="pointer-events-none absolute right-1 bottom-1 z-0 h-1.5 w-1.5 border-r border-b border-current opacity-60 transition-all duration-300 group-hover:right-0.5 group-hover:bottom-0.5 group-hover:h-2 group-hover:w-2 group-hover:opacity-100"
    />
  </template>
</template>

<style scoped>
/* Cursor-tracked radial reflection */
.crystal-spotlight {
  background: radial-gradient(
    110px circle at var(--mx, 50%) var(--my, 50%),
    var(--glass-sheen),
    var(--accent-glow) 45%,
    transparent 80%
  );
}

/* Diagonal crystal shimmer sweep on hover */
.crystal-shimmer-sweep::before {
  content: '';
  position: absolute;
  top: 0;
  left: -120%;
  width: 65%;
  height: 100%;
  background: linear-gradient(
    105deg,
    transparent 20%,
    var(--glass-sheen) 50%,
    transparent 80%
  );
  transform: skewX(-20deg);
  transition: left 0.65s cubic-bezier(0.22, 1, 0.36, 1);
}

.crystal-btn-root:hover .crystal-shimmer-sweep::before {
  left: 160%;
}

/* Rotating conic holographic outline ring */
.crystal-holo-ring {
  padding: 1.5px;
  background: conic-gradient(
    from var(--holo-angle, 0deg),
    var(--accent-primary),
    var(--accent-tertiary),
    var(--accent-secondary),
    var(--accent-primary)
  );
  -webkit-mask:
    linear-gradient(#fff 0 0) content-box,
    linear-gradient(#fff 0 0);
  mask:
    linear-gradient(#fff 0 0) content-box,
    linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  opacity: 0.78;
  transition: opacity 0.3s ease;
  animation: holo-spin 5s linear infinite;
}

.crystal-btn-root:hover .crystal-holo-ring {
  opacity: 1;
  animation-duration: 2.2s;
}
</style>

<style>
@property --holo-angle {
  syntax: '<angle>';
  initial-value: 0deg;
  inherits: false;
}

@keyframes holo-spin {
  to {
    --holo-angle: 360deg;
  }
}
</style>