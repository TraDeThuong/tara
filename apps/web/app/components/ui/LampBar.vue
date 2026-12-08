<script setup lang="ts">
/**
 * "Ceiling luminaire" top bar shell (extracted from the admin Topbar look):
 * hanging cables, glass housing with mouse spotlight + boot scanline + scroll progress,
 * LED tube emitter and a volumetric downlight with drifting dust motes.
 * The lamp (tube, downlight, dust) only lights up in dark mode on >=1024px screens.
 * Put bar content in the default slot; add `lamp-stagger` to children for the entrance stagger.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const props = withDefaults(
  defineProps<{
    /** CSS selector of the scroll container; defaults to the window. */
    scroller?: string;
    /** Extra classes for the housing (e.g. width constraints). */
    housingClass?: string;
  }>(),
  {
    scroller: undefined,
    housingClass: '',
  },
);

const headerRef = ref<HTMLElement | null>(null);
const containerRef = ref<HTMLElement | null>(null);
const scanlineRef = ref<HTMLElement | null>(null);
const progressRef = ref<HTMLElement | null>(null);
const tubeBulbRef = ref<HTMLElement | null>(null);
const lightBeamRef = ref<HTMLElement | null>(null);
const dustCanvasRef = ref<HTMLCanvasElement | null>(null);

let ctx: gsap.Context | null = null;
let mm: gsap.MatchMedia | null = null;
let dustAnimFrameId: number | null = null;
let resizeObserver: ResizeObserver | null = null;
let contentObserver: ResizeObserver | null = null;
let contentRefreshTimer: ReturnType<typeof setTimeout> | undefined;
let themeObserver: MutationObserver | null = null;
let visibilityCleanup: (() => void) | null = null;

function resolveScroller(): HTMLElement | Window {
  return (props.scroller && document.querySelector<HTMLElement>(props.scroller)) || window;
}

// Reusable quickTo setters for the beam tilt (restart from the current value on each call)
let beamSkewTo: ((value: number) => void) | null = null;
let beamXTo: ((value: number) => void) | null = null;
let beamLeaveTween: gsap.core.Tween | null = null;

// Spotlight on the housing + slight beam tilt following the cursor
function handleMouseMove(e: MouseEvent) {
  if (!containerRef.value) return;
  const rect = containerRef.value.getBoundingClientRect();
  const relX = e.clientX - rect.left;
  const relY = e.clientY - rect.top;
  const ratioX = (relX / rect.width - 0.5) * 2;

  containerRef.value.style.setProperty('--mouse-x', `${relX}px`);
  containerRef.value.style.setProperty('--mouse-y', `${relY}px`);

  if (lightBeamRef.value) {
    beamLeaveTween?.kill();
    beamLeaveTween = null;
    beamSkewTo ??= gsap.quickTo(lightBeamRef.value, 'skewX', { duration: 0.6, ease: 'power2.out' });
    beamXTo ??= gsap.quickTo(lightBeamRef.value, 'x', { duration: 0.6, ease: 'power2.out' });
    beamSkewTo(-ratioX * 2.5);
    beamXTo(ratioX * 10);
  }
}

function handleMouseLeave() {
  if (lightBeamRef.value) {
    beamLeaveTween = gsap.to(lightBeamRef.value, { skewX: '0deg', x: 0, duration: 0.8, ease: 'power2.out' });
  }
}

interface DustParticle {
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  baseAlpha: number;
  phase: number;
  twinkleSpeed: number;
  driftAmp: number;
  driftFreq: number;
  hue: 'white' | 'cyan' | 'sky';
}

type Rgb = [number, number, number];

// Parses a design-token hex color (#RGB / #RRGGBB) into RGB channels
function hexToRgb(hex: string): Rgb | null {
  const value = hex.trim().replace('#', '');
  const full = value.length === 3 ? value.replace(/./g, (c) => c + c) : value;
  if (!/^[0-9a-f]{6}$/i.test(full)) return null;
  const n = Number.parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixRgb(a: Rgb, b: Rgb, t: number): string {
  return a.map((c, i) => Math.round(c + ((b[i] ?? c) - c) * t)).join(', ');
}

// Dust palette resolved from the active theme tokens (canvas cannot read CSS variables directly)
function resolveDustColors(): Record<DustParticle['hue'], [string, string, string]> {
  const styles = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: Rgb) => hexToRgb(styles.getPropertyValue(name)) ?? fallback;
  const core = read('--glow-core', [240, 249, 255]);
  const primary = read('--accent-primary', [56, 189, 248]);
  const tertiary = read('--accent-tertiary', [103, 232, 249]);
  return {
    white: [core.join(', '), mixRgb(core, primary, 0.15), mixRgb(core, primary, 0.35)],
    cyan: [mixRgb(core, tertiary, 0.05), mixRgb(core, tertiary, 1), mixRgb(core, primary, 1)],
    sky: [mixRgb(core, primary, 0.15), mixRgb(core, primary, 0.6), mixRgb(core, primary, 1)],
  };
}

// Volumetric dust motes drifting inside the trapezoid light cone
function initDustParticles() {
  const canvas = dustCanvasRef.value;
  const canvasCtx = canvas?.getContext('2d');
  if (!canvas || !canvasCtx) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let width = 0;
  let height = 0;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const syncSize = () => {
    const parent = canvas.parentElement;
    if (!parent) return;
    width = parent.clientWidth;
    height = parent.clientHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvasCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  syncSize();
  resizeObserver = new ResizeObserver(syncSize);
  if (canvas.parentElement) resizeObserver.observe(canvas.parentElement);

  const hues: DustParticle['hue'][] = ['white', 'cyan', 'sky'];
  const createParticle = (): DustParticle => {
    const yRatio = Math.random();
    const leftEdge = width * (0.14 - 0.1 * yRatio);
    const rightEdge = width * (0.86 + 0.1 * yRatio);
    return {
      x: leftEdge + Math.random() * (rightEdge - leftEdge),
      y: yRatio * (height * 0.88),
      radius: 0.6 + Math.pow(Math.random(), 1.8) * 1.7,
      vx: (Math.random() - 0.5) * 0.18,
      vy: (Math.random() - 0.62) * 0.22,
      baseAlpha: 0.35 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
      twinkleSpeed: 0.015 + Math.random() * 0.025,
      driftAmp: 0.15 + Math.random() * 0.35,
      driftFreq: 0.004 + Math.random() * 0.008,
      hue: hues[Math.floor(Math.random() * hues.length)] ?? 'white',
    };
  };

  const particles: DustParticle[] = Array.from({ length: 42 }, createParticle);
  let tick = 0;
  let dustColors: ReturnType<typeof resolveDustColors> | null = null;

  const isDark = () => document.documentElement.classList.contains('dark');

  const render = () => {
    tick += 1;
    canvasCtx.clearRect(0, 0, width, height);

    // Only draw in dark mode to save GPU in light mode
    if (isDark() && width > 0 && height > 0) {
      dustColors ??= resolveDustColors();
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!p) continue;

        p.x += p.vx + Math.sin(tick * p.driftFreq + p.phase) * p.driftAmp;
        p.y += p.vy + Math.cos(tick * p.driftFreq * 0.8 + p.phase) * (p.driftAmp * 0.5);

        const yNorm = Math.max(0, Math.min(1, p.y / height));
        const leftBound = width * (0.14 - 0.1 * yNorm);
        const rightBound = width * (0.86 + 0.1 * yNorm);

        if (p.y < -6 || p.y > height * 0.92 || p.x < leftBound - 12 || p.x > rightBound + 12) {
          particles[i] = createParticle();
          continue;
        }

        const verticalFalloff = Math.pow(1 - yNorm, 1.35);
        const centerDist = Math.abs((p.x - width * 0.5) / ((rightBound - leftBound) * 0.5));
        const horizontalFalloff = Math.max(0, 1 - Math.pow(centerDist, 2.2));
        const twinkle = 0.65 + 0.35 * Math.sin(tick * p.twinkleSpeed + p.phase);
        const alpha = p.baseAlpha * verticalFalloff * horizontalFalloff * twinkle;
        if (alpha <= 0.02) continue;

        const [core, mid, edge] = dustColors[p.hue];
        const glowRadius = p.radius * 3.2;
        const grad = canvasCtx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowRadius);
        grad.addColorStop(0, `rgba(${core}, ${alpha})`);
        grad.addColorStop(0.45, `rgba(${mid}, ${alpha * 0.55})`);
        grad.addColorStop(1, `rgba(${edge}, 0)`);

        canvasCtx.fillStyle = grad;
        canvasCtx.beginPath();
        canvasCtx.arc(p.x, p.y, glowRadius, 0, Math.PI * 2);
        canvasCtx.fill();

        canvasCtx.fillStyle = `rgba(${dustColors.white[0]}, ${Math.min(1, alpha * 1.35)})`;
        canvasCtx.beginPath();
        canvasCtx.arc(p.x, p.y, p.radius * 0.55, 0, Math.PI * 2);
        canvasCtx.fill();
      }
    }

    // Light mode or hidden tab draws nothing: stop the loop until dark mode & visible return
    dustAnimFrameId = isDark() && !document.hidden ? requestAnimationFrame(render) : null;
  };

  render();

  const resumeIfNeeded = () => {
    if (isDark() && !document.hidden && dustAnimFrameId === null) {
      dustAnimFrameId = requestAnimationFrame(render);
    } else if ((!isDark() || document.hidden) && dustAnimFrameId !== null) {
      cancelAnimationFrame(dustAnimFrameId);
      dustAnimFrameId = null;
    }
  };

  themeObserver = new MutationObserver(resumeIfNeeded);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', resumeIfNeeded);
  visibilityCleanup = () => document.removeEventListener('visibilitychange', resumeIfNeeded);
}

function stopDustParticles() {
  if (dustAnimFrameId !== null) cancelAnimationFrame(dustAnimFrameId);
  dustAnimFrameId = null;
  themeObserver?.disconnect();
  themeObserver = null;
  visibilityCleanup?.();
  visibilityCleanup = null;
  resizeObserver?.disconnect();
  resizeObserver = null;
}

onMounted(() => {
  const scroller = resolveScroller();

  // Heavy effects (dust, compact-on-scroll) run on desktop only
  mm = gsap.matchMedia(headerRef.value!);
  mm.add('(min-width: 1024px)', () => {
    initDustParticles();

    ScrollTrigger.create({
      scroller,
      start: 24,
      onEnter: () => {
        gsap.to(containerRef.value, { y: -4, duration: 0.25, ease: 'power2.out' });
        gsap.to(lightBeamRef.value, { opacity: 0.65, scaleY: 0.82, duration: 0.35 });
      },
      onLeaveBack: () => {
        gsap.to(containerRef.value, { y: 0, duration: 0.25, ease: 'power2.out' });
        gsap.to(lightBeamRef.value, { opacity: 1, scaleY: 1, duration: 0.35 });
      },
    });

    return stopDustParticles;
  });

  ctx = gsap.context(() => {
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });

    // Lamp drops from the ceiling and flickers on
    tl.from(containerRef.value, { y: -28, opacity: 0, scaleX: 0.95, duration: 0.75 })
      .from('.lamp-stagger', { y: -10, opacity: 0, stagger: 0.06, duration: 0.45 }, '-=0.45')
      .fromTo(
        [tubeBulbRef.value, lightBeamRef.value],
        { opacity: 0 },
        {
          opacity: 1,
          duration: 0.55,
          keyframes: [
            { opacity: 0.25, duration: 0.06 },
            { opacity: 0.05, duration: 0.05 },
            { opacity: 0.85, duration: 0.08 },
            { opacity: 0.4, duration: 0.06 },
            { opacity: 1, duration: 0.3 },
          ],
        },
        '-=0.25',
      )
      .fromTo(
        scanlineRef.value,
        { xPercent: -100, opacity: 0.9 },
        { xPercent: 250, opacity: 0, duration: 1.0, ease: 'power2.inOut' },
        '-=0.5',
      );

    // Scroll progress along the bottom edge
    gsap.fromTo(
      progressRef.value,
      { scaleX: 0 },
      { scaleX: 1, ease: 'none', scrollTrigger: { scroller, start: 0, end: 'max', scrub: 0.15 } },
    );

    // Page height changes (data load, route change) → recompute the progress end point
    const content = scroller instanceof HTMLElement ? scroller.firstElementChild : document.body;
    if (content) {
      let lastContentHeight = content.scrollHeight;
      contentObserver = new ResizeObserver(() => {
        const currentHeight = content.scrollHeight;
        if (Math.abs(currentHeight - lastContentHeight) <= 8) return;
        lastContentHeight = currentHeight;
        clearTimeout(contentRefreshTimer);
        contentRefreshTimer = setTimeout(() => ScrollTrigger.refresh(), 250);
      });
      contentObserver.observe(content);
    }
  }, headerRef.value!);
});

onUnmounted(() => {
  ctx?.revert();
  mm?.revert();
  stopDustParticles();
  clearTimeout(contentRefreshTimer);
  contentObserver?.disconnect();
});
</script>

<template>
  <header ref="headerRef" class="sticky top-0 z-40 px-3 pt-2 sm:px-6 lg:px-8 lg:pt-3.5">
    <!-- Two cables hanging the luminaire from the ceiling (desktop) -->
    <div
      aria-hidden="true"
      class="pointer-events-none absolute inset-x-0 top-0 mx-auto hidden max-w-5xl justify-between px-28 lg:flex"
    >
      <span class="lamp-cable h-4 w-[1.5px]" />
      <span class="lamp-cable h-4 w-[1.5px]" />
    </div>

    <!-- Luminaire housing -->
    <div
      ref="containerRef"
      class="lamp-bar-housing glass-panel-strong group relative z-10 flex h-12 items-center justify-between gap-3 overflow-visible rounded-xl px-3.5 sm:px-5 lg:h-14 lg:rounded-2xl"
      :class="housingClass"
      @mousemove="handleMouseMove"
      @mouseleave="handleMouseLeave"
    >
      <!-- Clipped surface layer -->
      <div class="pointer-events-none absolute inset-0 overflow-hidden rounded-xl lg:rounded-2xl">
        <div
          aria-hidden="true"
          class="absolute inset-x-6 top-0 h-[1px] bg-gradient-to-r from-transparent via-(--glass-highlight) to-transparent"
        />

        <!-- Mouse-following spotlight -->
        <div
          aria-hidden="true"
          class="absolute -inset-px opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          style="
            background: radial-gradient(
              360px circle at var(--mouse-x, 50%) var(--mouse-y, 50%),
              color-mix(in srgb, var(--accent-primary) 18%, transparent),
              transparent 70%
            );
          "
        />

        <!-- Boot scanline sweep -->
        <div
          ref="scanlineRef"
          aria-hidden="true"
          class="absolute inset-y-0 left-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-(--accent-primary)/25 to-transparent opacity-0"
        />

        <!-- Scroll progress -->
        <div
          ref="progressRef"
          aria-hidden="true"
          style="transform: scaleX(0)"
          class="absolute bottom-0 left-0 h-[2px] w-full origin-left bg-gradient-to-r from-(--accent-primary) via-(--accent-secondary) to-(--accent-primary)"
        />
      </div>

      <!-- HUD corners (desktop) -->
      <span aria-hidden="true" class="hud-corner top-1.5 left-2 hidden border-t border-l lg:block" />
      <span aria-hidden="true" class="hud-corner top-1.5 right-2 hidden border-t border-r lg:block" />
      <span aria-hidden="true" class="hud-corner bottom-1.5 left-2 hidden border-b border-l lg:block" />
      <span aria-hidden="true" class="hud-corner bottom-1.5 right-2 hidden border-b border-r lg:block" />

      <slot />

      <!-- Baffle + LED tube along the bottom of the housing -->
      <div
        ref="tubeBulbRef"
        aria-hidden="true"
        class="lamp-bar-emitter pointer-events-none absolute -bottom-[5px] left-1/2 z-20 hidden w-[78%] -translate-x-1/2 flex-col items-center lg:flex"
      >
        <div class="lamp-baffle h-[4px] w-full rounded-b-full" />
        <div class="lamp-tube-core -mt-[3px] h-[4px] w-[96%] rounded-full" />
      </div>
    </div>

    <!-- Volumetric downlight cast onto the page below -->
    <div
      ref="lightBeamRef"
      aria-hidden="true"
      class="lamp-bar-downlight pointer-events-none absolute inset-x-0 top-[calc(100%-2px)] z-0 mx-auto hidden h-[220px] max-w-[1440px] origin-top select-none lg:block"
    >
      <div class="light-layer-ambient absolute inset-0" />
      <div class="light-layer-cone absolute inset-0" />
      <div class="light-layer-hotspot absolute inset-x-0 top-0 h-[84px]" />
      <div class="light-layer-rays absolute inset-0" />
      <canvas ref="dustCanvasRef" class="light-dust-canvas absolute inset-0 h-full w-full" />
    </div>
  </header>
</template>

<style scoped>
.lamp-bar-housing {
  box-shadow:
    var(--glass-shadow),
    inset 0 1px 0 0 var(--glass-highlight);
}

.hud-corner {
  position: absolute;
  width: 5px;
  height: 5px;
  border-color: color-mix(in srgb, var(--accent-primary) 40%, transparent);
  pointer-events: none;
  transition: border-color 0.25s ease;
}

.lamp-bar-housing:hover .hud-corner {
  border-color: var(--accent-primary);
}

.lamp-cable {
  background: linear-gradient(
    to bottom,
    color-mix(in srgb, var(--ink-muted) 15%, transparent),
    color-mix(in srgb, var(--ink-muted) 55%, transparent)
  );
}

.lamp-baffle {
  background: linear-gradient(
    90deg,
    transparent,
    color-mix(in srgb, var(--surface-canvas) 85%, transparent) 12%,
    color-mix(in srgb, var(--surface-canvas) 85%, transparent) 88%,
    transparent
  );
  box-shadow: 0 2px 6px color-mix(in srgb, var(--surface-canvas) 50%, transparent);
}

.lamp-tube-core {
  background: linear-gradient(
    90deg,
    transparent 0%,
    color-mix(in srgb, var(--accent-primary) 85%, transparent) 10%,
    color-mix(in srgb, var(--glow-core) 88%, var(--accent-primary)) 30%,
    var(--glow-core) 50%,
    color-mix(in srgb, var(--glow-core) 88%, var(--accent-primary)) 70%,
    color-mix(in srgb, var(--accent-primary) 85%, transparent) 90%,
    transparent 100%
  );
  box-shadow:
    0 0 8px 1px color-mix(in srgb, var(--glow-core) 90%, transparent),
    0 2px 18px 3px color-mix(in srgb, var(--accent-tertiary) 85%, transparent),
    0 6px 36px 8px color-mix(in srgb, var(--accent-primary) 50%, transparent);
}

.light-layer-ambient {
  background: radial-gradient(
    65% 85% at 50% 0%,
    color-mix(in srgb, var(--accent-primary) 10%, transparent) 0%,
    color-mix(in srgb, var(--accent-secondary) 4%, transparent) 48%,
    transparent 82%
  );
}

.light-layer-cone {
  clip-path: polygon(11% 0%, 89% 0%, 100% 100%, 0% 100%);
  background: linear-gradient(
    to bottom,
    color-mix(in srgb, var(--accent-primary) 13%, transparent) 0%,
    color-mix(in srgb, var(--accent-primary) 6%, transparent) 28%,
    color-mix(in srgb, var(--accent-primary) 1.5%, transparent) 62%,
    transparent 94%
  );
  -webkit-mask-image: linear-gradient(90deg, transparent 0%, rgba(0, 0, 0, 0.75) 14%, #000 30%, #000 70%, rgba(0, 0, 0, 0.75) 86%, transparent 100%);
  mask-image: linear-gradient(90deg, transparent 0%, rgba(0, 0, 0, 0.75) 14%, #000 30%, #000 70%, rgba(0, 0, 0, 0.75) 86%, transparent 100%);
}

.light-layer-hotspot {
  background: radial-gradient(
    42% 95% at 50% 0%,
    color-mix(in srgb, var(--glow-core) 16%, transparent) 0%,
    color-mix(in srgb, var(--accent-tertiary) 9%, transparent) 42%,
    transparent 82%
  );
}

.light-layer-rays {
  clip-path: polygon(13% 0%, 87% 0%, 97% 100%, 3% 100%);
  background: repeating-linear-gradient(
    90deg,
    transparent 0px,
    color-mix(in srgb, var(--glow-core) 3%, transparent) 12px,
    transparent 26px,
    color-mix(in srgb, var(--accent-tertiary) 2.5%, transparent) 42px,
    transparent 60px
  );
  -webkit-mask-image: linear-gradient(to bottom, #000 0%, rgba(0, 0, 0, 0.45) 45%, transparent 90%);
  mask-image: linear-gradient(to bottom, #000 0%, rgba(0, 0, 0, 0.45) 45%, transparent 90%);
}
</style>

<style>
/* The lamp is "off" in light mode and lights up in dark mode */
.lamp-bar-emitter,
.lamp-bar-downlight {
  opacity: 0;
  visibility: hidden;
  transition:
    opacity 0.35s ease,
    visibility 0.35s ease;
}

html.dark .lamp-bar-emitter,
html.dark .lamp-bar-downlight {
  opacity: 1;
  visibility: visible;
}

html.dark .lamp-bar-housing {
  border-bottom-color: var(--glass-border-accent) !important;
  box-shadow:
    var(--glass-shadow),
    0 4px 20px -2px var(--accent-glow),
    inset 0 -1px 1px 0 color-mix(in srgb, var(--glow-core) 45%, transparent),
    inset 0 1px 0 0 var(--glass-highlight);
}
</style>
