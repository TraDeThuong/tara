import * as THREE from 'three';
import { CSS3DObject, CSS3DRenderer } from 'three/examples/jsm/renderers/CSS3DRenderer.js';
import gsap from 'gsap';
import {
  createCurvedHudFrame,
  createHudStarfield,
  disposeSceneResources,
} from '~/components/public/skills/hudGeometry';
import type { HudRole } from '~/components/public/skills/types';

export interface HudLayout {
  roles: HudRole[];
  shift: number;
}

export interface HudSceneRefs {
  stageEl: Ref<HTMLElement | null>;
  slotEls: Ref<HTMLElement | null>[];
  consoleEl: Ref<HTMLElement | null>;
  /** Layout to snap to once the scene is mounted. */
  initialLayout: () => HudLayout;
}

const FOV_DEG = 42;
const REFERENCE_WIDTH = 1140;
const REFERENCE_HEIGHT = 545;
const TILT_EPSILON = 0.00035;

/** Screens sit on a ring: radius and angles reproduce the original side-slot placement. */
const RING_RADIUS = 920;
const SIDE_THETA = 0.46;
const OFFSTAGE_THETA = 0.92;
const SIDE_SCALE = 0.72;
/** The focused screen is slightly enlarged so it stands out from the side previews. */
const CENTER_SCALE = 1.2;
const SCREEN_W = 470;
const SCREEN_H = 292;
const CENTER_Y = 75;
/** Console deck: compact and set well below the screens for a clear gap. */
const CONSOLE_Y = -173;
const CONSOLE_SCALE = 0.82;
const CONSOLE_Z = 68;
const SIDE_Y_LIFT = 4;

/** Rotation timeline (seconds): shrink → travel along the ring → grow. Total ≈ 0.56s. */
const SHRINK = 0.16;
const TRAVEL_AT = 0.1;
const TRAVEL = 0.32;
const GROW_AT = 0.36;
const GROW = 0.2;

/** In-place refresh (console / tier filter): fade out → swap content → fade in. */
const REFRESH_OUT = 0.12;
const REFRESH_IN = 0.24;

/** Speed-up applied to the running animation when the user queues another one. */
const RUSH_TIME_SCALE = 3;

interface SlotState {
  theta: number;
  scale: number;
  /** 1 = focus layer visible, 0 = preview layer visible. */
  focus: number;
  /** Whole slot visibility (DOM + WebGL frame). */
  opacity: number;
  /** Focus-layer content visibility, used by in-place refresh. */
  content: number;
}

interface SlotRig {
  el: HTMLElement;
  focusLayer: HTMLElement | null;
  previewLayer: HTMLElement | null;
  css: CSS3DObject;
  frame: THREE.Group;
  materials: Array<{ material: THREE.Material; base: number }>;
  state: SlotState;
  /** Last values written to the DOM, so idle frames cause no style writes. */
  written: { opacity: number; focus: number; glow: number; preview: number; contentY: number };
}

function thetaOf(role: HudRole): number {
  if (role === 'left') return -SIDE_THETA;
  if (role === 'right') return SIDE_THETA;
  return 0;
}

function restState(role: HudRole, previous: SlotState): SlotState {
  if (role === 'hidden') {
    return {
      theta: (Math.sign(previous.theta) || 1) * OFFSTAGE_THETA,
      scale: SIDE_SCALE,
      focus: 0,
      opacity: 0,
      content: 1,
    };
  }
  const isCenter = role === 'center';
  return {
    theta: thetaOf(role),
    scale: isCenter ? CENTER_SCALE : SIDE_SCALE,
    focus: isCenter ? 1 : 0,
    opacity: 1,
    content: 1,
  };
}

/**
 * Manages an on-demand Three.js WebGL + CSS3D spatial HUD rig with three recycled screens.
 * Renders only while animating or tilting (0% idle CPU/GPU). Every animated value is a plain
 * number tweened by GSAP and applied once per frame: transforms through CSS3D matrices and
 * opacity on compositor-friendly layers, so no layout work happens during motion.
 */
export function useSkillsHudScene(refs: HudSceneRefs) {
  let scene: THREE.Scene | null = null;
  let cssScene: THREE.Scene | null = null;
  let camera: THREE.PerspectiveCamera | null = null;
  let webglRenderer: THREE.WebGLRenderer | null = null;
  let cssRenderer: CSS3DRenderer | null = null;
  let rigGroup: THREE.Group | null = null;
  let cssRigGroup: THREE.Group | null = null;
  let starfield: THREE.Points | null = null;
  let rigs: SlotRig[] = [];
  const layoutState = { shift: 0 };

  let rafId = 0;
  let isLoopRunning = false;
  let needsSingleRender = false;
  let activeAnimationCount = 0;
  let isInViewport = true;
  let isReady = false;
  let reducedMotion = false;

  let activeTimeline: gsap.core.Timeline | null = null;
  let rushing = false;

  let resizeObserver: ResizeObserver | null = null;
  let intersectionObserver: IntersectionObserver | null = null;
  let cachedBounds = { left: 0, top: 0, width: 1, height: 1 };

  let targetTiltX = 0;
  let targetTiltY = 0;

  function applySlot(rig: SlotRig) {
    const { theta, scale, focus, opacity, content } = rig.state;
    const x = layoutState.shift + RING_RADIUS * Math.sin(theta);
    const y = CENTER_Y + SIDE_Y_LIFT * Math.min(1, Math.abs(theta) / SIDE_THETA);
    const z = RING_RADIUS * (Math.cos(theta) - 1);

    for (const obj of [rig.css, rig.frame]) {
      obj.position.set(x, y, z);
      obj.rotation.set(0, -theta, 0);
      obj.scale.setScalar(scale);
    }

    rig.frame.visible = opacity > 0.01;
    for (const entry of rig.materials) {
      entry.material.opacity = entry.base * opacity;
    }

    const written = rig.written;
    if (written.opacity !== opacity) {
      rig.el.style.opacity = String(opacity);
      rig.el.style.visibility = opacity < 0.01 ? 'hidden' : '';
      written.opacity = opacity;
    }
    const focusOpacity = focus * content;
    if (rig.focusLayer && written.focus !== focusOpacity) {
      rig.focusLayer.style.opacity = String(focusOpacity);
      written.focus = focusOpacity;
    }
    const contentY = (1 - content) * 6;
    if (rig.focusLayer && written.contentY !== contentY) {
      rig.focusLayer.style.transform = contentY === 0 ? '' : `translate3d(0, ${contentY}px, 0)`;
      written.contentY = contentY;
    }
    // `--hud-focus` drives the focused screen's glowing frame, crossfading with the rotation.
    if (written.glow !== focus) {
      rig.el.style.setProperty('--hud-focus', String(focus));
      written.glow = focus;
    }
    const previewOpacity = 1 - focus;
    if (rig.previewLayer && written.preview !== previewOpacity) {
      rig.previewLayer.style.opacity = String(previewOpacity);
      written.preview = previewOpacity;
    }
  }

  function renderFrame() {
    if (!scene || !cssScene || !camera || !cssRenderer || !rigGroup || !cssRigGroup || !isInViewport) {
      isLoopRunning = false;
      return;
    }

    const lerpFactor = reducedMotion ? 1 : 0.1;
    const dx = targetTiltX - rigGroup.rotation.x;
    const dy = targetTiltY - rigGroup.rotation.y;
    const hasTiltMotion = Math.abs(dx) > TILT_EPSILON || Math.abs(dy) > TILT_EPSILON;

    if (hasTiltMotion) {
      rigGroup.rotation.x += dx * lerpFactor;
      rigGroup.rotation.y += dy * lerpFactor;
    } else {
      rigGroup.rotation.x = targetTiltX;
      rigGroup.rotation.y = targetTiltY;
    }
    cssRigGroup.rotation.copy(rigGroup.rotation);

    if (starfield) {
      starfield.rotation.y = rigGroup.rotation.y * -0.45;
      starfield.rotation.x = rigGroup.rotation.x * -0.35;
    }

    for (const rig of rigs) applySlot(rig);

    webglRenderer?.render(scene, camera);
    cssRenderer.render(cssScene, camera);
    needsSingleRender = false;

    if (hasTiltMotion || activeAnimationCount > 0 || needsSingleRender) {
      rafId = requestAnimationFrame(renderFrame);
    } else {
      isLoopRunning = false;
    }
  }

  function requestRender() {
    needsSingleRender = true;
    if (!isLoopRunning && isInViewport && isReady) {
      isLoopRunning = true;
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  /** Runs a timeline while keeping the render loop alive, then hands control back. */
  function play(timeline: gsap.core.Timeline, onDone: () => void) {
    activeTimeline = timeline;
    activeAnimationCount += 1;
    if (rushing) timeline.timeScale(RUSH_TIME_SCALE);
    timeline.eventCallback('onComplete', () => {
      activeAnimationCount = Math.max(0, activeAnimationCount - 1);
      if (activeTimeline === timeline) activeTimeline = null;
      requestRender();
      onDone();
    });
    requestRender();
  }

  function canAnimate() {
    return isReady && !reducedMotion && rigs.length > 0;
  }

  /** Instantly places every slot at the rest pose of its role. */
  function snap(layout: HudLayout) {
    layoutState.shift = layout.shift;
    rigs.forEach((rig, i) => {
      Object.assign(rig.state, restState(layout.roles[i] ?? 'hidden', rig.state));
    });
    requestRender();
  }

  /**
   * Ring rotation. Slots moving one step in `thetaDir` travel along the arc; the slot that
   * would have to cross the whole ring instead exits outward, gets new content via
   * `onRecycle` while invisible, and re-enters from the opposite side.
   */
  function rotate(
    from: HudRole[],
    to: HudRole[],
    thetaDir: 1 | -1,
    shift: number,
    onRecycle: (slot: number) => void,
    onDone: () => void,
  ) {
    rushing = false;
    if (!canAnimate()) {
      from.forEach((role, i) => {
        if (role !== 'hidden' && to[i] !== 'hidden' && Math.sign(thetaOf(to[i]!) - thetaOf(role)) === -thetaDir) {
          onRecycle(i);
        }
      });
      snap({ roles: to, shift });
      onDone();
      return;
    }

    const timeline = gsap.timeline();
    rigs.forEach((rig, i) => {
      const fromRole = from[i] ?? 'hidden';
      const toRole = to[i] ?? 'hidden';
      if (fromRole === 'hidden' && toRole === 'hidden') return;
      const state = rig.state;

      if (fromRole === 'center') {
        timeline.to(state, { scale: SIDE_SCALE, focus: 0, duration: SHRINK, ease: 'power2.inOut' }, 0);
      }

      const targetTheta = thetaOf(toRole);
      if (Math.sign(targetTheta - thetaOf(fromRole)) === thetaDir) {
        timeline.to(state, { theta: targetTheta, duration: TRAVEL, ease: 'power2.inOut' }, TRAVEL_AT);
      } else {
        const swapAt = TRAVEL_AT + TRAVEL * 0.5;
        timeline.to(
          state,
          { theta: thetaDir * OFFSTAGE_THETA, opacity: 0, duration: TRAVEL * 0.5, ease: 'power1.in' },
          TRAVEL_AT,
        );
        timeline.call(() => onRecycle(i), undefined, swapAt);
        timeline.set(state, { theta: -thetaDir * OFFSTAGE_THETA }, swapAt);
        timeline.to(
          state,
          { theta: targetTheta, opacity: 1, duration: TRAVEL * 0.6, ease: 'power2.out' },
          swapAt,
        );
      }

      if (toRole === 'center') {
        timeline.to(state, { scale: CENTER_SCALE, focus: 1, duration: GROW, ease: 'power2.out' }, GROW_AT);
      }
    });
    timeline.to(layoutState, { shift, duration: TRAVEL, ease: 'power2.inOut' }, TRAVEL_AT);

    play(timeline, onDone);
  }

  /**
   * In-place content refresh for the centered slot (console jump / tier filter):
   * content fades out, `onSwap` replaces it, then it fades back in with a scan sweep
   * and a short chip stagger. Side slots fade out and back with their new content.
   */
  function refresh(layout: HudLayout, centerSlot: number, onSwap: () => void, onDone: () => void) {
    rushing = false;
    if (!canAnimate()) {
      onSwap();
      snap(layout);
      onDone();
      return;
    }

    const fadeOut = gsap.timeline();
    rigs.forEach((rig, i) => {
      const vars = i === centerSlot ? { content: 0 } : { opacity: 0 };
      fadeOut.to(rig.state, { ...vars, duration: REFRESH_OUT, ease: 'power1.in' }, 0);
    });

    play(fadeOut, () => {
      onSwap();
      // Wait for Vue to patch the new content before targeting its chips.
      void nextTick(() => {
        rigs.forEach((rig, i) => {
          if (i === centerSlot) return;
          const rest = restState(layout.roles[i] ?? 'hidden', rig.state);
          rig.state.theta = rest.theta;
          rig.state.scale = rest.scale;
          rig.state.focus = rest.focus;
        });

        const fadeIn = gsap.timeline();
        rigs.forEach((rig, i) => {
          if (i === centerSlot) {
            fadeIn.to(rig.state, { content: 1, duration: REFRESH_IN, ease: 'power2.out' }, 0);
          } else if (layout.roles[i] !== 'hidden') {
            fadeIn.to(rig.state, { opacity: 1, duration: REFRESH_IN, ease: 'power2.out' }, 0.04);
          }
        });
        fadeIn.to(layoutState, { shift: layout.shift, duration: REFRESH_IN + 0.1, ease: 'power2.inOut' }, 0);

        const centerEl = rigs[centerSlot]?.el;
        const scan = centerEl?.querySelector<HTMLElement>('[data-scan]');
        if (scan) {
          fadeIn.fromTo(
            scan,
            { y: 0, opacity: 0.9 },
            { y: SCREEN_H + 32, opacity: 0, duration: 0.34, ease: 'power1.inOut', clearProps: 'transform' },
            0,
          );
        }
        const chips = Array.from(centerEl?.querySelector('[data-chips]')?.children ?? []);
        if (chips.length > 0) {
          fadeIn.fromTo(
            chips,
            { opacity: 0, y: 4 },
            {
              opacity: 1,
              y: 0,
              duration: 0.2,
              ease: 'power2.out',
              stagger: Math.min(0.02, 0.18 / chips.length),
              clearProps: 'opacity,transform',
            },
            0.02,
          );
        }

        play(fadeIn, onDone);
      });
    });
  }

  /** Speeds up the running animation so a queued one starts sooner. */
  function rush() {
    rushing = true;
    activeTimeline?.timeScale(RUSH_TIME_SCALE);
  }

  function refreshCachedBounds() {
    const container = refs.stageEl.value;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    cachedBounds = {
      left: rect.left,
      top: rect.top,
      width: Math.max(rect.width, 1),
      height: Math.max(rect.height, 1),
    };
  }

  function updateViewportSize() {
    const container = refs.stageEl.value;
    if (!container || !camera || !cssRenderer) return;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);
    refreshCachedBounds();

    camera.aspect = width / height;
    const halfFovRad = (FOV_DEG * Math.PI) / 360;
    const baseZ = (height / 2) / Math.tan(halfFovRad);
    const fitScale = Math.min(1, width / REFERENCE_WIDTH, height / REFERENCE_HEIGHT);
    camera.position.z = baseZ / Math.max(fitScale, 0.42);
    camera.updateProjectionMatrix();

    webglRenderer?.setSize(width, height);
    cssRenderer.setSize(width, height);
    requestRender();
  }

  function handlePointerEnter() {
    refreshCachedBounds();
  }

  function handlePointerMove(event: PointerEvent) {
    if (reducedMotion || !isInViewport) return;
    const nx = ((event.clientX - cachedBounds.left) / cachedBounds.width) * 2 - 1;
    const ny = ((event.clientY - cachedBounds.top) / cachedBounds.height) * 2 - 1;
    targetTiltY = Math.max(-1, Math.min(1, nx)) * 0.042;
    targetTiltX = Math.max(-1, Math.min(1, -ny)) * 0.028;
    requestRender();
  }

  function handlePointerLeave() {
    targetTiltX = 0;
    targetTiltY = 0;
    requestRender();
  }

  function createSlotRig(el: HTMLElement): SlotRig {
    const frame = createCurvedHudFrame(SCREEN_W + 2, SCREEN_H + 2, 24, 0x38bdf8);
    const materials: SlotRig['materials'] = [];
    frame.traverse((obj) => {
      const material = (obj as THREE.Mesh).material as THREE.Material | undefined;
      if (material && !Array.isArray(material)) {
        materials.push({ material, base: material.opacity });
      }
    });
    return {
      el,
      focusLayer: el.querySelector<HTMLElement>('[data-layer="focus"]'),
      previewLayer: el.querySelector<HTMLElement>('[data-layer="preview"]'),
      css: new CSS3DObject(el),
      frame,
      materials,
      state: { theta: 0, scale: CENTER_SCALE, focus: 1, opacity: 1, content: 1 },
      written: { opacity: -1, focus: -1, glow: -1, preview: -1, contentY: -1 },
    };
  }

  function initScene() {
    const container = refs.stageEl.value;
    const consoleEl = refs.consoleEl.value;
    const slotEls = refs.slotEls.map((slotRef) => slotRef.value);

    if (!container || !consoleEl || slotEls.some((el) => !el)) return;

    reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    scene = new THREE.Scene();
    cssScene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(FOV_DEG, 1, 10, 4000);

    rigGroup = new THREE.Group();
    cssRigGroup = new THREE.Group();
    scene.add(rigGroup);
    cssScene.add(cssRigGroup);

    try {
      webglRenderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
        stencil: false,
        depth: false,
      });
      webglRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      webglRenderer.domElement.className = 'pointer-events-none absolute inset-0 h-full w-full';
      container.prepend(webglRenderer.domElement);

      starfield = createHudStarfield(72, 0x38bdf8);
      scene.add(starfield);
    } catch {
      webglRenderer = null;
    }

    cssRenderer = new CSS3DRenderer();
    cssRenderer.domElement.className = 'pointer-events-none absolute inset-0 h-full w-full overflow-hidden';
    container.appendChild(cssRenderer.domElement);

    rigs = slotEls.map((el) => createSlotRig(el as HTMLElement));
    for (const rig of rigs) {
      rigGroup.add(rig.frame);
      cssRigGroup.add(rig.css);
    }

    const consoleFrame = createCurvedHudFrame(696, 114, 16, 0x818cf8);
    consoleFrame.position.set(0, CONSOLE_Y, CONSOLE_Z);
    consoleFrame.rotation.set(-0.92, 0, 0);
    consoleFrame.scale.setScalar(CONSOLE_SCALE);
    rigGroup.add(consoleFrame);

    const consoleCssObj = new CSS3DObject(consoleEl);
    consoleCssObj.position.set(0, CONSOLE_Y, CONSOLE_Z);
    consoleCssObj.rotation.set(-0.92, 0, 0);
    consoleCssObj.scale.setScalar(CONSOLE_SCALE);
    cssRigGroup.add(consoleCssObj);

    isReady = true;
    snap(refs.initialLayout());
    updateViewportSize();

    resizeObserver = new ResizeObserver(() => updateViewportSize());
    resizeObserver.observe(container);

    intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        isInViewport = entry.isIntersecting;
        if (isInViewport) {
          refreshCachedBounds();
          requestRender();
        } else if (isLoopRunning) {
          cancelAnimationFrame(rafId);
          isLoopRunning = false;
        }
      },
      { threshold: 0.02 },
    );
    intersectionObserver.observe(container);

    container.addEventListener('pointerenter', handlePointerEnter, { passive: true });
    container.addEventListener('pointermove', handlePointerMove, { passive: true });
    container.addEventListener('pointerleave', handlePointerLeave, { passive: true });
  }

  onMounted(() => {
    initScene();
  });

  onBeforeUnmount(() => {
    activeTimeline?.kill();
    activeTimeline = null;
    cancelAnimationFrame(rafId);
    isLoopRunning = false;
    isReady = false;
    resizeObserver?.disconnect();
    intersectionObserver?.disconnect();

    const container = refs.stageEl.value;
    if (container) {
      container.removeEventListener('pointerenter', handlePointerEnter);
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerleave', handlePointerLeave);
    }

    disposeSceneResources(scene);
    webglRenderer?.dispose();
    if (webglRenderer?.domElement.parentNode) {
      webglRenderer.domElement.parentNode.removeChild(webglRenderer.domElement);
    }
    if (cssRenderer?.domElement.parentNode) {
      cssRenderer.domElement.parentNode.removeChild(cssRenderer.domElement);
    }
  });

  return {
    snap,
    rotate,
    refresh,
    rush,
  };
}
