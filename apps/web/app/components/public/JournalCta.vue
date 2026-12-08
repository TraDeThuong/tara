<script setup lang="ts">
import { ref } from 'vue'

/** End-of-home call to action that invites visitors (e.g. interviewers) into the Journal. */
const mousePos = ref({ x: 50, y: 50 })
const isHovered = ref(false)

function handleMouseMove(e: MouseEvent) {
  const el = e.currentTarget as HTMLElement | null
  if (!el) return
  const rect = el.getBoundingClientRect()
  mousePos.value = {
    x: ((e.clientX - rect.left) / rect.width) * 100,
    y: ((e.clientY - rect.top) / rect.height) * 100,
  }
}
</script>

<template>
  <NuxtLink
    to="/journal"
    aria-label="Open the Journal: engineering notes and the story behind the projects"
    :style="{
      '--spot-x': `${mousePos.x}%`,
      '--spot-y': `${mousePos.y}%`,
    }"
    class="journal-cta group relative mx-auto block max-w-6xl rounded-3xl p-px focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--accent-primary)"
    @mousemove="handleMouseMove"
    @mouseenter="isHovered = true"
    @mouseleave="isHovered = false"
  >
    <!-- Rotating outer light beam -->
    <span aria-hidden="true" class="journal-cta-beam pointer-events-none absolute inset-0 rounded-3xl" />

    <!-- Main Glass Container -->
    <div
      class="relative overflow-hidden rounded-[23px] bg-(--glass-bg-strong) px-6 py-8 backdrop-blur-xl sm:px-10 sm:py-10 lg:px-12 lg:py-11"
    >
      <!-- Interactive Cursor Spotlight -->
      <span
        aria-hidden="true"
        class="journal-cta-spotlight pointer-events-none absolute inset-0 transition-opacity duration-500"
        :class="isHovered ? 'opacity-100' : 'opacity-0'"
      />

      <!-- Ambient Glow Orbs -->
      <span
        aria-hidden="true"
        class="pointer-events-none absolute -top-28 -left-20 h-72 w-72 rounded-full bg-(--accent-primary)/20 blur-3xl transition-transform duration-700 group-hover:translate-x-12 group-hover:scale-110"
      />
      <span
        aria-hidden="true"
        class="pointer-events-none absolute -right-12 -bottom-32 h-80 w-80 rounded-full bg-(--accent-secondary)/25 blur-3xl transition-transform duration-700 group-hover:-translate-x-12 group-hover:scale-110"
      />

      <!-- Tech Blueprint Grid + Scanline -->
      <span aria-hidden="true" class="journal-cta-grid pointer-events-none absolute inset-0" />
      <span aria-hidden="true" class="journal-cta-scanline pointer-events-none absolute inset-0" />

      <!-- Intricate High-Tech SVG Circuit & HUD Lines -->
      <svg
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 1200 340"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id="cta-circuit-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="var(--accent-primary)" stop-opacity="0.05" />
            <stop offset="50%" stop-color="var(--accent-primary)" stop-opacity="0.45" />
            <stop offset="100%" stop-color="var(--accent-secondary)" stop-opacity="0.8" />
          </linearGradient>

          <linearGradient id="cta-pulse-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="var(--accent-primary)" stop-opacity="0" />
            <stop offset="60%" stop-color="var(--accent-primary)" stop-opacity="1" />
            <stop offset="100%" stop-color="#ffffff" stop-opacity="1" />
          </linearGradient>
        </defs>

        <!-- Top & Bottom Micro Ruler Ticks -->
        <g stroke="var(--accent-primary)" stroke-opacity="0.28" stroke-width="1">
          <path d="M120 0v8M160 0v5M200 0v5M240 0v8M280 0v5M320 0v5M360 0v10" />
          <path d="M840 340v-10M880 340v-5M920 340v-5M960 340v-8M1000 340v-5M1040 340v-5M1080 340v-8" />
        </g>

        <!-- Left Architectural Diagonal Traces -->
        <g stroke="var(--accent-primary)" stroke-opacity="0.16" stroke-width="1">
          <path d="M-20 70 H95 L135 110 H240" />
          <path d="M-20 84 H88 L128 124 H195" />
          <circle cx="240" cy="110" r="2.5" fill="var(--accent-primary)" fill-opacity="0.5" />
          <circle cx="195" cy="124" r="2" fill="var(--accent-secondary)" fill-opacity="0.5" />
        </g>

        <!-- Right Convergence Circuit Bus (Leads directly to CTA Button) -->
        <g stroke="url(#cta-circuit-grad)" stroke-width="1.25">
          <!-- Upper Bus -->
          <path d="M560 44 H760 L810 94 H1050 L1085 129 H1220" />
          <path d="M630 58 H752 L802 108 H1020" stroke-opacity="0.45" />
          <!-- Lower Bus -->
          <path d="M510 296 H740 L795 241 H1065 L1100 206 H1220" />
          <path d="M610 282 H732 L787 227 H995" stroke-opacity="0.45" />
          <!-- Center Horizontal Feed -->
          <path d="M720 170 H1220" stroke-dasharray="4 6" stroke-opacity="0.35" />
        </g>

        <!-- Animated Energy Pulses Flowing Along Circuits -->
        <path
          d="M560 44 H760 L810 94 H1050 L1085 129 H1220"
          stroke="url(#cta-pulse-grad)"
          stroke-width="2"
          stroke-linecap="round"
          class="journal-cta-pulse"
        />
        <path
          d="M510 296 H740 L795 241 H1065 L1100 206 H1220"
          stroke="url(#cta-pulse-grad)"
          stroke-width="2"
          stroke-linecap="round"
          class="journal-cta-pulse journal-cta-pulse-delayed"
        />

        <!-- Circuit Terminal Nodes & Crosshairs -->
        <g>
          <circle cx="560" cy="44" r="3" fill="var(--accent-primary)" fill-opacity="0.6" />
          <circle cx="1020" cy="108" r="3" fill="var(--accent-secondary)" />
          <circle cx="510" cy="296" r="3" fill="var(--accent-primary)" fill-opacity="0.6" />
          <circle cx="995" cy="227" r="3" fill="var(--accent-secondary)" />

          <!-- Precision Plus Crosshairs -->
          <path
            d="M780 165v10M775 170h10 M460 65v8M456 69h8"
            stroke="var(--accent-primary)"
            stroke-opacity="0.45"
            stroke-width="1.2"
          />
        </g>
      </svg>

      <!-- HUD Corner Brackets -->
      <span aria-hidden="true" class="hud-corner top-3.5 left-3.5 border-t-2 border-l-2" />
      <span aria-hidden="true" class="hud-corner top-3.5 right-3.5 border-t-2 border-r-2" />
      <span aria-hidden="true" class="hud-corner bottom-3.5 left-3.5 border-b-2 border-l-2" />
      <span aria-hidden="true" class="hud-corner bottom-3.5 right-3.5 border-b-2 border-r-2" />

      <!-- Content & Action Grid -->
      <div class="relative z-10 flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
        <!-- Left: Editorial & Engineering Copy -->
        <div class="max-w-2xl space-y-4">
          <!-- Telemetry Eyebrow Pill -->
          <div class="flex flex-wrap items-center gap-3">
            <span
              class="inline-flex items-center gap-2 rounded-full border border-(--accent-primary)/30 bg-(--accent-primary)/10 px-3 py-1 font-mono text-[11px] font-semibold tracking-[0.22em] text-(--accent-primary) uppercase"
            >
              <span class="relative flex h-2 w-2">
                <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-(--accent-primary) opacity-75" />
                <span class="relative inline-flex h-2 w-2 rounded-full bg-(--accent-primary)" />
              </span>
              07 // Beyond the Résumé
            </span>

            <span class="hidden font-mono text-[10px] tracking-[0.2em] text-(--ink-secondary)/70 uppercase sm:inline">
              [ SYS.ARCHIVE :: ARCHITECTURE &amp; LOGS ]
            </span>
          </div>

          <!-- Headline -->
          <h2 class="font-display text-2xl leading-[1.18] font-bold tracking-tight text-(--ink-primary) sm:text-3xl lg:text-[2.15rem]">
            You've seen what I built.
            <span class="journal-cta-gradient-text mt-0.5 block sm:inline sm:mt-0">
              Now see how I think.
            </span>
          </h2>

          <!-- Description -->
          <p class="max-w-xl text-sm leading-relaxed text-(--ink-secondary) sm:text-base">
            Engineering notes, build logs, and lessons learned: the decisions and trade-offs behind every project.
          </p>
        </div>

        <!-- Vertical Tech Divider (Desktop) -->
        <div
          aria-hidden="true"
          class="hidden h-28 w-px shrink-0 bg-gradient-to-b from-transparent via-(--accent-primary)/40 to-transparent md:block"
        />

        <!-- Right: High-Impact Cyber Action Module -->
        <div class="relative flex shrink-0 flex-col items-start md:items-end">
          <!-- Outer Cyber Frame Halo -->
          <div class="journal-cta-btn-halo relative rounded-2xl p-[3px] transition-transform duration-300 group-hover:-translate-y-1 group-active:scale-[0.98]">
            <span
              class="journal-cta-button relative flex items-center gap-4 overflow-hidden rounded-[13px] px-7 py-4 font-display text-base font-bold text-white sm:px-8 sm:py-4.5"
            >
              <!-- Subtle Tech Grid Inside Button -->
              <span aria-hidden="true" class="journal-cta-btn-pattern pointer-events-none absolute inset-0 opacity-20" />

              <!-- Button Text Stack -->
              <span class="relative flex flex-col text-left">
                <span class="font-mono text-[9px] font-medium tracking-[0.24em] text-white/80 uppercase">
                  &gt;_ cd /journal
                </span>
                <span class="tracking-wide">Explore My Journal</span>
              </span>

              <!-- Kinetic Dual-Arrow Thruster -->
              <span
                aria-hidden="true"
                class="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl border border-white/30 bg-white/15 shadow-inner backdrop-blur-sm transition-all duration-300 group-hover:border-white/60 group-hover:bg-white/25"
              >
                <!-- Primary Arrow (slides out right on hover) -->
                <svg
                  class="h-4 w-4 transition-transform duration-300 ease-out group-hover:translate-x-7"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
                <!-- Secondary Arrow (flies in from left on hover) -->
                <svg
                  class="absolute h-4 w-4 -translate-x-7 transition-transform duration-300 ease-out group-hover:translate-x-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </span>
            </span>
          </div>

          <!-- Micro Status Caption Under Button -->
          <span class="mt-2.5 flex items-center gap-1.5 font-mono text-[10px] tracking-[0.18em] text-(--ink-secondary)/75 uppercase">
            <span class="inline-block h-1.5 w-1.5 rounded-full bg-(--accent-secondary)" />
            Interactive Deep-Dives &amp; Notes
          </span>
        </div>
      </div>
    </div>
  </NuxtLink>
</template>

<style scoped>
@property --journal-cta-angle {
  syntax: '<angle>';
  inherits: false;
  initial-value: 0deg;
}

.journal-cta {
  background: var(--glass-border);
  box-shadow:
    var(--glass-shadow),
    0 0 45px -14px var(--accent-glow);
  transition:
    box-shadow 0.45s ease,
    transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);
}

.journal-cta:hover {
  transform: translateY(-3px);
  box-shadow:
    var(--glass-shadow),
    0 0 70px -8px var(--accent-glow);
}

/* Rotating perimeter laser beam */
.journal-cta-beam {
  padding: 1.5px;
  background: conic-gradient(
    from var(--journal-cta-angle),
    transparent 0%,
    var(--accent-primary) 10%,
    #ffffff 16%,
    var(--accent-secondary) 24%,
    transparent 36%
  );
  -webkit-mask:
    linear-gradient(#000 0 0) content-box,
    linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  animation: journal-cta-spin 4.5s linear infinite;
}

.group:hover .journal-cta-beam {
  animation-duration: 2.5s;
}

/* Cursor-following holographic glow */
.journal-cta-spotlight {
  background: radial-gradient(
    420px circle at var(--spot-x, 50%) var(--spot-y, 50%),
    color-mix(in srgb, var(--accent-primary) 16%, transparent),
    transparent 70%
  );
}

/* Architectural Grid + Micro Dots */
.journal-cta-grid {
  background-image:
    linear-gradient(var(--glass-border) 1px, transparent 1px),
    linear-gradient(90deg, var(--glass-border) 1px, transparent 1px),
    radial-gradient(var(--accent-primary) 1px, transparent 1px);
  background-size: 32px 32px, 32px 32px, 32px 32px;
  background-position: 0 0, 0 0, 16px 16px;
  opacity: 0.24;
  mask-image: radial-gradient(85% 95% at 75% 50%, #000 35%, transparent 100%);
}

/* Subtle CRT / HUD Scanline overlay */
.journal-cta-scanline {
  background: repeating-linear-gradient(
    to bottom,
    transparent 0px,
    transparent 3px,
    rgba(255, 255, 255, 0.018) 4px
  );
}

/* HUD Corner Reticles */
.hud-corner {
  position: absolute;
  width: 14px;
  height: 14px;
  border-color: var(--accent-primary);
  opacity: 0.55;
  pointer-events: none;
  transition:
    width 0.3s ease,
    height 0.3s ease,
    opacity 0.3s ease,
    border-color 0.3s ease;
}

.group:hover .hud-corner {
  width: 20px;
  height: 20px;
  opacity: 1;
  border-color: var(--accent-secondary);
}

/* Circuit SVG Data Pulse */
.journal-cta-pulse {
  stroke-dasharray: 90 950;
  stroke-dashoffset: 1040;
  animation: circuit-flow 3.8s cubic-bezier(0.4, 0, 0.2, 1) infinite;
}

.journal-cta-pulse-delayed {
  animation-delay: 1.9s;
}

.group:hover .journal-cta-pulse {
  animation-duration: 2.2s;
}

/* Gradient Headline */
.journal-cta-gradient-text {
  background: linear-gradient(95deg, var(--accent-primary) 10%, var(--accent-secondary) 90%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

/* CTA Button Halo & Core */
.journal-cta-btn-halo {
  background: linear-gradient(
    135deg,
    color-mix(in srgb, var(--accent-primary) 55%, transparent),
    color-mix(in srgb, var(--accent-secondary) 55%, transparent)
  );
  box-shadow: 0 0 30px -6px var(--accent-glow);
}

.journal-cta-button {
  background: linear-gradient(135deg, var(--accent-primary), var(--accent-secondary));
  box-shadow:
    0 14px 32px -10px var(--accent-primary),
    inset 0 1px 0 rgba(255, 255, 255, 0.45);
}

.journal-cta-btn-pattern {
  background-image: radial-gradient(rgba(255, 255, 255, 0.45) 1px, transparent 1px);
  background-size: 8px 8px;
}

/* Light Sheen Sweep across Button */
.journal-cta-button::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(110deg, transparent 25%, rgba(255, 255, 255, 0.55) 50%, transparent 75%);
  transform: translateX(-130%);
  transition: transform 0.75s cubic-bezier(0.22, 1, 0.36, 1);
  pointer-events: none;
}

.group:hover .journal-cta-button::after {
  transform: translateX(130%);
}

@keyframes journal-cta-spin {
  to {
    --journal-cta-angle: 360deg;
  }
}

@keyframes circuit-flow {
  0% {
    stroke-dashoffset: 1040;
    opacity: 0;
  }
  15% {
    opacity: 1;
  }
  85% {
    opacity: 1;
  }
  100% {
    stroke-dashoffset: 0;
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .journal-cta-beam,
  .journal-cta-pulse {
    animation: none;
  }
}
</style>