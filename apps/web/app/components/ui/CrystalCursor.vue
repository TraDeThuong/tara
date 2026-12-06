<script setup lang="ts">
type CursorState = 'default' | 'pointer' | 'text' | 'grab';

const rootRef = ref<HTMLElement | null>(null);
const coreNodeRef = ref<HTMLElement | null>(null);
const ringNodeRef = ref<HTMLElement | null>(null);

const TEXT_SELECTOR =
  'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="file"]):not([disabled]), textarea:not([disabled]), [contenteditable="true"], [data-cursor="text"]';

const GRAB_SELECTOR = '.cursor-grab, .cursor-grabbing, [data-cursor="grab"]';

const POINTER_SELECTOR =
  'a[href], button:not([disabled]), [role="button"]:not([aria-disabled="true"]), label[for], select:not([disabled]), summary, input[type="checkbox"]:not([disabled]), input[type="radio"]:not([disabled]), input[type="submit"]:not([disabled]), input[type="button"]:not([disabled]), [data-cursor="pointer"]';

let cleanupListeners: (() => void) | null = null;

function resolveCursorState(target: EventTarget | null): CursorState {
  if (!(target instanceof Element)) {
    return 'default';
  }
  if (target.closest(TEXT_SELECTOR)) {
    return 'text';
  }
  if (target.closest(GRAB_SELECTOR)) {
    return 'grab';
  }
  if (target.closest(POINTER_SELECTOR)) {
    return 'pointer';
  }
  return 'default';
}

onMounted(() => {
  if (!import.meta.client || typeof window === 'undefined') {
    return;
  }

  const finePointer = window.matchMedia('(pointer: fine) and (hover: hover)').matches;
  if (!finePointer || prefersReducedMotion()) {
    return;
  }

  const rootEl = rootRef.value;
  const coreEl = coreNodeRef.value;
  const ringEl = ringNodeRef.value;
  if (!rootEl || !coreEl || !ringEl) {
    return;
  }

  let enabled = false;
  let visible = false;
  let pressed = false;
  let state: CursorState = 'default';

  let targetX = -100;
  let targetY = -100;
  let ringX = -100;
  let ringY = -100;
  let rafId = 0;

  const setRootAttr = (name: string, value: string) => {
    if (rootEl.getAttribute(name) !== value) {
      rootEl.setAttribute(name, value);
    }
  };

  const applyCorePosition = (x: number, y: number) => {
    coreEl.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };

  const applyRingPosition = (x: number, y: number) => {
    ringEl.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };

  const tick = () => {
    const dx = targetX - ringX;
    const dy = targetY - ringY;
    const dist = Math.hypot(dx, dy);

    if (dist < 0.15) {
      ringX = targetX;
      ringY = targetY;
      applyRingPosition(ringX, ringY);
      rafId = 0;
      return;
    }

    ringX += dx * 0.22;
    ringY += dy * 0.22;
    applyRingPosition(ringX, ringY);
    rafId = window.requestAnimationFrame(tick);
  };

  const ensureLoop = () => {
    if (rafId === 0) {
      rafId = window.requestAnimationFrame(tick);
    }
  };

  const handlePointerMove = (event: PointerEvent) => {
    if (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen') {
      return;
    }

    if (!enabled) {
      enabled = true;
      document.documentElement.classList.add('tara-custom-cursor');
      ringX = event.clientX;
      ringY = event.clientY;
      applyRingPosition(ringX, ringY);
    }

    targetX = event.clientX;
    targetY = event.clientY;
    applyCorePosition(targetX, targetY);

    if (!visible) {
      visible = true;
      setRootAttr('data-visible', 'true');
    }

    const nextState = pressed && state === 'grab' ? 'grab' : resolveCursorState(event.target);
    if (nextState !== state) {
      state = nextState;
      setRootAttr('data-state', state);
    }

    ensureLoop();
  };

  const handlePointerDown = (event: PointerEvent) => {
    if (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen') {
      return;
    }
    pressed = true;
    setRootAttr('data-pressed', 'true');
    const nextState = resolveCursorState(event.target);
    if (nextState !== state) {
      state = nextState;
      setRootAttr('data-state', state);
    }
  };

  const handlePointerUp = () => {
    if (!pressed) return;
    pressed = false;
    setRootAttr('data-pressed', 'false');
  };

  const handleHide = () => {
    if (!visible) return;
    visible = false;
    pressed = false;
    setRootAttr('data-visible', 'false');
    setRootAttr('data-pressed', 'false');
  };

  window.addEventListener('pointermove', handlePointerMove, { capture: true, passive: true });
  window.addEventListener('pointerdown', handlePointerDown, { capture: true, passive: true });
  window.addEventListener('pointerup', handlePointerUp, { capture: true, passive: true });
  window.addEventListener('pointercancel', handlePointerUp, { capture: true, passive: true });
  window.addEventListener('blur', handleHide);
  document.addEventListener('mouseleave', handleHide);

  cleanupListeners = () => {
    if (rafId !== 0) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    document.documentElement.classList.remove('tara-custom-cursor');
    window.removeEventListener('pointermove', handlePointerMove, true);
    window.removeEventListener('pointerdown', handlePointerDown, true);
    window.removeEventListener('pointerup', handlePointerUp, true);
    window.removeEventListener('pointercancel', handlePointerUp, true);
    window.removeEventListener('blur', handleHide);
    document.removeEventListener('mouseleave', handleHide);
  };
});

onUnmounted(() => {
  cleanupListeners?.();
  cleanupListeners = null;
});
</script>

<template>
  <div
    ref="rootRef"
    aria-hidden="true"
    data-visible="false"
    data-state="default"
    data-pressed="false"
    class="tara-crystal-cursor pointer-events-none fixed inset-0 z-[9999] overflow-hidden select-none print:hidden"
  >
    <!-- Smooth Trailing Outer Ring / Frame -->
    <div ref="ringNodeRef" class="tara-cursor-ring-node">
      <div class="tara-cursor-ring">
        <span class="tara-cursor-tick tara-cursor-tick--top" />
        <span class="tara-cursor-tick tara-cursor-tick--bottom" />
      </div>
    </div>

    <!-- Zero-Latency Precision Core (Diamond / Pinpoint / Laser I-Beam) -->
    <div ref="coreNodeRef" class="tara-cursor-core-node">
      <div class="tara-cursor-core">
        <span class="tara-cursor-ibeam-cap tara-cursor-ibeam-cap--top" />
        <span class="tara-cursor-ibeam-cap tara-cursor-ibeam-cap--bottom" />
      </div>
    </div>
  </div>
</template>

<style>
.tara-crystal-cursor {
  opacity: 0;
  transition: opacity 0.2s ease;
}

.tara-crystal-cursor[data-visible='true'] {
  opacity: 1;
}

.tara-cursor-ring-node,
.tara-cursor-core-node {
  position: fixed;
  top: 0;
  left: 0;
  will-change: transform;
  pointer-events: none;
}

/* ============================================================================
 * Outer Optical Ring (Default / Pointer / Text / Grab)
 * ============================================================================ */
.tara-cursor-ring {
  position: relative;
  width: 30px;
  height: 30px;
  border-radius: 9999px;
  border: 1px solid rgba(2, 132, 199, 0.55);
  background: rgba(56, 189, 248, 0.04);
  box-shadow:
    0 0 14px -2px rgba(2, 132, 199, 0.22),
    inset 0 0 8px rgba(255, 255, 255, 0.35);
  transform: translate(-50%, -50%) rotate(0deg) scale(1);
  transition:
    width 0.22s cubic-bezier(0.22, 1, 0.36, 1),
    height 0.22s cubic-bezier(0.22, 1, 0.36, 1),
    border-radius 0.22s cubic-bezier(0.22, 1, 0.36, 1),
    border-color 0.2s ease,
    border-style 0.2s ease,
    background-color 0.2s ease,
    box-shadow 0.2s ease,
    opacity 0.2s ease,
    transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}

.tara-cursor-tick {
  position: absolute;
  left: 50%;
  width: 1px;
  height: 4px;
  background: rgba(2, 132, 199, 0.7);
  transform: translateX(-50%);
  transition: opacity 0.18s ease, background-color 0.2s ease;
}

.tara-cursor-tick--top {
  top: -2px;
}

.tara-cursor-tick--bottom {
  bottom: -2px;
}

/* ============================================================================
 * Zero-Latency Core (Default Crystal Diamond)
 * ============================================================================ */
.tara-cursor-core {
  position: relative;
  width: 7px;
  height: 7px;
  border-radius: 1.5px;
  background: linear-gradient(135deg, #0284c7 0%, #38bdf8 100%);
  border: 1px solid rgba(255, 255, 255, 0.92);
  box-shadow: 0 0 10px rgba(2, 132, 199, 0.55);
  transform: translate(-50%, -50%) rotate(45deg) scale(1);
  transition:
    width 0.18s cubic-bezier(0.22, 1, 0.36, 1),
    height 0.18s cubic-bezier(0.22, 1, 0.36, 1),
    border-radius 0.18s ease,
    background 0.18s ease,
    border-color 0.18s ease,
    box-shadow 0.18s ease,
    transform 0.18s cubic-bezier(0.22, 1, 0.36, 1);
}

.tara-cursor-ibeam-cap {
  position: absolute;
  left: 50%;
  width: 6px;
  height: 1.5px;
  border-radius: 9999px;
  background: #0369a1;
  opacity: 0;
  transform: translateX(-50%) scaleX(0.4);
  transition: opacity 0.16s ease, transform 0.18s ease, background-color 0.2s ease;
}

.tara-cursor-ibeam-cap--top {
  top: -1px;
}

.tara-cursor-ibeam-cap--bottom {
  bottom: -1px;
}

/* ============================================================================
 * State 1: Hover Button / Link (data-state="pointer")
 * ============================================================================ */
.tara-crystal-cursor[data-state='pointer'] .tara-cursor-ring {
  width: 44px;
  height: 44px;
  border-radius: 11px;
  border-color: rgba(2, 132, 199, 0.85);
  background: rgba(56, 189, 248, 0.12);
  box-shadow:
    0 0 22px rgba(56, 189, 248, 0.36),
    inset 0 0 12px rgba(255, 255, 255, 0.4);
  transform: translate(-50%, -50%) rotate(45deg) scale(1);
}

.tara-crystal-cursor[data-state='pointer'] .tara-cursor-core {
  width: 5px;
  height: 5px;
  border-radius: 9999px;
  background: #0284c7;
  transform: translate(-50%, -50%) rotate(0deg) scale(1);
}

.tara-crystal-cursor[data-state='pointer'] .tara-cursor-tick {
  opacity: 0;
}

/* ============================================================================
 * State 2: Hover Input / Textarea (data-state="text")
 * ============================================================================ */
.tara-crystal-cursor[data-state='text'] .tara-cursor-ring {
  width: 16px;
  height: 32px;
  border-radius: 6px;
  border-color: rgba(2, 132, 199, 0.42);
  background: rgba(56, 189, 248, 0.05);
  box-shadow: 0 0 12px rgba(56, 189, 248, 0.18);
  opacity: 0.65;
  transform: translate(-50%, -50%) rotate(0deg) scale(1);
}

.tara-crystal-cursor[data-state='text'] .tara-cursor-tick {
  opacity: 0;
}

.tara-crystal-cursor[data-state='text'] .tara-cursor-core {
  width: 2px;
  height: 20px;
  border-radius: 9999px;
  border-width: 0;
  background: #0369a1;
  box-shadow: 0 0 8px rgba(2, 132, 199, 0.5);
  transform: translate(-50%, -50%) rotate(0deg) scale(1);
}

.tara-crystal-cursor[data-state='text'] .tara-cursor-ibeam-cap {
  opacity: 1;
  transform: translateX(-50%) scaleX(1);
}

/* ============================================================================
 * State 3: Hover 3D Draggable Orb (data-state="grab")
 * ============================================================================ */
.tara-crystal-cursor[data-state='grab'] .tara-cursor-ring {
  width: 38px;
  height: 38px;
  border-style: dashed;
  border-color: rgba(2, 132, 199, 0.78);
  background: rgba(56, 189, 248, 0.08);
  animation: tara-cursor-spin 8s linear infinite;
}

.tara-crystal-cursor[data-state='grab'] .tara-cursor-core {
  width: 5px;
  height: 5px;
  border-radius: 9999px;
  transform: translate(-50%, -50%) rotate(0deg) scale(1);
}

.tara-crystal-cursor[data-state='grab'][data-pressed='true'] .tara-cursor-ring {
  width: 28px;
  height: 28px;
  border-style: solid;
  border-color: rgba(2, 132, 199, 0.95);
  animation-play-state: paused;
}

/* Tactile Press Compression */
.tara-crystal-cursor[data-pressed='true']:not([data-state='grab']) .tara-cursor-ring {
  transform: translate(-50%, -50%) rotate(45deg) scale(0.84);
}

.tara-crystal-cursor[data-pressed='true'][data-state='default'] .tara-cursor-ring {
  transform: translate(-50%, -50%) rotate(0deg) scale(0.84);
}

.tara-crystal-cursor[data-pressed='true'][data-state='text'] .tara-cursor-ring {
  transform: translate(-50%, -50%) rotate(0deg) scale(0.88);
}

.tara-crystal-cursor[data-pressed='true'] .tara-cursor-core {
  transform: translate(-50%, -50%) rotate(45deg) scale(0.82);
}

.tara-crystal-cursor[data-pressed='true'][data-state='pointer'] .tara-cursor-core,
.tara-crystal-cursor[data-pressed='true'][data-state='grab'] .tara-cursor-core,
.tara-crystal-cursor[data-pressed='true'][data-state='text'] .tara-cursor-core {
  transform: translate(-50%, -50%) rotate(0deg) scale(0.85);
}

/* ============================================================================
 * Cosmic Ice Dark Mode Palette
 * ============================================================================ */
html.dark .tara-cursor-ring {
  border-color: rgba(103, 232, 249, 0.58);
  background: rgba(56, 189, 248, 0.05);
  box-shadow:
    0 0 18px -2px rgba(56, 189, 248, 0.35),
    inset 0 0 10px rgba(103, 232, 249, 0.14);
}

html.dark .tara-cursor-tick {
  background: rgba(103, 232, 249, 0.85);
}

html.dark .tara-cursor-core {
  background: linear-gradient(135deg, #f0f9ff 0%, #38bdf8 100%);
  border-color: rgba(255, 255, 255, 0.95);
  box-shadow: 0 0 12px rgba(103, 232, 249, 0.85);
}

html.dark .tara-crystal-cursor[data-state='pointer'] .tara-cursor-ring {
  border-color: rgba(103, 232, 249, 0.92);
  background: rgba(56, 189, 248, 0.14);
  box-shadow:
    0 0 26px rgba(56, 189, 248, 0.55),
    inset 0 0 14px rgba(103, 232, 249, 0.25);
}

html.dark .tara-crystal-cursor[data-state='pointer'] .tara-cursor-core {
  background: #f0f9ff;
  box-shadow: 0 0 12px rgba(224, 242, 254, 0.95);
}

html.dark .tara-crystal-cursor[data-state='text'] .tara-cursor-ring {
  border-color: rgba(103, 232, 249, 0.45);
  background: rgba(56, 189, 248, 0.06);
  box-shadow: 0 0 14px rgba(56, 189, 248, 0.24);
}

html.dark .tara-crystal-cursor[data-state='text'] .tara-cursor-core {
  background: #67e8f9;
  box-shadow: 0 0 10px rgba(103, 232, 249, 0.85);
}

html.dark .tara-cursor-ibeam-cap {
  background: #67e8f9;
}

html.dark .tara-crystal-cursor[data-state='grab'] .tara-cursor-ring {
  border-color: rgba(103, 232, 249, 0.85);
  background: rgba(56, 189, 248, 0.09);
}

@keyframes tara-cursor-spin {
  to {
    transform: translate(-50%, -50%) rotate(360deg) scale(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .tara-crystal-cursor {
    display: none !important;
  }
}
</style>
