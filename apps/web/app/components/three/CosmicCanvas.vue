<script setup lang="ts">
import type { ThreeModule, ThreeSceneContext, ThreeSceneHandle } from './types';

const props = withDefaults(
  defineProps<{
    setup: (ctx: ThreeSceneContext) => ThreeSceneHandle;
    ariaLabel?: string;
    aspectClass?: string;
  }>(),
  {
    ariaLabel: 'Interactive 3D crystalline visualization',
    aspectClass: 'h-[320px] sm:h-[380px] lg:h-[420px]',
  },
);

const containerRef = ref<HTMLElement | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);
const showFallback = ref(false);

let initialized = false;
let unmounted = false;
let cleanupFn: (() => void) | null = null;

function disposeSceneResources(THREE: ThreeModule, scene: InstanceType<ThreeModule['Scene']>) {
  scene.traverse((obj) => {
    const mesh = obj as {
      geometry?: { dispose: () => void };
      material?: { dispose: () => void } | Array<{ dispose: () => void }>;
    };
    if (mesh.geometry && typeof mesh.geometry.dispose === 'function') {
      mesh.geometry.dispose();
    }
    if (Array.isArray(mesh.material)) {
      for (const mat of mesh.material) {
        mat?.dispose?.();
      }
    } else if (mesh.material && typeof mesh.material.dispose === 'function') {
      mesh.material.dispose();
    }
  });
}

async function initScene(container: HTMLElement, canvas: HTMLCanvasElement) {
  if (initialized || unmounted) {
    return;
  }
  initialized = true;

  if (prefersReducedMotion()) {
    showFallback.value = true;
    return;
  }

  let disposed = false;
  let rafId = 0;
  let isVisible = true;
  let isTabActive = !document.hidden;

  try {
    const THREE = await import('three');
    if (disposed || unmounted) {
      return;
    }

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    const isCompact = window.innerWidth < 768;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0, 5.4);

    const handle = props.setup({
      THREE,
      canvas,
      container,
      renderer,
      scene,
      camera,
      isCompact,
    });

    const clock = new THREE.Clock();

    const tick = () => {
      if (disposed || unmounted || !isVisible || !isTabActive) {
        rafId = 0;
        return;
      }

      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      handle.update(elapsed, delta);
      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (!disposed && !unmounted && isVisible && isTabActive && rafId === 0) {
        clock.getDelta();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const stopLoop = () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || disposed || unmounted) {
        return;
      }
      const nextWidth = Math.max(entry.contentRect.width, 1);
      const nextHeight = Math.max(entry.contentRect.height, 1);
      camera.aspect = nextWidth / nextHeight;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(nextWidth, nextHeight, false);
      handle.resize?.(nextWidth, nextHeight);
    });
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        isVisible = Boolean(entry?.isIntersecting);
        if (isVisible) {
          startLoop();
        } else {
          stopLoop();
        }
      },
      { threshold: 0.05 },
    );
    intersectionObserver.observe(container);

    const handleVisibilityChange = () => {
      isTabActive = !document.hidden;
      if (isTabActive) {
        startLoop();
      } else {
        stopLoop();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    startLoop();

    cleanupFn = () => {
      disposed = true;
      stopLoop();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      handle.dispose?.();
      disposeSceneResources(THREE, scene);
      renderer.dispose();
    };
  } catch {
    showFallback.value = true;
  }
}

watch(
  [containerRef, canvasRef],
  ([container, canvas]) => {
    if (!import.meta.client || !container || !canvas || initialized || unmounted) {
      return;
    }
    void initScene(container, canvas);
  },
  { flush: 'post', immediate: true },
);

onUnmounted(() => {
  unmounted = true;
  cleanupFn?.();
  cleanupFn = null;
});
</script>

<template>
  <div class="relative w-full select-none" :class="aspectClass">
    <ClientOnly>
      <div
        v-show="!showFallback"
        ref="containerRef"
        class="h-full w-full"
        role="img"
        :aria-label="ariaLabel"
      >
        <canvas ref="canvasRef" class="block h-full w-full" />
      </div>

      <div
        v-if="showFallback"
        class="flex h-full w-full items-center justify-center"
        aria-hidden="true"
      >
        <div class="relative flex h-56 w-56 items-center justify-center">
          <div class="absolute inset-0 rounded-full border border-(--glass-border-accent) bg-(--accent-glow) blur-2xl" />
          <div class="absolute inset-3 rounded-full border border-(--glass-border)" />
          <div class="glass-panel relative h-32 w-32 rotate-45 rounded-3xl" />
        </div>
      </div>

      <template #fallback>
        <div
          class="flex h-full w-full items-center justify-center"
          aria-hidden="true"
        >
          <div class="relative flex h-56 w-56 items-center justify-center">
            <div class="absolute inset-0 rounded-full border border-(--glass-border-accent) bg-(--accent-glow) blur-2xl" />
            <div class="absolute inset-3 rounded-full border border-(--glass-border)" />
            <div class="glass-panel relative h-32 w-32 rotate-45 rounded-3xl" />
          </div>
        </div>
      </template>
    </ClientOnly>
  </div>
</template>
