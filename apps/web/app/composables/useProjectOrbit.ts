import gsap from 'gsap';
import type { Ref } from 'vue';
import {
  ORBIT_CYCLE_SECONDS,
  mod,
  orbitCardPose,
  orbitStepDeg,
  shortestDelta,
  type OrbitMode,
} from '~/utils/project-orbit';

export interface ProjectOrbitOptions {
  rigEl: Ref<HTMLElement | null>;
  count: () => number;
  mode: () => OrbitMode;
  activeIndex: () => number;
  /** Auto-cycle is held (the visitor is reading the detail panel). */
  paused: () => boolean;
  /** The 10s progress arc completed: advance to the next project. */
  onAdvance: () => void;
}

/**
 * Ring layers and how they follow the card rotation (`follow` × card step) plus an
 * idle drift in deg/s. Alternating signs make neighbouring rings counter-rotate like gears.
 */
const LAYERS: Record<string, { follow: number; drift: number }> = {
  dots: { follow: -1, drift: -2.4 },
  teeth: { follow: 0.8, drift: 1.6 },
  bars: { follow: -0.45, drift: -0.9 },
  outer: { follow: 1.35, drift: 3.2 },
};

/**
 * Drives the Projects orbit: one continuous `position` (the active index, fractional
 * mid-rotation) is tweened by GSAP and every frame derives card poses and ring angles
 * from it. Also owns the 10s auto-cycle, shown as the progress arc on the rig.
 */
export function useProjectOrbit(options: ProjectOrbitOptions) {
  const reducedMotion = ref(false);

  const state = { position: options.activeIndex(), target: options.activeIndex(), idle: 0 };

  let cards: HTMLElement[] = [];
  let layers: Array<{ el: HTMLElement; follow: number; drift: number }> = [];
  let progressEl: SVGPathElement | null = null;
  let reticleEl: SVGGElement | null = null;

  let rotation: gsap.core.Timeline | null = null;
  let cycle: gsap.core.Tween | null = null;
  let visible = false;
  let tickerOn = false;
  let observer: IntersectionObserver | null = null;

  function collectNodes() {
    const rig = options.rigEl.value;
    if (!rig) return;
    cards = Array.from(rig.querySelectorAll<HTMLElement>('[data-orbit-card]'));
    layers = Array.from(rig.querySelectorAll<HTMLElement>('[data-orbit-layer]')).flatMap((el) => {
      const config = LAYERS[el.dataset.orbitLayer ?? ''];
      return config ? [{ el, ...config }] : [];
    });
    progressEl = rig.querySelector<SVGPathElement>('[data-orbit-progress]');
    reticleEl = rig.querySelector<SVGGElement>('[data-orbit-reticle]');
  }

  /** Card poses depend only on `position`; the idle ticker only turns the ring layers. */
  let renderedPosition = Number.NaN;

  function render(force = false) {
    const count = options.count();
    const mode = options.mode();
    if (count === 0) return;
    const step = orbitStepDeg(mode, count);

    if (force || state.position !== renderedPosition) {
      renderedPosition = state.position;
      renderCards(count, mode);
    }

    for (const layer of layers) {
      const angle = state.position * step * layer.follow + state.idle * layer.drift;
      layer.el.style.transform = `rotate(${angle.toFixed(3)}deg)`;
    }
  }

  function renderCards(count: number, mode: OrbitMode) {
    cards.forEach((card, index) => {
      const pose = orbitCardPose(index, state.position, count, mode);
      card.style.transform = pose.transform;
      card.style.opacity = String(pose.opacity);
      card.style.zIndex = String(pose.zIndex);
      card.style.visibility = pose.hidden ? 'hidden' : '';
      card.style.setProperty('--f', String(pose.focus));
    });
  }

  function tick(_time: number, deltaMs: number) {
    state.idle += Math.min(deltaMs, 64) / 1000;
    render();
  }

  function setTicker(on: boolean) {
    if (on === tickerOn || reducedMotion.value) return;
    tickerOn = on;
    if (on) gsap.ticker.add(tick);
    else gsap.ticker.remove(tick);
  }

  /* --- Auto-cycle (the progress arc *is* the timer) ------------------------------ */

  function canCycle() {
    return visible && !reducedMotion.value && !options.paused() && options.count() > 1;
  }

  function restartCycle() {
    cycle?.kill();
    cycle = null;
    if (!progressEl) return;
    gsap.set(progressEl, { strokeDashoffset: 1 });
    if (!canCycle()) return;
    cycle = gsap.to(progressEl, {
      strokeDashoffset: 0,
      duration: ORBIT_CYCLE_SECONDS,
      ease: 'none',
      onComplete: () => options.onAdvance(),
    });
  }

  function haltCycle() {
    cycle?.kill();
    cycle = null;
    if (progressEl) {
      cycle = gsap.to(progressEl, { strokeDashoffset: 1, duration: 0.4, ease: 'power2.out' });
    }
  }

  /* --- Rotation ------------------------------------------------------------------ */

  function rotateTo(index: number) {
    const count = options.count();
    if (count === 0) return;
    const delta = shortestDelta(mod(Math.round(state.target), count), index, count);
    if (delta === 0) return;
    state.target += delta;

    rotation?.kill();
    if (reducedMotion.value) {
      state.position = state.target;
      render();
      return;
    }

    const direction = Math.sign(delta);
    const distance = Math.abs(delta);
    rotation = gsap
      .timeline()
      // Gear wind-up: a short kick backwards, then a fast turn that overshoots and settles.
      .to(state, { position: state.position - direction * 0.07, duration: 0.14, ease: 'power2.out' })
      .to(state, {
        position: state.target,
        duration: Math.min(1.5, 0.78 + distance * 0.12),
        ease: 'back.out(1.6)',
      });

    if (reticleEl) {
      rotation.fromTo(
        reticleEl,
        { scale: 1.08, opacity: 0.4 },
        { scale: 1, opacity: 1, duration: 0.45, ease: 'power3.out', svgOrigin: '300 300' },
        '-=0.45',
      );
    }
  }

  /** Re-seat instantly (list or layout changed). */
  function snapTo(index: number) {
    rotation?.kill();
    state.position = index;
    state.target = index;
    render();
  }

  watch(options.activeIndex, (index) => {
    rotateTo(index);
    restartCycle();
  });

  watch(options.paused, (paused) => {
    if (paused) haltCycle();
    else restartCycle();
  });

  watch(
    () => [options.count(), options.mode()] as const,
    () => {
      collectNodes();
      renderedPosition = Number.NaN;
      snapTo(options.activeIndex());
      restartCycle();
    },
    { flush: 'post' },
  );

  onMounted(() => {
    reducedMotion.value = prefersReducedMotion();
    collectNodes();
    render(true);

    const rig = options.rigEl.value;
    if (!rig || typeof IntersectionObserver === 'undefined') {
      visible = true;
      setTicker(true);
      restartCycle();
      return;
    }
    observer = new IntersectionObserver((entries) => {
      const isVisible = entries.some((entry) => entry.isIntersecting);
      if (isVisible === visible) return;
      visible = isVisible;
      setTicker(isVisible);
      if (isVisible) restartCycle();
      else {
        cycle?.kill();
        cycle = null;
      }
    }, { threshold: 0.35 });
    observer.observe(rig);
  });

  onUnmounted(() => {
    observer?.disconnect();
    setTicker(false);
    rotation?.kill();
    cycle?.kill();
  });

  return { reducedMotion };
}
