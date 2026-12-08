<script setup lang="ts">
/**
 * Fixed, GPU-composited ambient backdrop for public portfolio pages.
 * Combines a subtle masked coordinate grid, drifting aurora orbs,
 * scroll-scrubbed orbital telemetry rings, and pointer-parallax crystal facets
 * while keeping foreground typography and glass surfaces crisp and legible.
 */

interface AmbientNode {
  id: number;
  left: string;
  top: string;
  size: string;
  delay: number;
  duration: number;
}

const backdropRef = ref<HTMLElement | null>(null);
const parallaxLayerRef = ref<HTMLElement | null>(null);
const outerOrbitRef = ref<SVGElement | null>(null);
const innerOrbitRef = ref<SVGElement | null>(null);

const starNodes: AmbientNode[] = [
  { id: 1, left: '12%', top: '18%', size: '3px', delay: 0, duration: 3.4 },
  { id: 2, left: '86%', top: '14%', size: '2.5px', delay: 0.9, duration: 4.1 },
  { id: 3, left: '78%', top: '42%', size: '3px', delay: 1.4, duration: 3.8 },
  { id: 4, left: '18%', top: '62%', size: '2px', delay: 0.5, duration: 4.4 },
  { id: 5, left: '90%', top: '76%', size: '3px', delay: 1.8, duration: 3.6 },
  { id: 6, left: '8%', top: '84%', size: '2.5px', delay: 1.1, duration: 4.2 },
];

let removePointerListener: (() => void) | null = null;

useGsap(backdropRef, ({ gsap, ScrollTrigger, reducedMotion }) => {
  if (reducedMotion) {
    return;
  }

  // 1. Subtle floating crystal prisms framing the viewport margins
  const prisms = gsap.utils.toArray<HTMLElement>('[data-ambient-prism]');
  prisms.forEach((prism, index) => {
    gsap.to(prism, {
      y: index % 2 === 0 ? -18 : 20,
      x: index % 2 === 0 ? 10 : -12,
      rotation: index % 2 === 0 ? '+=14' : '-=14',
      duration: 7 + index * 1.8,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
      force3D: true,
    });
  });

  // 3. Gentle starlight / telemetry node pulse
  const nodes = gsap.utils.toArray<HTMLElement>('[data-ambient-node]');
  nodes.forEach((node, index) => {
    const config = starNodes[index];
    gsap.to(node, {
      opacity: 0.72,
      scale: 1.35,
      duration: config?.duration ?? 3.6,
      delay: config?.delay ?? 0,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
      force3D: true,
    });
  });

  // 4. Scroll-driven orbital telemetry rotation across the full page scroll
  if (outerOrbitRef.value) {
    gsap.to(outerOrbitRef.value, {
      rotation: 95,
      scale: 1.06,
      ease: 'none',
      force3D: true,
      scrollTrigger: {
        trigger: document.documentElement,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
      },
    });
  }

  if (innerOrbitRef.value) {
    gsap.to(innerOrbitRef.value, {
      rotation: -130,
      ease: 'none',
      force3D: true,
      scrollTrigger: {
        trigger: document.documentElement,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
      },
    });
  }

  // 5. Smooth desktop-only pointer parallax on the crystal prism layer
  if (parallaxLayerRef.value && window.matchMedia('(pointer: fine)').matches) {
    const moveX = gsap.quickTo(parallaxLayerRef.value, 'x', {
      duration: 1.1,
      ease: 'power3.out',
      force3D: true,
    });
    const moveY = gsap.quickTo(parallaxLayerRef.value, 'y', {
      duration: 1.1,
      ease: 'power3.out',
      force3D: true,
    });

    const handlePointerMove = (event: PointerEvent) => {
      const normalizedX = (event.clientX / window.innerWidth - 0.5) * 2;
      const normalizedY = (event.clientY / window.innerHeight - 0.5) * 2;
      moveX(normalizedX * -18);
      moveY(normalizedY * -14);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    removePointerListener = () => {
      window.removeEventListener('pointermove', handlePointerMove);
    };
  }
});

onUnmounted(() => {
  removePointerListener?.();
  removePointerListener = null;
});
</script>

<template>
  <div
    ref="backdropRef"
    aria-hidden="true"
    class="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
  >
    <!-- Layer 1: Architectural coordinate grid masked softly toward viewport edges -->
    <div class="ambient-coord-grid absolute inset-0" />

    <!-- Layer 2: Static aurora / nebula mesh orbs -->
    <!-- Each glow is a pre-blurred radial gradient (same falloff as the former blur-[110–120px] disk) -->
    <div
      data-ambient-orb
      class="absolute -top-36 -left-28 h-[34rem] w-[34rem] opacity-20 dark:opacity-26"
    >
      <span class="ambient-orb-glow--a absolute" />
    </div>
    <div
      data-ambient-orb
      class="absolute top-[24%] -right-32 h-[32rem] w-[32rem] opacity-18 dark:opacity-24"
    >
      <span class="ambient-orb-glow--b absolute" />
    </div>
    <div
      data-ambient-orb
      class="absolute -bottom-36 left-[28%] h-[30rem] w-[30rem] opacity-20 dark:opacity-20"
    >
      <span class="ambient-orb-glow--c absolute" />
    </div>

    <!-- Layer 3: Scroll-scrubbed orbital telemetry rings -->
    <div class="absolute inset-0 flex items-center justify-center opacity-55 dark:opacity-60">
      <svg
        ref="outerOrbitRef"
        viewBox="0 0 1000 1000"
        class="h-[min(115vw,1080px)] w-[min(115vw,1080px)] text-(--accent-primary)/20 will-change-transform dark:text-(--accent-primary)/22"
        fill="none"
      >
        <circle
          cx="500"
          cy="500"
          r="440"
          stroke="currentColor"
          stroke-width="1"
          stroke-dasharray="4 14"
        />
        <circle
          cx="500"
          cy="500"
          r="468"
          stroke="currentColor"
          stroke-width="0.75"
          stroke-dasharray="90 220 20 180"
        />
        <circle cx="500" cy="60" r="3" fill="currentColor" />
        <circle cx="940" cy="500" r="2.5" fill="currentColor" />
        <circle cx="500" cy="940" r="2.5" fill="currentColor" />
      </svg>

      <svg
        ref="innerOrbitRef"
        viewBox="0 0 800 800"
        class="absolute h-[min(85vw,760px)] w-[min(85vw,760px)] text-(--accent-secondary)/18 will-change-transform dark:text-(--accent-secondary)/20"
        fill="none"
      >
        <circle
          cx="400"
          cy="400"
          r="310"
          stroke="currentColor"
          stroke-width="0.9"
          stroke-dasharray="12 18 2 18"
        />
        <path
          d="M 400 72 L 400 88 M 400 712 L 400 728 M 72 400 L 88 400 M 712 400 L 728 400"
          stroke="currentColor"
          stroke-width="1.2"
          stroke-linecap="round"
        />
      </svg>
    </div>

    <!-- Layer 4: Pointer-parallax glassmorphic crystal prisms along outer margins -->
    <div ref="parallaxLayerRef" class="absolute inset-0 will-change-transform">
      <div
        data-ambient-prism
        class="absolute top-[16%] left-[5%] hidden h-16 w-16 rotate-12 rounded-2xl border border-(--accent-primary)/25 bg-(--glass-highlight)/30 shadow-[0_8px_32px_var(--accent-glow)] md:block dark:border-(--accent-primary)/15"
      />
      <div
        data-ambient-prism
        class="absolute top-[22%] right-[6%] hidden h-12 w-12 rotate-45 rounded-xl border border-(--accent-secondary)/25 bg-(--glass-highlight)/25 shadow-[0_8px_28px_var(--accent-glow)] md:block dark:border-(--accent-secondary)/15"
      />
      <div
        data-ambient-prism
        class="absolute top-[58%] left-[4%] hidden h-10 w-10 -rotate-12 rounded-lg border border-(--accent-tertiary)/25 bg-(--glass-highlight)/20 lg:block dark:border-(--accent-tertiary)/15"
      />
      <div
        data-ambient-prism
        class="absolute bottom-[16%] right-[5%] hidden h-20 w-20 -rotate-12 rounded-3xl border border-(--accent-primary)/20 bg-(--glass-highlight)/20 shadow-[0_10px_36px_var(--accent-glow)] md:block dark:border-(--accent-primary)/15"
      />
    </div>

    <!-- Layer 5: Micro telemetry starlight nodes -->
    <span
      v-for="node in starNodes"
      :key="node.id"
      data-ambient-node
      class="absolute rounded-full bg-(--accent-primary)/45 opacity-25 shadow-[0_0_10px_var(--accent-glow)] dark:bg-(--accent-primary)/60"
      :style="{
        left: node.left,
        top: node.top,
        width: node.size,
        height: node.size,
      }"
    />
  </div>
</template>

<style scoped>
/*
 * Ambient orb glows. Each replaces a solid disk + `filter: blur()` with a radial gradient
 * that bakes in the same Gaussian falloff (computed numerically), so no blur filter has to
 * run every frame while the orbs drift. The layer extends 3σ past the original disk.
 */
/* ambient-orb-glow--a: disk R=272px blur(110px); layer inset -330px; max interp err 0.115% */
.ambient-orb-glow--a {
  inset: -330px;
  background: radial-gradient(
    circle closest-side,
    color-mix(in oklab, var(--accent-primary) 95.30%, transparent) 0.00%,
    color-mix(in oklab, var(--accent-primary) 95.00%, transparent) 3.70%,
    color-mix(in oklab, var(--accent-primary) 94.09%, transparent) 7.41%,
    color-mix(in oklab, var(--accent-primary) 92.52%, transparent) 11.11%,
    color-mix(in oklab, var(--accent-primary) 90.20%, transparent) 14.81%,
    color-mix(in oklab, var(--accent-primary) 87.07%, transparent) 18.52%,
    color-mix(in oklab, var(--accent-primary) 83.05%, transparent) 22.22%,
    color-mix(in oklab, var(--accent-primary) 78.12%, transparent) 25.93%,
    color-mix(in oklab, var(--accent-primary) 72.30%, transparent) 29.63%,
    color-mix(in oklab, var(--accent-primary) 65.70%, transparent) 33.33%,
    color-mix(in oklab, var(--accent-primary) 58.50%, transparent) 37.04%,
    color-mix(in oklab, var(--accent-primary) 50.92%, transparent) 40.74%,
    color-mix(in oklab, var(--accent-primary) 43.26%, transparent) 44.44%,
    color-mix(in oklab, var(--accent-primary) 35.80%, transparent) 48.15%,
    color-mix(in oklab, var(--accent-primary) 28.82%, transparent) 51.85%,
    color-mix(in oklab, var(--accent-primary) 22.54%, transparent) 55.56%,
    color-mix(in oklab, var(--accent-primary) 17.09%, transparent) 59.26%,
    color-mix(in oklab, var(--accent-primary) 12.56%, transparent) 62.96%,
    color-mix(in oklab, var(--accent-primary) 8.94%, transparent) 66.67%,
    color-mix(in oklab, var(--accent-primary) 6.15%, transparent) 70.37%,
    color-mix(in oklab, var(--accent-primary) 4.09%, transparent) 74.07%,
    color-mix(in oklab, var(--accent-primary) 2.63%, transparent) 77.78%,
    color-mix(in oklab, var(--accent-primary) 1.63%, transparent) 81.48%,
    color-mix(in oklab, var(--accent-primary) 0.97%, transparent) 85.19%,
    color-mix(in oklab, var(--accent-primary) 0.56%, transparent) 88.89%,
    color-mix(in oklab, var(--accent-primary) 0.31%, transparent) 92.59%,
    color-mix(in oklab, var(--accent-primary) 0.17%, transparent) 96.30%,
    color-mix(in oklab, var(--accent-primary) 0.09%, transparent) 100.00%
  );
}

/* ambient-orb-glow--b: disk R=256px blur(120px); layer inset -360px; max interp err 0.110% */
.ambient-orb-glow--b {
  inset: -360px;
  background: radial-gradient(
    circle closest-side,
    color-mix(in oklab, var(--accent-secondary) 89.73%, transparent) 0.00%,
    color-mix(in oklab, var(--accent-secondary) 89.30%, transparent) 3.70%,
    color-mix(in oklab, var(--accent-secondary) 88.03%, transparent) 7.41%,
    color-mix(in oklab, var(--accent-secondary) 85.89%, transparent) 11.11%,
    color-mix(in oklab, var(--accent-secondary) 82.87%, transparent) 14.81%,
    color-mix(in oklab, var(--accent-secondary) 78.97%, transparent) 18.52%,
    color-mix(in oklab, var(--accent-secondary) 74.22%, transparent) 22.22%,
    color-mix(in oklab, var(--accent-secondary) 68.70%, transparent) 25.93%,
    color-mix(in oklab, var(--accent-secondary) 62.52%, transparent) 29.63%,
    color-mix(in oklab, var(--accent-secondary) 55.84%, transparent) 33.33%,
    color-mix(in oklab, var(--accent-secondary) 48.88%, transparent) 37.04%,
    color-mix(in oklab, var(--accent-secondary) 41.88%, transparent) 40.74%,
    color-mix(in oklab, var(--accent-secondary) 35.06%, transparent) 44.44%,
    color-mix(in oklab, var(--accent-secondary) 28.65%, transparent) 48.15%,
    color-mix(in oklab, var(--accent-secondary) 22.82%, transparent) 51.85%,
    color-mix(in oklab, var(--accent-secondary) 17.70%, transparent) 55.56%,
    color-mix(in oklab, var(--accent-secondary) 13.36%, transparent) 59.26%,
    color-mix(in oklab, var(--accent-secondary) 9.80%, transparent) 62.96%,
    color-mix(in oklab, var(--accent-secondary) 6.98%, transparent) 66.67%,
    color-mix(in oklab, var(--accent-secondary) 4.83%, transparent) 70.37%,
    color-mix(in oklab, var(--accent-secondary) 3.24%, transparent) 74.07%,
    color-mix(in oklab, var(--accent-secondary) 2.11%, transparent) 77.78%,
    color-mix(in oklab, var(--accent-secondary) 1.33%, transparent) 81.48%,
    color-mix(in oklab, var(--accent-secondary) 0.81%, transparent) 85.19%,
    color-mix(in oklab, var(--accent-secondary) 0.48%, transparent) 88.89%,
    color-mix(in oklab, var(--accent-secondary) 0.28%, transparent) 92.59%,
    color-mix(in oklab, var(--accent-secondary) 0.15%, transparent) 96.30%,
    color-mix(in oklab, var(--accent-secondary) 0.08%, transparent) 100.00%
  );
}

/* ambient-orb-glow--c: disk R=240px blur(115px); layer inset -345px; max interp err 0.111% */
.ambient-orb-glow--c {
  inset: -345px;
  background: radial-gradient(
    circle closest-side,
    color-mix(in oklab, var(--accent-tertiary) 88.67%, transparent) 0.00%,
    color-mix(in oklab, var(--accent-tertiary) 88.23%, transparent) 3.70%,
    color-mix(in oklab, var(--accent-tertiary) 86.91%, transparent) 7.41%,
    color-mix(in oklab, var(--accent-tertiary) 84.71%, transparent) 11.11%,
    color-mix(in oklab, var(--accent-tertiary) 81.61%, transparent) 14.81%,
    color-mix(in oklab, var(--accent-tertiary) 77.63%, transparent) 18.52%,
    color-mix(in oklab, var(--accent-tertiary) 72.82%, transparent) 22.22%,
    color-mix(in oklab, var(--accent-tertiary) 67.25%, transparent) 25.93%,
    color-mix(in oklab, var(--accent-tertiary) 61.06%, transparent) 29.63%,
    color-mix(in oklab, var(--accent-tertiary) 54.42%, transparent) 33.33%,
    color-mix(in oklab, var(--accent-tertiary) 47.54%, transparent) 37.04%,
    color-mix(in oklab, var(--accent-tertiary) 40.64%, transparent) 40.74%,
    color-mix(in oklab, var(--accent-tertiary) 33.96%, transparent) 44.44%,
    color-mix(in oklab, var(--accent-tertiary) 27.71%, transparent) 48.15%,
    color-mix(in oklab, var(--accent-tertiary) 22.04%, transparent) 51.85%,
    color-mix(in oklab, var(--accent-tertiary) 17.08%, transparent) 55.56%,
    color-mix(in oklab, var(--accent-tertiary) 12.89%, transparent) 59.26%,
    color-mix(in oklab, var(--accent-tertiary) 9.45%, transparent) 62.96%,
    color-mix(in oklab, var(--accent-tertiary) 6.74%, transparent) 66.67%,
    color-mix(in oklab, var(--accent-tertiary) 4.67%, transparent) 70.37%,
    color-mix(in oklab, var(--accent-tertiary) 3.14%, transparent) 74.07%,
    color-mix(in oklab, var(--accent-tertiary) 2.04%, transparent) 77.78%,
    color-mix(in oklab, var(--accent-tertiary) 1.29%, transparent) 81.48%,
    color-mix(in oklab, var(--accent-tertiary) 0.79%, transparent) 85.19%,
    color-mix(in oklab, var(--accent-tertiary) 0.47%, transparent) 88.89%,
    color-mix(in oklab, var(--accent-tertiary) 0.27%, transparent) 92.59%,
    color-mix(in oklab, var(--accent-tertiary) 0.15%, transparent) 96.30%,
    color-mix(in oklab, var(--accent-tertiary) 0.08%, transparent) 100.00%
  );
}

.ambient-coord-grid {
  background-image:
    linear-gradient(to right, color-mix(in srgb, var(--accent-primary) 6%, transparent) 1px, transparent 1px),
    linear-gradient(to bottom, color-mix(in srgb, var(--accent-primary) 6%, transparent) 1px, transparent 1px);
  background-size: 56px 56px;
  mask-image: radial-gradient(ellipse 75% 65% at 50% 42%, #000 35%, transparent 100%);
  -webkit-mask-image: radial-gradient(ellipse 75% 65% at 50% 42%, #000 35%, transparent 100%);
}
</style>
