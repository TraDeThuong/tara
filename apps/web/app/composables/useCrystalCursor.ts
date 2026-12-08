type CursorState = 'default' | 'pointer' | 'text' | 'grab';

const TEXT_SELECTOR =
  'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="file"]):not([disabled]), textarea:not([disabled]), [contenteditable="true"], [data-cursor="text"]';

const GRAB_SELECTOR = '.cursor-grab, .cursor-grabbing, [data-cursor="grab"]';

const POINTER_SELECTOR =
  'a[href], button:not([disabled]), [role="button"]:not([aria-disabled="true"]), label[for], select:not([disabled]), summary, input[type="checkbox"]:not([disabled]), input[type="radio"]:not([disabled]), input[type="submit"]:not([disabled]), input[type="button"]:not([disabled]), [data-cursor="pointer"]';

/**
 * Pointer tracking for the custom crystal cursor: moves the core instantly, eases the ring,
 * and writes `data-state` / `data-visible` / `data-pressed` on the root for CSS to style.
 * Disabled on touch devices and with prefers-reduced-motion.
 */
export function useCrystalCursor() {
  const rootRef = ref<HTMLElement | null>(null);
  const coreNodeRef = ref<HTMLElement | null>(null);
  const ringNodeRef = ref<HTMLElement | null>(null);

  let cleanupListeners: (() => void) | null = null;
  let isComponentUnmounted = false;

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

  onMounted(async () => {
    isComponentUnmounted = false;
    if (!import.meta.client || typeof window === 'undefined') {
      return;
    }

    const finePointer = window.matchMedia('(pointer: fine) and (hover: hover)').matches;
    if (!finePointer || prefersReducedMotion()) {
      return;
    }

    await nextTick();
    if (isComponentUnmounted) {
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
    isComponentUnmounted = true;
    cleanupListeners?.();
    cleanupListeners = null;
  });

  return { rootRef, coreNodeRef, ringNodeRef };
}
