<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { WorkExperienceDto } from '@tara/contracts';
import { formatDateRange, formatDuration } from '~/utils/format';

if (import.meta.client) {
  gsap.registerPlugin(ScrollTrigger);
}

const props = defineProps<{
  item: WorkExperienceDto;
  index: number;
  isLast: boolean;
}>();

const sequenceLabel = computed(() => String(props.index + 1).padStart(2, '0'));
const periodLabel = computed(() =>
  formatDateRange(props.item.startDate, props.item.endDate, props.item.isCurrent),
);
const durationLabel = computed(() =>
  formatDuration(props.item.startDate, props.item.endDate, props.item.isCurrent),
);

// Template Refs for GSAP
const rootRef = ref<HTMLElement | null>(null);
const leftRailRef = ref<HTMLElement | null>(null);
const spineFillRef = ref<HTMLElement | null>(null);
const connectorRef = ref<HTMLElement | null>(null);
const nodeCoreRef = ref<HTMLElement | null>(null);
const nodeRingRef = ref<HTMLElement | null>(null);
const cardTiltRef = ref<HTMLElement | null>(null);
const spotlightRef = ref<HTMLElement | null>(null);

let ctx: gsap.Context | null = null;
let hoverTl: gsap.core.Timeline | null = null;

// QuickTo setters for 60fps weighted pointer tracking
let rotateXTo: gsap.QuickToFunc | null = null;
let rotateYTo: gsap.QuickToFunc | null = null;
let spotXTo: gsap.QuickToFunc | null = null;
let spotYTo: gsap.QuickToFunc | null = null;
let spotOpacityTo: gsap.QuickToFunc | null = null;
let nodeMagnetYTo: gsap.QuickToFunc | null = null;

onMounted(() => {
  if (!rootRef.value) return;

  ctx = gsap.context(() => {
    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      // 1. Scroll-Linked Spine Energy Beam
      if (spineFillRef.value) {
        gsap.fromTo(
          spineFillRef.value,
          { scaleY: 0 },
          {
            scaleY: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: rootRef.value,
              start: 'top 75%',
              end: 'bottom 55%',
              scrub: 0.45,
            },
          },
        );
      }

      // 2. Milestone Entrance Timeline
      const entranceTl = gsap.timeline({
        scrollTrigger: {
          trigger: rootRef.value,
          start: 'top 84%',
          once: true,
        },
      });

      if (nodeCoreRef.value) {
        entranceTl.fromTo(
          nodeCoreRef.value,
          { scale: 0.3, rotation: 0, opacity: 0 },
          {
            scale: 1,
            rotation: 45,
            opacity: 1,
            duration: 0.55,
            ease: 'back.out(2.2)',
          },
          0,
        );
      }

      if (nodeRingRef.value) {
        entranceTl.fromTo(
          nodeRingRef.value,
          { scale: 0.6, opacity: 0.9 },
          {
            scale: 1.9,
            opacity: 0,
            duration: 0.85,
            ease: 'power2.out',
          },
          0.08,
        );
      }

      if (connectorRef.value) {
        entranceTl.fromTo(
          connectorRef.value,
          { scaleX: 0 },
          { scaleX: 1, duration: 0.45, ease: 'power3.out' },
          0.12,
        );
      }

      if (leftRailRef.value) {
        entranceTl.fromTo(
          leftRailRef.value,
          { x: -18, opacity: 0 },
          { x: 0, opacity: 1, duration: 0.55, ease: 'power3.out' },
          0.1,
        );
      }

      if (cardTiltRef.value) {
        entranceTl.fromTo(
          cardTiltRef.value,
          { y: 26, opacity: 0, scale: 0.985 },
          { y: 0, opacity: 1, scale: 1, duration: 0.65, ease: 'power3.out' },
          0.14,
        );
      }

      const achievements = rootRef.value?.querySelectorAll('.js-achievement');
      if (achievements?.length) {
        entranceTl.fromTo(
          achievements,
          { x: -10, opacity: 0 },
          {
            x: 0,
            opacity: 1,
            duration: 0.4,
            stagger: 0.06,
            ease: 'power2.out',
          },
          0.28,
        );
      }

      const techPills = rootRef.value?.querySelectorAll('.js-tech-pill');
      if (techPills?.length) {
        entranceTl.fromTo(
          techPills,
          { y: 8, opacity: 0, scale: 0.94 },
          {
            y: 0,
            opacity: 1,
            scale: 1,
            duration: 0.35,
            stagger: 0.035,
            ease: 'back.out(1.6)',
          },
          0.35,
        );
      }

      // 3. Weighted Hover Depression & Node Activation
      hoverTl = gsap.timeline({ paused: true });

      if (cardTiltRef.value) {
        hoverTl.to(
          cardTiltRef.value,
          {
            scale: 0.992,
            duration: 0.35,
            ease: 'power2.out',
          },
          0,
        );
      }

      if (nodeCoreRef.value) {
        hoverTl.to(
          nodeCoreRef.value,
          {
            scale: 1.2,
            rotation: 135,
            duration: 0.4,
            ease: 'back.out(2)',
          },
          0,
        );
      }

      // 4. Setup 60fps QuickTo for Weighted 3D Tilt & Cursor Spotlight
      if (cardTiltRef.value) {
        rotateXTo = gsap.quickTo(cardTiltRef.value, 'rotateX', {
          duration: 0.5,
          ease: 'power3.out',
        });
        rotateYTo = gsap.quickTo(cardTiltRef.value, 'rotateY', {
          duration: 0.5,
          ease: 'power3.out',
        });
      }

      if (spotlightRef.value) {
        spotXTo = gsap.quickTo(spotlightRef.value, '--spot-x', {
          duration: 0.25,
          ease: 'power2.out',
        });
        spotYTo = gsap.quickTo(spotlightRef.value, '--spot-y', {
          duration: 0.25,
          ease: 'power2.out',
        });
        spotOpacityTo = gsap.quickTo(spotlightRef.value, 'opacity', {
          duration: 0.3,
          ease: 'power2.out',
        });
      }

      if (nodeCoreRef.value) {
        nodeMagnetYTo = gsap.quickTo(nodeCoreRef.value, 'y', {
          duration: 0.45,
          ease: 'power3.out',
        });
      }
    });
  }, rootRef.value);
});

onBeforeUnmount(() => {
  ctx?.revert();
});

function handlePointerEnter(e: PointerEvent) {
  if (e.pointerType !== 'mouse') return;
  hoverTl?.play();
  spotOpacityTo?.(1);
}

function handlePointerMove(e: PointerEvent) {
  if (!cardTiltRef.value || e.pointerType !== 'mouse') return;

  const rect = cardTiltRef.value.getBoundingClientRect();
  const relX = e.clientX - rect.left;
  const relY = e.clientY - rect.top;

  // Tọa độ chuẩn hóa [-0.5, 0.5] tính từ tâm thẻ
  const normX = relX / rect.width - 0.5;
  const normY = relY / rect.height - 0.5;

  // Đè trọng lực: vị trí con trỏ chạm vào sẽ lún xuống và nghiêng theo hướng đó (tối đa ±5.5deg)
  rotateYTo?.(normX * 11);
  rotateXTo?.(-normY * 11);

  // Ánh sáng phản chiếu hội tụ ngay vùng kính đang bị nhấn
  spotXTo?.(relX);
  spotYTo?.(relY);

  // Kéo nhẹ nút kim cương trên trục timeline theo sức nặng
  nodeMagnetYTo?.(normY * 12);
}

function handlePointerLeave() {
  hoverTl?.reverse();
  rotateXTo?.(0);
  rotateYTo?.(0);
  spotOpacityTo?.(0);
  nodeMagnetYTo?.(0);
}
</script>

<template>
  <li
    ref="rootRef"
    class="group relative grid grid-cols-[2rem_1fr] gap-x-3 md:grid-cols-[14rem_3rem_1fr] md:gap-x-0"
    :class="isLast ? '' : 'pb-9 sm:pb-12'"
  >
    <!-- Desktop Left Rail: Telemetry & Chronology -->
    <div
      ref="leftRailRef"
      class="hidden md:flex md:flex-col md:items-end md:pr-5 md:pt-3.5 md:text-right"
    >
      <div
        class="inline-flex items-center gap-2 rounded-full border px-3.5 py-1 font-mono text-[11px] font-medium tracking-wide backdrop-blur-md transition-all duration-300"
        :class="
          item.isCurrent
            ? 'border-(--glass-border-accent) bg-(--glass-bg-strong) text-(--accent-primary) shadow-[0_0_20px_-4px_var(--accent-glow)]'
            : 'border-(--glass-border) bg-(--glass-bg) text-(--ink-primary) group-hover:border-(--glass-border-accent)'
        "
      >
        <span v-if="item.isCurrent" class="relative flex h-2 w-2" aria-hidden="true">
          <span
            class="absolute inline-flex h-full w-full animate-ping rounded-full bg-(--status-success) opacity-75"
          />
          <span class="relative inline-flex h-2 w-2 rounded-full bg-(--status-success)" />
        </span>
        <span>{{ periodLabel }}</span>
      </div>

      <div class="mt-2.5 flex flex-wrap items-center justify-end gap-2 font-mono text-[11px]">
        <span v-if="durationLabel" class="text-(--ink-muted)">
          {{ durationLabel }}
        </span>
        <span
          v-if="item.isCurrent"
          class="rounded-md border border-(--status-success)/40 bg-(--status-success)/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-(--status-success)"
        >
          Live // Active
        </span>
      </div>

      <div
        class="mt-2 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-(--ink-muted)/75 transition-colors group-hover:text-(--accent-primary)/90"
      >
        <span>LOG</span>
        <span class="h-px w-3 bg-(--glass-border-accent)" />
        <span>{{ sequenceLabel }}</span>
      </div>
    </div>

    <!-- Center / Mobile-Left Spine & Orbital Node -->
    <div class="relative flex justify-center">
      <!-- Upper Spine Base -->
      <span
        v-if="index > 0"
        aria-hidden="true"
        class="absolute left-1/2 top-0 h-6 w-px -translate-x-1/2 bg-(--glass-border)"
      />

      <!-- Lower Spine Base Track -->
      <span
        v-if="!isLast"
        aria-hidden="true"
        class="absolute bottom-0 left-1/2 top-6 w-px -translate-x-1/2 bg-(--glass-border)"
      />

      <!-- Lower Spine Scroll-Driven Energy Beam -->
      <span
        v-if="!isLast"
        ref="spineFillRef"
        aria-hidden="true"
        class="absolute bottom-0 left-1/2 top-6 w-[1.5px] -translate-x-1/2 origin-top bg-gradient-to-b from-(--accent-primary) via-(--accent-secondary) to-(--accent-primary)/20 shadow-[0_0_10px_var(--accent-glow)]"
      />

      <!-- Horizontal Connector Beam (Desktop) -->
      <span
        ref="connectorRef"
        aria-hidden="true"
        class="pointer-events-none absolute left-1/2 top-[1.68rem] hidden h-px w-1/2 origin-left bg-gradient-to-r from-(--accent-primary) to-(--glass-border-accent) transition-opacity duration-300 md:block"
        :class="item.isCurrent ? 'opacity-95' : 'opacity-45 group-hover:opacity-100'"
      />

      <!-- Orbital Diamond Node -->
      <div class="relative z-10 mt-4 flex h-6 w-6 items-center justify-center">
        <span
          ref="nodeRingRef"
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 rounded-full border border-(--accent-primary) opacity-0"
        />

        <span
          v-if="item.isCurrent"
          aria-hidden="true"
          class="absolute inset-0.5 rounded-full bg-(--accent-primary)/30 animate-ping"
        />

        <span
          ref="nodeCoreRef"
          aria-hidden="true"
          class="relative flex h-4 w-4 rotate-45 items-center justify-center rounded-[4px] border bg-(--surface-canvas) transition-colors duration-300"
          :class="
            item.isCurrent
              ? 'border-(--accent-primary) shadow-[0_0_18px_var(--accent-glow)]'
              : 'border-(--glass-border-accent) group-hover:border-(--accent-primary) group-hover:shadow-[0_0_14px_var(--accent-glow)]'
          "
        >
          <span
            class="h-1.5 w-1.5 rounded-[1px] transition-colors duration-300"
            :class="
              item.isCurrent
                ? 'bg-(--accent-primary)'
                : 'bg-(--ink-muted) group-hover:bg-(--accent-primary)'
            "
          />
        </span>
      </div>
    </div>

    <!-- Right Column: Weighted 3D Interactive Crystal Glass Card -->
    <div class="min-w-0 [perspective:1000px] md:pl-3.5">
      <div
        ref="cardTiltRef"
        class="origin-center will-change-transform [transform-style:preserve-3d]"
        @pointerenter="handlePointerEnter"
        @pointermove="handlePointerMove"
        @pointerleave="handlePointerLeave"
      >
        <UiGlassCard
          variant="crystal"
          padding="md"
          interactive
          class="relative overflow-hidden transition-shadow duration-500 group-hover:shadow-[0_18px_42px_-14px_var(--accent-glow)]"
        >
          <!-- Weighted Cursor Specular Spotlight -->
          <div
            ref="spotlightRef"
            aria-hidden="true"
            class="pointer-events-none absolute inset-0 opacity-0 transition-opacity"
            style="
              --spot-x: 50%;
              --spot-y: 50%;
              background: radial-gradient(
                340px circle at calc(var(--spot-x) * 1px) calc(var(--spot-y) * 1px),
                color-mix(in srgb, var(--accent-primary) 16%, transparent),
                transparent 70%
              );
            "
          />

          <!-- Top Accent Edge Sheen -->
          <div
            aria-hidden="true"
            class="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-(--accent-primary)/60 to-transparent opacity-40 transition-opacity duration-500 group-hover:opacity-100"
          />

          <!-- Giant Watermark Index -->
          <span
            aria-hidden="true"
            class="pointer-events-none absolute -bottom-3 right-3 select-none font-mono text-6xl font-black tracking-tighter text-(--ink-primary)/[0.03] transition-all duration-500 group-hover:-translate-y-1 group-hover:text-(--accent-primary)/[0.08] sm:text-7xl"
          >
            {{ sequenceLabel }}
          </span>

          <!-- Mobile-Only Telemetry Header -->
          <div
            class="mb-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-(--glass-border) pb-3 md:hidden"
          >
            <div class="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <span class="inline-flex items-center gap-1.5 font-semibold text-(--accent-primary)">
                <span
                  v-if="item.isCurrent"
                  aria-hidden="true"
                  class="h-1.5 w-1.5 rounded-full bg-(--status-success) animate-pulse"
                />
                {{ periodLabel }}
              </span>
              <span v-if="durationLabel" class="text-(--ink-muted)"> · {{ durationLabel }} </span>
            </div>

            <span
              v-if="item.isCurrent"
              class="rounded border border-(--status-success)/40 bg-(--status-success)/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-(--status-success)"
            >
              Active
            </span>
          </div>

          <!-- Role, Company & Metadata Header -->
          <div class="relative flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
            <div class="space-y-1.5">
              <h3
                class="font-display text-lg font-bold tracking-tight text-(--ink-primary) transition-colors duration-300 group-hover:text-(--accent-primary) sm:text-xl"
              >
                {{ item.role }}
              </h3>

              <div class="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                <span
                  class="inline-flex items-center gap-1.5 rounded-md border border-(--glass-border-accent)/60 bg-(--accent-primary)/[0.07] px-2.5 py-0.5 font-semibold text-(--accent-primary)"
                >
                  <svg
                    aria-hidden="true"
                    class="h-3.5 w-3.5 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z" />
                    <path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" />
                    <path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2" />
                    <path d="M10 6h4" />
                    <path d="M10 10h4" />
                    <path d="M10 14h4" />
                    <path d="M10 18h4" />
                  </svg>
                  <span>{{ item.company }}</span>
                </span>

                <span
                  v-if="item.location"
                  class="inline-flex items-center gap-1 text-(--ink-muted)"
                >
                  <svg
                    aria-hidden="true"
                    class="h-3.5 w-3.5 shrink-0 opacity-80"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <path
                      d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"
                    />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                  <span>{{ item.location }}</span>
                </span>

                <span
                  v-if="item.workMode"
                  class="rounded-md border border-(--glass-border) bg-(--surface-subtle)/70 px-2 py-0.5 font-mono text-[11px] text-(--ink-secondary)"
                >
                  {{ item.workMode }}
                </span>
              </div>
            </div>

            <span
              class="hidden shrink-0 items-center gap-1.5 rounded-md border border-(--glass-border) bg-(--surface-subtle)/60 px-2.5 py-1 font-mono text-[10px] uppercase tracking-widest text-(--ink-muted) transition-colors group-hover:border-(--glass-border-accent) group-hover:text-(--accent-primary) sm:inline-flex"
            >
              <span class="h-1 w-1 rounded-full bg-(--accent-primary)" />
              #{{ sequenceLabel }}
            </span>
          </div>

          <!-- Role Summary -->
          <p class="relative mt-4 max-w-prose text-sm leading-relaxed text-(--ink-secondary)">
            {{ item.summary }}
          </p>

          <!-- Key Achievements -->
          <div
            v-if="item.achievements?.length"
            class="relative mt-4 border-t border-(--glass-border) pt-4"
          >
            <div class="mb-2.5 flex items-center gap-2">
              <span
                class="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-(--ink-muted)"
              >
                Key Impact
              </span>
              <span class="h-px flex-1 bg-gradient-to-r from-(--glass-border) to-transparent" />
            </div>

            <ul class="space-y-2.5 text-sm leading-relaxed text-(--ink-secondary)">
              <li
                v-for="(achievement, aIdx) in item.achievements"
                :key="aIdx"
                class="js-achievement group/item -mx-1.5 flex items-start gap-2.5 rounded-lg px-1.5 py-0.5 transition-colors hover:bg-(--glass-bg)/60 hover:text-(--ink-primary)"
              >
                <span
                  aria-hidden="true"
                  class="mt-2 h-1.5 w-1.5 shrink-0 rotate-45 bg-(--accent-primary)/75 transition-transform duration-300 group-hover/item:scale-125 group-hover/item:bg-(--accent-primary)"
                />
                <span>{{ achievement }}</span>
              </li>
            </ul>
          </div>

          <!-- Tech Stack -->
          <div
            v-if="item.techStack?.length"
            class="relative mt-4 flex flex-wrap items-center gap-1.5 border-t border-(--glass-border) pt-3.5"
          >
            <span class="mr-1 font-mono text-[10px] uppercase tracking-widest text-(--ink-muted)">
              Stack
            </span>
            <span
              v-for="tech in item.techStack"
              :key="tech"
              class="js-tech-pill cursor-default rounded-lg border border-(--glass-border) bg-(--glass-bg) px-2.5 py-0.5 font-mono text-[11px] text-(--ink-secondary) transition-all duration-200 hover:-translate-y-0.5 hover:border-(--accent-primary)/70 hover:bg-(--accent-primary)/10 hover:text-(--ink-primary) hover:shadow-[0_4px_12px_-4px_var(--accent-glow)]"
            >
              {{ tech }}
            </span>
          </div>
        </UiGlassCard>
      </div>
    </div>
  </li>
</template>