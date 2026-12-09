<script setup lang="ts">
import type { CertificationDto } from '@tara/contracts';
import gsap from 'gsap';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { formatMonthYear } from '~/utils/format';

/**
 * Left half of the Certifications section: full detail "screen" for the active folder.
 * Clean glassmorphism surface with restrained corner micro-circuitry,
 * proximity-reactive border light trails, and subtle GSAP HUD interactions.
 */
const props = defineProps<{
  cert: CertificationDto;
  index: number;
  total: number;
}>();

const emit = defineEmits<{
  preview: [cert: CertificationDto];
}>();

const cardRef = ref<HTMLElement | null>(null);
const scanEl = ref<HTMLElement | null>(null);
const proofScanEl = ref<HTMLElement | null>(null);
const proofSheenEl = ref<HTMLElement | null>(null);
const telemetryLabelRef = ref<HTMLElement | null>(null);

const isHovered = ref(false);

const counter = computed(
  () => `${String(props.index + 1).padStart(2, '0')} / ${String(props.total).padStart(2, '0')}`,
);

const isExpired = computed(() => {
  if (!props.cert.expiryDate) return false;
  const expiry = new Date(props.cert.expiryDate);
  return !Number.isNaN(expiry.getTime()) && expiry.getTime() < Date.now();
});

const statusBadge = computed(() => {
  if (isExpired.value) {
    return { label: 'Expired', tone: 'warning' as const };
  }
  return { label: 'Verified Credential', tone: 'success' as const };
});

// --- GSAP Context & Interactive Controllers ---
let ctx: gsap.Context | null = null;
let rafId: number | null = null;
let quickRotateX: gsap.QuickToFunc | null = null;
let quickRotateY: gsap.QuickToFunc | null = null;
let quickGlowX: gsap.QuickToFunc | null = null;
let quickGlowY: gsap.QuickToFunc | null = null;
let quickProximity: gsap.QuickToFunc | null = null;
let circuitLoopTl: gsap.core.Timeline | null = null;
let signalLoopTl: gsap.core.Timeline | null = null;
let scrambleTween: gsap.core.Tween | null = null;

const PROXIMITY_RADIUS = 190;
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#*+';

function triggerTelemetryScramble() {
  if (prefersReducedMotion() || !telemetryLabelRef.value) return;
  const el = telemetryLabelRef.value;
  const targetText = `CREDENTIAL DOSSIER // ${counter.value}`;
  const state = { progress: 0 };

  scrambleTween?.kill();
  scrambleTween = gsap.to(state, {
    progress: 1,
    duration: 0.5,
    ease: 'power2.out',
    onUpdate: () => {
      const revealCount = Math.floor(state.progress * targetText.length);
      let output = '';
      for (let i = 0; i < targetText.length; i++) {
        const ch = targetText[i];
        if (i < revealCount || ch === ' ' || ch === '/') {
          output += ch;
        } else {
          output += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        }
      }
      el.textContent = output;
    },
    onComplete: () => {
      el.textContent = targetText;
    },
  });
}

function updateSubCardBorders(clientX: number, clientY: number, intensity: number) {
  if (!cardRef.value) return;
  const subCards = cardRef.value.querySelectorAll<HTMLElement>('[data-proximity-subcard]');
  subCards.forEach((sub) => {
    const r = sub.getBoundingClientRect();
    sub.style.setProperty('--sub-x', `${clientX - r.left}px`);
    sub.style.setProperty('--sub-y', `${clientY - r.top}px`);
    sub.style.setProperty('--sub-opacity', `${intensity}`);
  });
}

function handleGlobalPointerMove(e: PointerEvent) {
  if (prefersReducedMotion() || !cardRef.value) return;
  if (rafId !== null) return;

  rafId = requestAnimationFrame(() => {
    rafId = null;
    const card = cardRef.value;
    if (!card) return;

    const rect = card.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;

    const dx = Math.max(rect.left - e.clientX, 0, e.clientX - rect.right);
    const dy = Math.max(rect.top - e.clientY, 0, e.clientY - rect.bottom);
    const distance = Math.hypot(dx, dy);

    if (distance <= PROXIMITY_RADIUS) {
      const intensity = Number((1 - distance / PROXIMITY_RADIUS).toFixed(3));
      quickGlowX?.(relX);
      quickGlowY?.(relY);
      quickProximity?.(intensity);
      updateSubCardBorders(e.clientX, e.clientY, intensity);

      if (distance === 0) {
        const normX = (relX / rect.width - 0.5) * 2;
        const normY = (relY / rect.height - 0.5) * 2;
        quickRotateY?.(normX * 2);
        quickRotateX?.(-normY * 2);
      } else {
        quickRotateX?.(0);
        quickRotateY?.(0);
      }
    } else {
      quickProximity?.(0);
      quickRotateX?.(0);
      quickRotateY?.(0);
      updateSubCardBorders(e.clientX, e.clientY, 0);
    }
  });
}

function handleCardEnter() {
  isHovered.value = true;
  if (prefersReducedMotion() || !cardRef.value) return;

  triggerTelemetryScramble();
  circuitLoopTl?.timeScale(2.4);
  signalLoopTl?.timeScale(2);

  gsap.to(cardRef.value.querySelectorAll('[data-hud-corner]'), {
    scale: 1,
    opacity: 1,
    duration: 0.3,
    stagger: 0.03,
    ease: 'back.out(2)',
  });
}

function handleCardLeave() {
  isHovered.value = false;
  if (prefersReducedMotion() || !cardRef.value) return;

  quickRotateX?.(0);
  quickRotateY?.(0);
  circuitLoopTl?.timeScale(1);
  signalLoopTl?.timeScale(1);

  gsap.to(cardRef.value.querySelectorAll('[data-hud-corner]'), {
    scale: 0.9,
    opacity: 0.45,
    duration: 0.35,
    ease: 'power2.out',
  });
}

function handleProofEnter() {
  if (prefersReducedMotion()) return;
  if (proofScanEl.value) {
    gsap.fromTo(
      proofScanEl.value,
      { top: '-6%', opacity: 0.95 },
      { top: '106%', opacity: 0, duration: 0.85, ease: 'power2.inOut' },
    );
  }
  if (proofSheenEl.value) {
    gsap.fromTo(
      proofSheenEl.value,
      { xPercent: -130, opacity: 0.65 },
      { xPercent: 230, opacity: 0, duration: 0.9, ease: 'power2.out' },
    );
  }
}

function handleMetaEnter(e: MouseEvent) {
  if (prefersReducedMotion()) return;
  const el = e.currentTarget as HTMLElement;
  const bar = el.querySelector('[data-meta-bar]');
  const dot = el.querySelector('[data-meta-node]');

  gsap.to(el, { y: -2.5, duration: 0.26, ease: 'power2.out' });
  if (bar) gsap.to(bar, { scaleX: 1, opacity: 1, duration: 0.3, ease: 'power3.out' });
  if (dot) gsap.to(dot, { scale: 1.35, opacity: 1, duration: 0.26, ease: 'back.out(2)' });
}

function handleMetaLeave(e: MouseEvent) {
  if (prefersReducedMotion()) return;
  const el = e.currentTarget as HTMLElement;
  const bar = el.querySelector('[data-meta-bar]');
  const dot = el.querySelector('[data-meta-node]');

  gsap.to(el, { y: 0, duration: 0.3, ease: 'power2.out' });
  if (bar) gsap.to(bar, { scaleX: 0, opacity: 0, duration: 0.24, ease: 'power2.in' });
  if (dot) gsap.to(dot, { scale: 1, opacity: 0.45, duration: 0.24, ease: 'power2.out' });
}

onMounted(() => {
  if (!cardRef.value) return;

  ctx = gsap.context(() => {
    const card = cardRef.value!;
    gsap.set(card, { transformPerspective: 1150, transformStyle: 'preserve-3d' });

    quickRotateX = gsap.quickTo(card, 'rotationX', { duration: 0.45, ease: 'power3.out' });
    quickRotateY = gsap.quickTo(card, 'rotationY', { duration: 0.45, ease: 'power3.out' });
    quickGlowX = gsap.quickTo(card, '--mouse-x', { duration: 0.14, ease: 'power2.out' });
    quickGlowY = gsap.quickTo(card, '--mouse-y', { duration: 0.14, ease: 'power2.out' });
    quickProximity = gsap.quickTo(card, '--proximity-opacity', {
      duration: 0.26,
      ease: 'power2.out',
    });

    if (!prefersReducedMotion()) {
      // Subtle light pulses along the two corner micro-traces
      const pulses = card.querySelectorAll<SVGPathElement>('[data-circuit-pulse]');
      if (pulses.length > 0) {
        circuitLoopTl = gsap.timeline({ repeat: -1 });
        pulses.forEach((pulse, idx) => {
          const len = pulse.getTotalLength ? pulse.getTotalLength() : 140;
          gsap.set(pulse, {
            strokeDasharray: `26 ${len}`,
            strokeDashoffset: len + 26,
          });
          circuitLoopTl!.to(
            pulse,
            {
              strokeDashoffset: -26,
              duration: 3.6 + idx * 0.5,
              ease: 'none',
            },
            idx * 1.1,
          );
        });
      }

      // Telemetry equalizer bars
      const bars = card.querySelectorAll('[data-signal-bar]');
      if (bars.length > 0) {
        signalLoopTl = gsap.timeline({ repeat: -1, yoyo: true });
        signalLoopTl.to(bars, {
          scaleY: (i) => [0.35, 1, 0.55, 0.9][i % 4] ?? 0.5,
          duration: 0.75,
          stagger: 0.12,
          ease: 'sine.inOut',
        });
      }

      // Holographic seal rings (when no image)
      const sealCw = card.querySelectorAll('[data-seal-cw]');
      if (sealCw.length > 0) {
        gsap.to(sealCw, {
          rotation: 360,
          transformOrigin: '50% 50%',
          duration: 18,
          repeat: -1,
          ease: 'none',
        });
      }
      const sealCcw = card.querySelectorAll('[data-seal-ccw]');
      if (sealCcw.length > 0) {
        gsap.to(sealCcw, {
          rotation: -360,
          transformOrigin: '50% 50%',
          duration: 14,
          repeat: -1,
          ease: 'none',
        });
      }
    }
  }, cardRef.value);

  window.addEventListener('pointermove', handleGlobalPointerMove, { passive: true });
});

onBeforeUnmount(() => {
  window.removeEventListener('pointermove', handleGlobalPointerMove);
  if (rafId !== null) cancelAnimationFrame(rafId);
  scrambleTween?.kill();
  circuitLoopTl?.kill();
  signalLoopTl?.kill();
  ctx?.revert();
});

// --- Dossier Swap Transitions ---
function onLeave(el: Element, done: () => void) {
  if (prefersReducedMotion()) return done();
  gsap.to(el, {
    opacity: 0,
    x: -18,
    filter: 'blur(4px)',
    duration: 0.22,
    ease: 'power2.in',
    onComplete: done,
  });
}

function onEnter(el: Element, done: () => void) {
  if (prefersReducedMotion()) return done();
  const items = el.querySelectorAll('[data-cert-item]');
  const tl = gsap.timeline({ onComplete: done });

  tl.fromTo(
    el,
    { opacity: 0, x: 24, filter: 'blur(4px)' },
    { opacity: 1, x: 0, filter: 'blur(0px)', duration: 0.45, ease: 'power3.out' },
  );

  if (items.length > 0) {
    tl.fromTo(
      items,
      { opacity: 0, y: 14 },
      {
        opacity: 1,
        y: 0,
        duration: 0.42,
        stagger: 0.055,
        ease: 'power3.out',
        clearProps: 'transform',
      },
      '<0.06',
    );
  }

  if (scanEl.value) {
    tl.fromTo(
      scanEl.value,
      { top: '0%', opacity: 1 },
      { top: '100%', opacity: 0, duration: 0.72, ease: 'power2.inOut' },
      0,
    );
  }
}
</script>

<template>
  <div
    ref="cardRef"
    class="cert-detail-screen glass-panel glass-hud-frame group/dossier relative flex flex-col overflow-hidden rounded-2xl will-change-transform"
    @pointerenter="handleCardEnter"
    @pointerleave="handleCardLeave"
  >
    <!-- 1. Proximity-Reactive Laser Border Trace (runs along outer edge as cursor nears/hovers) -->
    <span class="proximity-border-trace pointer-events-none" aria-hidden="true" />
    <span class="proximity-border-bloom pointer-events-none" aria-hidden="true" />

    <!-- 2. Ultra-Subtle Glass Surface Reflection -->
    <span class="proximity-spotlight pointer-events-none" aria-hidden="true" />

    <!-- 3. Restrained Corner Micro-Circuit Accents (tucked strictly into extreme corners, away from text) -->
    <svg
      class="pointer-events-none absolute top-0 right-0 z-1 h-20 w-36 opacity-35 transition-opacity duration-500 group-hover/dossier:opacity-75"
      viewBox="0 0 144 80"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M 28 0 L 46 18 L 112 18 L 130 36 L 144 36"
        stroke="var(--glass-border-accent)"
        stroke-width="1"
      />
      <path
        data-circuit-pulse
        d="M 28 0 L 46 18 L 112 18 L 130 36 L 144 36"
        stroke="var(--accent-primary)"
        stroke-width="1.35"
        stroke-linecap="round"
      />
      <circle cx="46" cy="18" r="1.6" fill="var(--accent-primary)" opacity="0.8" />
      <circle cx="112" cy="18" r="1.8" fill="var(--accent-primary)" />
    </svg>

    <svg
      class="pointer-events-none absolute bottom-0 left-0 z-1 h-20 w-36 opacity-35 transition-opacity duration-500 group-hover/dossier:opacity-75"
      viewBox="0 0 144 80"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M 0 44 L 14 44 L 32 62 L 98 62 L 116 80"
        stroke="var(--glass-border-accent)"
        stroke-width="1"
      />
      <path
        data-circuit-pulse
        d="M 0 44 L 14 44 L 32 62 L 98 62 L 116 80"
        stroke="var(--accent-primary)"
        stroke-width="1.35"
        stroke-linecap="round"
      />
      <circle cx="32" cy="62" r="1.8" fill="var(--accent-primary)" />
      <circle cx="98" cy="62" r="1.6" fill="var(--accent-primary)" opacity="0.8" />
    </svg>

    <!-- 4. Tactical Corner Brackets + Pinpoint Light Nodes -->
    <span
      data-hud-corner
      class="pointer-events-none absolute top-2.5 left-2.5 z-20 h-2.5 w-2.5 border-t border-l border-(--accent-primary) opacity-45"
      aria-hidden="true"
    >
      <span
        class="absolute -top-0.5 -left-0.5 h-1 w-1 rounded-full bg-(--accent-primary) shadow-[0_0_8px_var(--accent-glow)]"
      />
    </span>
    <span
      data-hud-corner
      class="pointer-events-none absolute top-2.5 right-2.5 z-20 h-2.5 w-2.5 border-t border-r border-(--accent-primary) opacity-45"
      aria-hidden="true"
    >
      <span
        class="absolute -top-0.5 -right-0.5 h-1 w-1 rounded-full bg-(--accent-primary) shadow-[0_0_8px_var(--accent-glow)]"
      />
    </span>
    <span
      data-hud-corner
      class="pointer-events-none absolute bottom-2.5 left-2.5 z-20 h-2.5 w-2.5 border-b border-l border-(--accent-primary) opacity-45"
      aria-hidden="true"
    >
      <span
        class="absolute -bottom-0.5 -left-0.5 h-1 w-1 rounded-full bg-(--accent-primary) shadow-[0_0_8px_var(--accent-glow)]"
      />
    </span>
    <span
      data-hud-corner
      class="pointer-events-none absolute right-2.5 bottom-2.5 z-20 h-2.5 w-2.5 border-r border-b border-(--accent-primary) opacity-45"
      aria-hidden="true"
    >
      <span
        class="absolute -right-0.5 -bottom-0.5 h-1 w-1 rounded-full bg-(--accent-primary) shadow-[0_0_8px_var(--accent-glow)]"
      />
    </span>

    <!-- Top HUD Strip -->
    <div
      class="relative z-10 flex items-center justify-between gap-3 border-b border-(--glass-border) px-5 py-3"
    >
      <div class="flex items-center gap-2.5">
        <span class="relative flex h-3 w-3 items-center justify-center" aria-hidden="true">
          <span
            class="absolute inset-0 rotate-45 border border-(--accent-primary)/60 transition-transform duration-500 group-hover/dossier:rotate-135"
          />
          <span
            class="h-1 w-1 rounded-full bg-(--accent-primary) shadow-[0_0_6px_var(--accent-glow)]"
          />
        </span>

        <span
          ref="telemetryLabelRef"
          class="font-mono text-[11px] uppercase tracking-[0.22em] text-(--accent-primary)"
        >
          CREDENTIAL DOSSIER // {{ counter }}
        </span>
      </div>

      <div class="flex items-center gap-3">
        <!-- Compact Telemetry Signal Bars -->
        <span class="hidden items-end gap-0.5 sm:flex" aria-hidden="true">
          <span
            data-signal-bar
            class="h-2.5 w-0.5 origin-bottom rounded-full bg-(--accent-primary)"
          />
          <span
            data-signal-bar
            class="h-3 w-0.5 origin-bottom rounded-full bg-(--accent-primary)/80"
          />
          <span
            data-signal-bar
            class="h-2 w-0.5 origin-bottom rounded-full bg-(--accent-primary)/60"
          />
          <span
            data-signal-bar
            class="h-2.5 w-0.5 origin-bottom rounded-full bg-(--accent-primary)"
          />
        </span>

        <span
          class="hidden font-mono text-[10px] uppercase tracking-[0.18em] text-(--ink-muted) transition-colors duration-300 group-hover/dossier:text-(--accent-primary) sm:inline"
        >
          {{ isHovered ? 'OPTIC_LOCK' : 'STANDBY' }}
        </span>

        <span class="flex items-center gap-1.5" aria-hidden="true">
          <span
            class="h-1.5 w-1.5 rounded-full bg-(--accent-primary) shadow-[0_0_8px_var(--accent-glow)]"
          />
          <span class="h-1.5 w-1.5 rounded-full bg-(--accent-primary)/50" />
          <span class="h-1.5 w-1.5 rounded-full bg-(--accent-primary)/25" />
        </span>
      </div>
    </div>

    <!-- Folder Swap Horizontal Laser Sweep -->
    <span
      ref="scanEl"
      class="detail-scan pointer-events-none absolute inset-x-0 z-20 h-0.5 opacity-0"
      aria-hidden="true"
    />

    <div class="relative z-10 min-h-0 flex-1">
      <Transition mode="out-in" :css="false" @leave="onLeave" @enter="onEnter">
        <article :key="cert.id" class="flex h-full flex-col">
          <div class="min-h-0 flex-1 space-y-5 px-5 py-5 sm:px-6 sm:py-6">
            <!-- Proof Image Showcase OR Holographic Seal Strip -->
            <div v-if="cert.image?.publicUrl" data-cert-item>
              <button
                type="button"
                data-proximity-subcard
                class="subcard-proximity group/proof relative flex h-56 w-full items-center justify-center overflow-hidden rounded-xl border border-(--glass-border) bg-(--surface-media) transition-colors duration-300 hover:border-(--accent-primary) sm:h-64"
                :aria-label="`Preview ${cert.name} certificate image`"
                @pointerenter="handleProofEnter"
                @click="emit('preview', cert)"
              >
                <span class="subcard-border-trace pointer-events-none" aria-hidden="true" />

                <!-- Laser Scanline on Proof Hover -->
                <span
                  ref="proofScanEl"
                  class="proof-laser-beam pointer-events-none absolute inset-x-0 z-10 h-5 opacity-0"
                  aria-hidden="true"
                />

                <!-- Diagonal Glass Sheen -->
                <span
                  ref="proofSheenEl"
                  class="card-glass-sheen pointer-events-none absolute inset-y-0 left-0 z-10 w-1/3 -skew-x-12 opacity-0"
                  aria-hidden="true"
                />

                <!-- Viewfinder Brackets inside Proof -->
                <span
                  class="pointer-events-none absolute top-2.5 left-2.5 h-3 w-3 border-t-2 border-l-2 border-(--accent-primary)/25 transition-all duration-300 group-hover/proof:border-(--accent-primary)"
                  aria-hidden="true"
                />
                <span
                  class="pointer-events-none absolute top-2.5 right-2.5 h-3 w-3 border-t-2 border-r-2 border-(--accent-primary)/25 transition-all duration-300 group-hover/proof:border-(--accent-primary)"
                  aria-hidden="true"
                />
                <span
                  class="pointer-events-none absolute bottom-2.5 left-2.5 h-3 w-3 border-b-2 border-l-2 border-(--accent-primary)/25 transition-all duration-300 group-hover/proof:border-(--accent-primary)"
                  aria-hidden="true"
                />

                <img
                  :src="cert.image.publicUrl"
                  :alt="`${cert.name} certificate`"
                  class="relative z-1 h-full w-full object-contain p-3.5 transition-transform duration-500 ease-out group-hover/proof:scale-[1.03]"
                />

                <span
                  class="absolute right-3 bottom-3 z-20 inline-flex items-center gap-1.5 rounded-full border border-(--glass-border-accent) bg-(--overlay-scrim) px-3 py-1 font-mono text-[11px] text-(--ink-on-media) backdrop-blur-md transition-all duration-300 group-hover/proof:border-(--accent-primary) group-hover/proof:shadow-[0_0_14px_var(--accent-glow)]"
                >
                  <span
                    class="h-1.5 w-1.5 rounded-full bg-(--accent-primary) shadow-[0_0_6px_var(--accent-glow)]"
                    aria-hidden="true"
                  />
                  <span>Zoom Proof</span>
                  <span
                    class="inline-block transition-transform duration-300 group-hover/proof:translate-x-0.5 group-hover/proof:-translate-y-0.5"
                    aria-hidden="true"
                  >
                    ↗
                  </span>
                </span>
              </button>
            </div>

            <div
              v-else
              data-cert-item
              data-proximity-subcard
              class="subcard-proximity relative flex items-center justify-between overflow-hidden rounded-xl border border-(--glass-border) bg-(--surface-subtle)/60 px-4 py-3.5"
            >
              <span class="subcard-border-trace pointer-events-none" aria-hidden="true" />
              <div class="relative z-10 flex items-center gap-3.5">
                <div class="relative flex h-11 w-11 shrink-0 items-center justify-center">
                  <svg
                    class="absolute inset-0 h-full w-full"
                    viewBox="0 0 48 48"
                    fill="none"
                    aria-hidden="true"
                  >
                    <circle
                      data-seal-cw
                      cx="24"
                      cy="24"
                      r="21"
                      stroke="var(--accent-primary)"
                      stroke-width="1"
                      stroke-dasharray="6 4 2 4"
                      opacity="0.7"
                    />
                    <circle
                      data-seal-ccw
                      cx="24"
                      cy="24"
                      r="16"
                      stroke="var(--glass-border-accent)"
                      stroke-width="1.2"
                      stroke-dasharray="14 6"
                    />
                    <circle cx="24" cy="3" r="1.5" fill="var(--accent-primary)" />
                  </svg>
                  <span
                    class="font-display text-xs font-bold tracking-wider text-(--accent-primary)"
                    aria-hidden="true"
                  >
                    {{ String(index + 1).padStart(2, '0') }}
                  </span>
                </div>

                <div class="min-w-0">
                  <p class="font-mono text-[10px] uppercase tracking-[0.2em] text-(--ink-muted)">
                    Digital Record
                  </p>
                  <p class="truncate text-xs font-medium text-(--ink-secondary)">
                    {{ cert.issuer }}
                  </p>
                </div>
              </div>

              <span class="relative z-10 font-mono text-[11px] text-(--ink-muted)">
                {{ cert.credentialUrl ? 'Online Verification Ready' : 'Archived Record' }}
              </span>
            </div>

            <!-- Title & Issuer -->
            <header data-cert-item class="space-y-2.5">
              <div class="flex flex-wrap items-center gap-2">
                <UiStatusBadge
                  :label="statusBadge.label"
                  :tone="statusBadge.tone"
                  style-variant="hud-bracket"
                />
                <span
                  v-if="cert.credentialUrl"
                  class="inline-flex items-center gap-1.5 rounded-full border border-(--glass-border) bg-(--glass-bg) px-2.5 py-0.5 font-mono text-[11px] text-(--ink-secondary)"
                >
                  <span
                    class="h-1 w-1 rounded-full bg-(--accent-primary) shadow-[0_0_6px_var(--accent-glow)]"
                    aria-hidden="true"
                  />
                  Publicly Verifiable
                </span>
              </div>

              <h3
                class="font-display text-2xl font-bold tracking-tight text-(--ink-primary) sm:text-3xl"
              >
                {{ cert.name }}
              </h3>

              <p class="flex items-center gap-2 text-base font-medium text-(--accent-primary)">
                <span
                  class="inline-block h-1.5 w-1.5 rotate-45 bg-(--accent-primary) shadow-[0_0_8px_var(--accent-glow)]"
                  aria-hidden="true"
                />
                <span>{{ cert.issuer }}</span>
              </p>
            </header>

            <!-- Credential Metadata Grid -->
            <dl data-cert-item class="grid gap-3 sm:grid-cols-3">
              <div
                data-proximity-subcard
                class="subcard-proximity relative overflow-hidden rounded-xl border border-(--glass-border) bg-(--surface-subtle)/50 px-3.5 py-3 transition-colors duration-300 hover:border-(--glass-border-accent)"
                @mouseenter="handleMetaEnter"
                @mouseleave="handleMetaLeave"
              >
                <span class="subcard-border-trace pointer-events-none" aria-hidden="true" />
                <span
                  data-meta-bar
                  class="pointer-events-none absolute inset-x-0 top-0 h-0.5 origin-left scale-x-0 bg-(--accent-primary) opacity-0"
                  aria-hidden="true"
                />
                <span
                  data-meta-node
                  class="pointer-events-none absolute top-2.5 right-2.5 h-1.5 w-1.5 rounded-full bg-(--accent-primary) opacity-45 shadow-[0_0_8px_var(--accent-glow)]"
                  aria-hidden="true"
                />
                <dt class="font-mono text-[10px] uppercase tracking-[0.18em] text-(--ink-muted)">
                  Issued
                </dt>
                <dd class="mt-1 font-mono text-xs font-medium text-(--ink-primary)">
                  {{ formatMonthYear(cert.issueDate) || '—' }}
                </dd>
              </div>

              <div
                data-proximity-subcard
                class="subcard-proximity relative overflow-hidden rounded-xl border border-(--glass-border) bg-(--surface-subtle)/50 px-3.5 py-3 transition-colors duration-300 hover:border-(--glass-border-accent)"
                @mouseenter="handleMetaEnter"
                @mouseleave="handleMetaLeave"
              >
                <span class="subcard-border-trace pointer-events-none" aria-hidden="true" />
                <span
                  data-meta-bar
                  class="pointer-events-none absolute inset-x-0 top-0 h-0.5 origin-left scale-x-0 bg-(--accent-primary) opacity-0"
                  aria-hidden="true"
                />
                <span
                  data-meta-node
                  class="pointer-events-none absolute top-2.5 right-2.5 h-1.5 w-1.5 rounded-full bg-(--accent-primary) opacity-45 shadow-[0_0_8px_var(--accent-glow)]"
                  aria-hidden="true"
                />
                <dt class="font-mono text-[10px] uppercase tracking-[0.18em] text-(--ink-muted)">
                  Expiration
                </dt>
                <dd
                  class="mt-1 font-mono text-xs font-medium"
                  :class="isExpired ? 'text-(--status-warning)' : 'text-(--ink-primary)'"
                >
                  {{ cert.expiryDate ? formatMonthYear(cert.expiryDate) : 'No Expiration' }}
                </dd>
              </div>

              <div
                data-proximity-subcard
                class="subcard-proximity relative overflow-hidden rounded-xl border border-(--glass-border) bg-(--surface-subtle)/50 px-3.5 py-3 transition-colors duration-300 hover:border-(--glass-border-accent)"
                @mouseenter="handleMetaEnter"
                @mouseleave="handleMetaLeave"
              >
                <span class="subcard-border-trace pointer-events-none" aria-hidden="true" />
                <span
                  data-meta-bar
                  class="pointer-events-none absolute inset-x-0 top-0 h-0.5 origin-left scale-x-0 bg-(--accent-primary) opacity-0"
                  aria-hidden="true"
                />
                <span
                  data-meta-node
                  class="pointer-events-none absolute top-2.5 right-2.5 h-1.5 w-1.5 rounded-full bg-(--accent-primary) opacity-45 shadow-[0_0_8px_var(--accent-glow)]"
                  aria-hidden="true"
                />
                <dt class="font-mono text-[10px] uppercase tracking-[0.18em] text-(--ink-muted)">
                  Credential ID
                </dt>
                <dd
                  class="mt-1 truncate pr-3 font-mono text-xs font-medium text-(--ink-primary)"
                  :title="cert.credentialId ?? undefined"
                >
                  {{ cert.credentialId || 'N/A' }}
                </dd>
              </div>
            </dl>
          </div>

          <!-- Footer Actions -->
          <footer
            v-if="cert.image?.publicUrl || cert.credentialUrl"
            class="flex flex-wrap items-center justify-between gap-3 border-t border-(--glass-border) px-5 py-3.5 sm:px-6"
          >
            <div class="flex flex-wrap items-center gap-3">
              <UiCrystalButton
                v-if="cert.image?.publicUrl"
                variant="glass"
                size="sm"
                @click="emit('preview', cert)"
              >
                View Proof
              </UiCrystalButton>

              <UiCrystalButton
                v-if="cert.credentialUrl"
                :href="cert.credentialUrl"
                variant="primary"
                size="sm"
                external
              >
                Verify Credential ↗
              </UiCrystalButton>
            </div>

            <span
              class="inline-flex items-center gap-2 font-mono text-[11px] tracking-wider text-(--ink-muted) transition-colors duration-300 group-hover/dossier:text-(--accent-primary)"
            >
              <span class="inline-block h-px w-3 bg-(--glass-border-accent)" aria-hidden="true" />
              <span>FOLDER_{{ String(index + 1).padStart(2, '0') }}</span>
            </span>
          </footer>
        </article>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.cert-detail-screen {
  --mouse-x: -999px;
  --mouse-y: -999px;
  --proximity-opacity: 0;
  --mask-solid: color-mix(in srgb, var(--accent-primary) 100%, transparent);
}

/* Crisp outer border light streak following pointer proximity */
.proximity-border-trace {
  position: absolute;
  inset: 0;
  z-index: 30;
  border-radius: inherit;
  padding: 1.5px;
  opacity: var(--proximity-opacity);
  background: radial-gradient(
    260px circle at var(--mouse-x) var(--mouse-y),
    var(--accent-primary),
    var(--accent-glow) 40%,
    transparent 72%
  );
  -webkit-mask:
    linear-gradient(var(--mask-solid) 0 0) content-box,
    linear-gradient(var(--mask-solid) 0 0);
  -webkit-mask-composite: xor;
  mask:
    linear-gradient(var(--mask-solid) 0 0) content-box,
    linear-gradient(var(--mask-solid) 0 0);
  mask-composite: exclude;
}

/* Soft outer-edge luminous bloom synced with the border streak */
.proximity-border-bloom {
  position: absolute;
  inset: 0;
  z-index: 29;
  border-radius: inherit;
  padding: 3.5px;
  opacity: calc(var(--proximity-opacity) * 0.5);
  filter: blur(4px);
  background: radial-gradient(
    230px circle at var(--mouse-x) var(--mouse-y),
    var(--accent-primary),
    transparent 68%
  );
  -webkit-mask:
    linear-gradient(var(--mask-solid) 0 0) content-box,
    linear-gradient(var(--mask-solid) 0 0);
  -webkit-mask-composite: xor;
  mask:
    linear-gradient(var(--mask-solid) 0 0) content-box,
    linear-gradient(var(--mask-solid) 0 0);
  mask-composite: exclude;
}

/* Inner sub-card border light streak */
.subcard-border-trace {
  position: absolute;
  inset: 0;
  z-index: 20;
  border-radius: inherit;
  padding: 1px;
  opacity: var(--sub-opacity, 0);
  background: radial-gradient(
    180px circle at var(--sub-x, -999px) var(--sub-y, -999px),
    var(--accent-primary),
    var(--accent-glow) 40%,
    transparent 75%
  );
  -webkit-mask:
    linear-gradient(var(--mask-solid) 0 0) content-box,
    linear-gradient(var(--mask-solid) 0 0);
  -webkit-mask-composite: xor;
  mask:
    linear-gradient(var(--mask-solid) 0 0) content-box,
    linear-gradient(var(--mask-solid) 0 0);
  mask-composite: exclude;
}

/* Ultra-subtle glass reflection (keeps text contrast clean) */
.proximity-spotlight {
  position: absolute;
  inset: 0;
  z-index: 1;
  border-radius: inherit;
  opacity: calc(var(--proximity-opacity) * 0.7);
  background: radial-gradient(
    360px circle at var(--mouse-x) var(--mouse-y),
    color-mix(in srgb, var(--accent-primary) 6%, transparent),
    transparent 70%
  );
}

/* Laser beam with trailing light gradient for proof hover */
.proof-laser-beam {
  background: linear-gradient(
    180deg,
    transparent,
    color-mix(in srgb, var(--accent-primary) 24%, transparent) 78%,
    var(--accent-primary)
  );
  box-shadow: 0 2px 12px var(--accent-glow);
}

/* Diagonal optical glass sheen */
.card-glass-sheen {
  background: linear-gradient(
    90deg,
    transparent,
    color-mix(in srgb, var(--accent-primary) 16%, transparent),
    transparent
  );
}

/* Folder swap horizontal laser beam */
.detail-scan {
  background: linear-gradient(90deg, transparent, var(--accent-primary), transparent);
  box-shadow:
    0 0 12px var(--accent-glow),
    0 0 24px color-mix(in srgb, var(--accent-primary) 40%, transparent);
}
</style>