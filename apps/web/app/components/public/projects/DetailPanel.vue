<script setup lang="ts">
import type { ProjectDto } from '@tara/contracts';
import gsap from 'gsap';
import { renderSafeMarkdown } from '~/utils/markdown';

/**
 * Right half of the Projects section: Tactical HUD Detail Terminal.
 * Features cursor-tracking spotlight, corner reticles, cipher decode,
 * dual-beam laser scan, magnetic controls, and GSAP choreographed transitions.
 */
const props = defineProps<{
  project: ProjectDto;
  index: number;
  total: number;
}>();

const description = computed(() => renderSafeMarkdown(props.project.description));

/** `01 //`-style labels numbered over the sections this project actually renders. */
const sectionNumbers = computed(() => {
  const order = [
    ['techStack', props.project.techStack.length > 0],
    ['contributions', props.project.contributions.length > 0],
    ['description', Boolean(props.project.description)],
  ] as const;
  const numbers: Record<string, string> = {};
  let n = 0;
  for (const [key, present] of order) {
    if (present) numbers[key] = `${String(++n).padStart(2, '0')} //`;
  }
  return numbers;
});
const targetCounter = computed(
  () => `${String(props.index + 1).padStart(2, '0')} / ${String(props.total).padStart(2, '0')}`,
);

// Refs
const panelRef = ref<HTMLElement | null>(null);
const spotlightRef = ref<HTMLElement | null>(null);
const borderGlowRef = ref<HTMLElement | null>(null);
const scanEl = ref<HTMLElement | null>(null);
const scanTrailEl = ref<HTMLElement | null>(null);
const scrollBarRef = ref<HTMLElement | null>(null);
const counterDisplay = ref(targetCounter.value);

let gsapCtx: gsap.Context | null = null;
let spotXTo: gsap.QuickToFunc | null = null;
let spotYTo: gsap.QuickToFunc | null = null;
let borderXTo: gsap.QuickToFunc | null = null;
let borderYTo: gsap.QuickToFunc | null = null;
let scrollBarTo: gsap.QuickToFunc | null = null;

// Cyber Cipher Decode character reveal effect without paid plugins
function scrambleText(targetText: string, outputRef: Ref<string>, duration = 0.48) {
  if (prefersReducedMotion()) {
    outputRef.value = targetText;
    return;
  }
  const glyphs = '01XZ#/_<>[]';
  const proxy = { progress: 0 };
  gsap.to(proxy, {
    progress: 1,
    duration,
    ease: 'power2.out',
    onUpdate: () => {
      const revealCount = Math.floor(proxy.progress * targetText.length);
      outputRef.value = targetText
        .split('')
        .map((char, idx) => {
          if (char === ' ' || char === '/') return char;
          if (idx < revealCount) return targetText[idx];
          return glyphs[Math.floor(Math.random() * glyphs.length)];
        })
        .join('');
    },
    onComplete: () => {
      outputRef.value = targetText;
    },
  });
}

// Track mouse coordinates for Spotlight & Holographic Border Glow
function onPanelPointerMove(e: PointerEvent) {
  if (prefersReducedMotion() || !panelRef.value) return;
  const rect = panelRef.value.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;

  spotXTo?.(x);
  spotYTo?.(y);
  borderXTo?.(x);
  borderYTo?.(y);
}

function onPanelPointerEnter() {
  if (prefersReducedMotion() || !panelRef.value) return;
  gsap.to([spotlightRef.value, borderGlowRef.value], {
    opacity: 1,
    duration: 0.35,
    ease: 'power2.out',
  });
  // Lock 4 HUD corner reticles on panel hover
  gsap.to('.hud-reticle', {
    scale: 1.08,
    opacity: 1,
    duration: 0.3,
    ease: 'back.out(2)',
  });
}

function onPanelPointerLeave() {
  if (prefersReducedMotion()) return;
  gsap.to([spotlightRef.value, borderGlowRef.value], {
    opacity: 0,
    duration: 0.45,
    ease: 'power2.out',
  });
  gsap.to('.hud-reticle', {
    scale: 1,
    opacity: 0.55,
    duration: 0.35,
    ease: 'power2.out',
  });
}

// Telemetry Scroll Progress Bar
function onContentScroll(e: Event) {
  const el = e.target as HTMLElement;
  const maxScroll = el.scrollHeight - el.clientHeight;
  const ratio = maxScroll > 0 ? Math.min(Math.max(el.scrollTop / maxScroll, 0), 1) : 0;
  scrollBarTo?.(ratio);
}

// Magnetic Pull effect for CTA buttons & links
function onMagneticMove(e: MouseEvent) {
  if (prefersReducedMotion()) return;
  const el = e.currentTarget as HTMLElement;
  const rect = el.getBoundingClientRect();
  const relX = e.clientX - rect.left - rect.width / 2;
  const relY = e.clientY - rect.top - rect.height / 2;

  gsap.to(el, {
    x: relX * 0.24,
    y: relY * 0.28,
    duration: 0.28,
    ease: 'power2.out',
  });
}

function onMagneticLeave(e: MouseEvent) {
  if (prefersReducedMotion()) return;
  const el = e.currentTarget as HTMLElement;
  gsap.to(el, {
    x: 0,
    y: 0,
    duration: 0.55,
    ease: 'elastic.out(1, 0.45)',
  });
}

// Hover effect per Tech Stack Chip
function onChipEnter(e: MouseEvent) {
  if (prefersReducedMotion()) return;
  const chip = e.currentTarget as HTMLElement;
  const glint = chip.querySelector('.chip-glint');
  gsap.to(chip, {
    y: -2,
    scale: 1.04,
    duration: 0.22,
    ease: 'power2.out',
  });
  if (glint) {
    gsap.fromTo(
      glint,
      { xPercent: -120, opacity: 0.9 },
      { xPercent: 220, opacity: 0, duration: 0.55, ease: 'power2.inOut' },
    );
  }
}

function onChipLeave(e: MouseEvent) {
  if (prefersReducedMotion()) return;
  const chip = e.currentTarget as HTMLElement;
  gsap.to(chip, {
    y: 0,
    scale: 1,
    duration: 0.28,
    ease: 'power2.out',
  });
}

// Dual laser scan sweep when switching projects
function triggerLaserSweep(tl?: gsap.core.Timeline) {
  if (!scanEl.value || !scanTrailEl.value) return;
  const target = tl ?? gsap.timeline();
  target
    .fromTo(
      scanEl.value,
      { top: '0%', opacity: 1 },
      { top: '100%', opacity: 0, duration: 0.78, ease: 'power2.inOut' },
      0,
    )
    .fromTo(
      scanTrailEl.value,
      { top: '-6%', opacity: 0.75 },
      { top: '96%', opacity: 0, duration: 0.85, ease: 'power2.inOut' },
      0.03,
    );
}

// Smooth transition when switching Projects on Orbit
function onLeave(el: Element, done: () => void) {
  if (prefersReducedMotion()) return done();
  gsap.to(el, {
    opacity: 0,
    x: -20,
    scale: 0.985,
    duration: 0.22,
    ease: 'power2.in',
    onComplete: done,
  });
}

function onEnter(el: Element, done: () => void) {
  scrambleText(targetCounter.value, counterDisplay, 0.5);
  scrollBarTo?.(0);

  if (prefersReducedMotion()) return done();

  const items = el.querySelectorAll('[data-panel-item]');
  const chips = el.querySelectorAll('[data-tech-chip]');
  const tl = gsap.timeline({ onComplete: done });

  tl.fromTo(
    el,
    { opacity: 0, x: 26, scale: 0.99 },
    { opacity: 1, x: 0, scale: 1, duration: 0.48, ease: 'power3.out', clearProps: 'transform' },
  );

  if (items.length > 0) {
    tl.fromTo(
      items,
      { opacity: 0, y: 14 },
      {
        opacity: 1,
        y: 0,
        duration: 0.44,
        stagger: 0.055,
        ease: 'power3.out',
        clearProps: 'transform',
      },
      '<0.06',
    );
  }

  if (chips.length > 0) {
    tl.fromTo(
      chips,
      { opacity: 0, y: 8, scale: 0.9 },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: 0.32,
        stagger: 0.03,
        ease: 'back.out(1.7)',
        clearProps: 'transform',
      },
      '<0.12',
    );
  }

  triggerLaserSweep(tl);
}

onMounted(() => {
  gsapCtx = gsap.context(() => {
    if (spotlightRef.value) {
      spotXTo = gsap.quickTo(spotlightRef.value, 'x', { duration: 0.35, ease: 'power3.out' });
      spotYTo = gsap.quickTo(spotlightRef.value, 'y', { duration: 0.35, ease: 'power3.out' });
    }
    if (borderGlowRef.value) {
      borderXTo = gsap.quickTo(borderGlowRef.value, 'x', { duration: 0.3, ease: 'power3.out' });
      borderYTo = gsap.quickTo(borderGlowRef.value, 'y', { duration: 0.3, ease: 'power3.out' });
    }
    if (scrollBarRef.value) {
      scrollBarTo = gsap.quickTo(scrollBarRef.value, 'scaleX', { duration: 0.16, ease: 'power2.out' });
    }

    if (!prefersReducedMotion()) {
      // Boot sequence on initial card mount
      gsap.fromTo(
        '.hud-reticle',
        { scale: 1.35, opacity: 0 },
        { scale: 1, opacity: 0.55, duration: 0.6, stagger: 0.05, ease: 'power3.out' },
      );
      scrambleText(targetCounter.value, counterDisplay, 0.55);
      triggerLaserSweep();
    }
  }, panelRef.value ?? undefined);
});

onBeforeUnmount(() => {
  gsapCtx?.revert();
});
</script>

<template>
  <div
    ref="panelRef"
    class="detail-panel glass-panel glass-hud-frame group/panel relative flex flex-col overflow-hidden rounded-2xl border border-(--glass-border) transition-shadow duration-500 hover:shadow-[0_0_40px_-12px_var(--accent-glow)]"
    @pointermove="onPanelPointerMove"
    @pointerenter="onPanelPointerEnter"
    @pointerleave="onPanelPointerLeave"
  >
    <!-- Cyber Micro-Grid & Scanlines -->
    <div class="hud-grid-bg pointer-events-none absolute inset-0 opacity-35 transition-opacity duration-500 group-hover/panel:opacity-60" aria-hidden="true" />
    <div class="hud-scanlines pointer-events-none absolute inset-0 opacity-20" aria-hidden="true" />

    <!-- Mouse-tracking Spotlight -->
    <div
      ref="spotlightRef"
      class="pointer-events-none absolute -left-44 -top-44 z-0 h-88 w-88 rounded-full opacity-0 blur-2xl"
      style="background: radial-gradient(circle, var(--accent-glow) 0%, transparent 70%);"
      aria-hidden="true"
    />

    <!-- Mouse-following Holographic Border Glow -->
    <div
      ref="borderGlowRef"
      class="pointer-events-none absolute -left-32 -top-32 z-20 h-64 w-64 rounded-full opacity-0 mix-blend-screen blur-xl"
      style="background: radial-gradient(circle, var(--accent-primary) 0%, transparent 68%); opacity: 0;"
      aria-hidden="true"
    />

    <!-- Tactical HUD Corner Reticles -->
    <span class="hud-reticle pointer-events-none absolute left-2 top-2 z-20 h-3 w-3 border-l-2 border-t-2 border-(--accent-primary) opacity-55" aria-hidden="true" />
    <span class="hud-reticle pointer-events-none absolute right-2 top-2 z-20 h-3 w-3 border-r-2 border-t-2 border-(--accent-primary) opacity-55" aria-hidden="true" />
    <span class="hud-reticle pointer-events-none absolute bottom-2 left-2 z-20 h-3 w-3 border-b-2 border-l-2 border-(--accent-primary) opacity-55" aria-hidden="true" />
    <span class="hud-reticle pointer-events-none absolute bottom-2 right-2 z-20 h-3 w-3 border-b-2 border-r-2 border-(--accent-primary) opacity-55" aria-hidden="true" />

    <!-- Header Telemetry Strip -->
    <div class="relative z-10 flex items-center justify-between gap-3 border-b border-(--glass-border) bg-(--glass-bg)/60 px-5 py-3 backdrop-blur-md">
      <div class="flex items-center gap-2.5">
        <span class="relative flex h-2 w-2 items-center justify-center" aria-hidden="true">
          <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-(--accent-primary) opacity-75" />
          <span class="relative inline-flex h-1.5 w-1.5 rounded-full bg-(--accent-primary) shadow-[0_0_8px_var(--accent-glow)]" />
        </span>
        <span class="font-mono text-[11px] uppercase tracking-[0.22em] text-(--accent-primary)">
          SYS.ARCHIVE // {{ counterDisplay }}
        </span>
      </div>

      <!-- Signal wave equalizer & node badge -->
      <div class="flex items-center gap-3" aria-hidden="true">
        <div class="hidden items-end gap-0.5 sm:flex">
          <span class="hud-eq-bar h-2 w-0.5 bg-(--accent-primary)/70" style="animation-delay: 0s" />
          <span class="hud-eq-bar h-3 w-0.5 bg-(--accent-primary)" style="animation-delay: 0.15s" />
          <span class="hud-eq-bar h-1.5 w-0.5 bg-(--accent-primary)/60" style="animation-delay: 0.3s" />
          <span class="hud-eq-bar h-2.5 w-0.5 bg-(--accent-primary)/85" style="animation-delay: 0.45s" />
        </div>
        <span class="rounded border border-(--glass-border) bg-(--glass-bg) px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-widest text-(--ink-muted)">
          HUD-02
        </span>
      </div>

      <!-- Scroll Telemetry Bar -->
      <div
        ref="scrollBarRef"
        class="pointer-events-none absolute bottom-0 left-0 h-[1.5px] w-full origin-left scale-x-0 bg-(--accent-primary) shadow-[0_0_10px_var(--accent-glow)]"
        aria-hidden="true"
      />
    </div>

    <!-- Dual Laser Scanline on project switch -->
    <span ref="scanEl" class="detail-scan pointer-events-none absolute inset-x-0 z-20 h-[2px] opacity-0" aria-hidden="true" />
    <span ref="scanTrailEl" class="detail-scan-trail pointer-events-none absolute inset-x-0 z-10 h-10 opacity-0" aria-hidden="true" />

    <!-- Main content area -->
    <div class="relative z-10 min-h-0 flex-1">
      <Transition mode="out-in" :css="false" @leave="onLeave" @enter="onEnter">
        <article :key="project.id" class="absolute inset-0 flex flex-col max-lg:relative">
          <div
            class="hud-scrollbar min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6"
            @scroll="onContentScroll"
          >
            <!-- Title block -->
            <header data-panel-item class="space-y-2.5">
              <div class="flex flex-wrap items-center gap-2">
                <UiStatusBadge v-if="project.featured" label="Featured" tone="accent" />
                <UiStatusBadge v-if="project.videoUrl" label="Video Demo" tone="success" />
                <span
                  v-if="project.role"
                  class="inline-flex items-center gap-1.5 rounded-md border border-(--glass-border) bg-(--glass-bg) px-2.5 py-0.5 font-mono text-[11px] text-(--ink-secondary)"
                >
                  <span class="h-1 w-1 rounded-full bg-(--accent-primary)" />
                  {{ project.role }}
                </span>
              </div>

              <h3 class="font-display text-2xl font-bold tracking-tight text-(--ink-primary) transition-colors duration-300 group-hover/panel:text-(--accent-primary) sm:text-[1.75rem]">
                {{ project.title }}
              </h3>

              <p class="border-l-2 border-(--accent-primary)/40 pl-3 text-sm leading-relaxed text-(--ink-secondary)">
                {{ project.summary }}
              </p>
            </header>

            <!-- At-a-glance facts: timeline, context, team & role -->
            <div data-panel-item>
              <PublicProjectsFactGrid :project="project" />
            </div>

            <div v-if="project.demoAccessNote" data-panel-item>
              <PublicProjectsDemoAccess :note="project.demoAccessNote" />
            </div>

            <!-- Tech-framed Media Viewer -->
            <div data-panel-item class="relative overflow-hidden rounded-xl border border-(--glass-border) bg-(--glass-bg)/40 p-1 transition-colors duration-300 hover:border-(--accent-primary)/50">
              <PublicProjectsMediaViewer :project="project" />
            </div>

            <!-- Tech stack -->
            <div v-if="project.techStack.length > 0" data-panel-item class="space-y-2.5">
              <div class="flex items-center gap-2">
                <span class="font-mono text-[10px] text-(--accent-primary)">{{ sectionNumbers.techStack }}</span>
                <p class="font-mono text-[11px] uppercase tracking-[0.18em] text-(--ink-muted)">
                  Tech Stack Matrix
                </p>
                <span class="h-px flex-1 bg-(--glass-border)" />
              </div>

              <div class="flex flex-wrap gap-2">
                <span
                  v-for="(tech, idx) in project.techStack"
                  :key="tech"
                  data-tech-chip
                  class="tech-chip relative inline-flex cursor-default items-center gap-1.5 overflow-hidden rounded-lg border border-(--glass-border) bg-(--glass-bg) px-2.5 py-1 font-mono text-[11px] text-(--ink-primary) transition-colors duration-200 hover:border-(--accent-primary)/70 hover:text-(--accent-primary)"
                  @mouseenter="onChipEnter"
                  @mouseleave="onChipLeave"
                >
                  <span class="text-[9px] text-(--ink-muted)">{{ String(idx + 1).padStart(2, '0') }}</span>
                  <span class="h-1 w-1 rounded-full bg-(--accent-primary)/60" />
                  <span>{{ tech }}</span>
                  <!-- Light glint sweeping across chip on hover -->
                  <span
                    class="chip-glint pointer-events-none absolute inset-y-0 left-0 w-1/2 -skew-x-12 bg-linear-to-r from-transparent via-(--accent-primary)/25 to-transparent opacity-0"
                    aria-hidden="true"
                  />
                </span>
              </div>
            </div>

            <!-- Personal contributions -->
            <div v-if="project.contributions.length > 0" data-panel-item class="space-y-2.5">
              <div class="flex items-center gap-2">
                <span class="font-mono text-[10px] text-(--accent-primary)">{{ sectionNumbers.contributions }}</span>
                <p class="font-mono text-[11px] uppercase tracking-[0.18em] text-(--ink-muted)">
                  My Contributions
                </p>
                <span class="h-px flex-1 bg-(--glass-border)" />
              </div>
              <PublicProjectsContributions :items="project.contributions" />
            </div>

            <!-- Case study write-up -->
            <div v-if="project.description" data-panel-item class="space-y-2.5">
              <div class="flex items-center gap-2">
                <span class="font-mono text-[10px] text-(--accent-primary)">{{ sectionNumbers.description }}</span>
                <p class="font-mono text-[11px] uppercase tracking-[0.18em] text-(--ink-muted)">
                  Architecture &amp; Implementation
                </p>
                <span class="h-px flex-1 bg-(--glass-border)" />
              </div>
              <div class="tara-prose rounded-xl border border-(--glass-border)/60 bg-(--glass-bg)/30 p-4 text-sm" v-html="description" />
            </div>
          </div>

          <!-- Command Dock Footer -->
          <footer class="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-(--glass-border) bg-(--glass-bg)/70 px-5 py-3 backdrop-blur-md sm:px-6">
            <div
              class="inline-block"
              @mousemove="onMagneticMove"
              @mouseleave="onMagneticLeave"
            >
              <UiCrystalButton :to="`/projects/${project.slug}`" variant="glass" size="sm" class="group/btn">
                <span class="inline-flex items-center gap-1.5">
                  <span>Full Case Study</span>
                  <span class="inline-block transition-transform duration-300 group-hover/btn:translate-x-1">→</span>
                </span>
              </UiCrystalButton>
            </div>

            <div class="flex items-center gap-2.5 font-mono text-xs">
              <a
                v-if="project.liveUrl"
                :href="project.liveUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="group/link inline-flex items-center gap-2 rounded-lg border border-emerald-500/45 bg-emerald-500/12 px-3.5 py-1.5 font-semibold tracking-wide text-emerald-600 shadow-[0_0_14px_-6px_rgb(16_185_129/0.6)] transition-all duration-200 hover:border-emerald-500/80 hover:bg-emerald-500/20 hover:shadow-[0_0_20px_-4px_rgb(16_185_129/0.7)] dark:text-emerald-300"
                @mousemove="onMagneticMove"
                @mouseleave="onMagneticLeave"
              >
                <span class="relative flex h-2 w-2" aria-hidden="true">
                  <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
                  <span class="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                <span>Live Demo</span>
                <span class="inline-block transition-transform duration-200 group-hover/link:-translate-y-0.5 group-hover/link:translate-x-0.5" aria-hidden="true">↗</span>
              </a>

              <a
                v-if="project.repoUrl"
                :href="project.repoUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="group/link inline-flex items-center gap-2 rounded-lg border border-(--accent-primary)/45 bg-(--accent-primary)/10 px-3.5 py-1.5 font-semibold tracking-wide text-(--accent-primary) shadow-[0_0_14px_-6px_var(--accent-glow)] transition-all duration-200 hover:border-(--accent-primary)/80 hover:bg-(--accent-primary)/18 hover:shadow-[0_0_20px_-4px_var(--accent-glow)]"
                @mousemove="onMagneticMove"
                @mouseleave="onMagneticLeave"
              >
                <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.29-1.69-1.29-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
                </svg>
                <span>Source</span>
                <span class="inline-block transition-transform duration-200 group-hover/link:-translate-y-0.5 group-hover/link:translate-x-0.5" aria-hidden="true">↗</span>
              </a>
            </div>
          </footer>
        </article>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
/* Primary Laser Scanline + trailing glow */
.detail-scan {
  background: linear-gradient(90deg, transparent, var(--accent-primary), transparent);
  box-shadow: 0 0 14px var(--accent-primary), 0 0 28px var(--accent-glow);
}

.detail-scan-trail {
  background: linear-gradient(180deg, transparent, color-mix(in srgb, var(--accent-primary) 16%, transparent));
}

/* Technical dot matrix (Micro-Grid) */
.hud-grid-bg {
  background-image:
    radial-gradient(color-mix(in srgb, var(--accent-primary) 26%, transparent) 1px, transparent 1px);
  background-size: 20px 20px;
}

/* Ultra-thin horizontal HUD scanline stripes */
.hud-scanlines {
  background: repeating-linear-gradient(
    to bottom,
    transparent 0px,
    transparent 3px,
    rgba(255, 255, 255, 0.025) 4px
  );
}

/* Header Equalizer waves */
@keyframes hudEqualizer {
  0%, 100% {
    transform: scaleY(0.45);
  }
  50% {
    transform: scaleY(1.15);
  }
}

.hud-eq-bar {
  transform-origin: bottom;
  animation: hudEqualizer 1.2s ease-in-out infinite;
}

/* Compact sci-fi custom scrollbar */
.hud-scrollbar::-webkit-scrollbar {
  width: 4px;
}

.hud-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}

.hud-scrollbar::-webkit-scrollbar-thumb {
  background: color-mix(in srgb, var(--accent-primary) 35%, transparent);
  border-radius: 9999px;
}

.hud-scrollbar::-webkit-scrollbar-thumb:hover {
  background: var(--accent-primary);
}
</style>