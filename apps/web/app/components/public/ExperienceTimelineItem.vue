<script setup lang="ts">
import type { WorkExperienceDto } from '@tara/contracts';
import { formatDateRange, formatDuration } from '~/utils/format';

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
</script>

<template>
  <li
    class="group relative grid grid-cols-[1.75rem_1fr] gap-x-3.5 md:grid-cols-[13.5rem_2.75rem_1fr] md:gap-x-0"
    :class="isLast ? '' : 'pb-8 sm:pb-10'"
  >
    <!-- Desktop Left Rail: Period, Duration & Active Telemetry -->
    <div class="hidden md:flex md:flex-col md:items-end md:pr-5 md:pt-4 md:text-right">
      <span
        class="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-medium tracking-wide backdrop-blur-md transition-colors"
        :class="
          item.isCurrent
            ? 'border-(--glass-border-accent) bg-(--glass-bg-strong) text-(--accent-primary) shadow-[0_0_16px_-4px_var(--accent-glow)]'
            : 'border-(--glass-border) bg-(--glass-bg) text-(--ink-primary)'
        "
      >
        <span
          v-if="item.isCurrent"
          aria-hidden="true"
          class="h-1.5 w-1.5 rounded-full bg-(--status-success) animate-pulse"
        />
        <span>{{ periodLabel }}</span>
      </span>

      <div class="mt-2 flex flex-wrap items-center justify-end gap-2 font-mono text-[11px]">
        <span v-if="durationLabel" class="text-(--ink-muted)">
          {{ durationLabel }}
        </span>
        <span
          v-if="item.isCurrent"
          class="rounded border border-(--status-success)/35 bg-(--status-success)/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-(--status-success)"
        >
          Active
        </span>
      </div>

      <span class="mt-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-(--ink-muted)/80">
        Milestone // {{ sequenceLabel }}
      </span>
    </div>

    <!-- Center / Mobile-Left Spine & Orbital Node -->
    <div class="relative flex justify-center">
      <!-- Upper Spine Segment (connects seamlessly to previous item) -->
      <span
        v-if="index > 0"
        aria-hidden="true"
        class="absolute left-1/2 top-0 h-6 w-px -translate-x-1/2 bg-(--glass-border)"
      />

      <!-- Lower Spine Segment (connects down to next item) -->
      <span
        v-if="!isLast"
        aria-hidden="true"
        class="absolute bottom-0 left-1/2 top-6 w-px -translate-x-1/2 bg-gradient-to-b from-(--accent-primary)/70 via-(--accent-secondary)/35 to-(--glass-border)"
      />

      <!-- Horizontal Connector Tick (Desktop) -->
      <span
        aria-hidden="true"
        class="pointer-events-none absolute left-1/2 top-7 hidden h-px w-1/2 bg-gradient-to-r from-(--accent-primary)/70 to-(--glass-border-accent) transition-opacity duration-300 group-hover:opacity-100 md:block"
        :class="item.isCurrent ? 'opacity-90' : 'opacity-50'"
      />

      <!-- Milestone Node -->
      <div class="relative z-10 mt-4.5 flex h-5 w-5 items-center justify-center">
        <span
          v-if="item.isCurrent"
          aria-hidden="true"
          class="absolute inset-0 rounded-full bg-(--accent-primary)/35 animate-ping"
        />
        <span
          aria-hidden="true"
          class="relative flex h-4 w-4 rotate-45 items-center justify-center rounded-[4px] border bg-(--surface-canvas) transition-all duration-300"
          :class="
            item.isCurrent
              ? 'border-(--accent-primary) shadow-[0_0_16px_var(--accent-glow)]'
              : 'border-(--glass-border-accent) group-hover:border-(--accent-primary) group-hover:shadow-[0_0_12px_var(--accent-glow)]'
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

    <!-- Right Column: Crystal Glass Milestone Card -->
    <div class="min-w-0 md:pl-3">
      <UiGlassCard variant="crystal" padding="md" interactive class="relative">
        <!-- Subtle Watermark Sequence -->
        <span
          aria-hidden="true"
          class="pointer-events-none absolute -bottom-2 right-3 select-none font-mono text-5xl font-black tracking-tighter text-(--ink-primary)/[0.035] transition-colors duration-500 group-hover:text-(--accent-primary)/[0.08] sm:text-6xl"
        >
          {{ sequenceLabel }}
        </span>

        <!-- Subtle Corner HUD Brackets on Hover -->
        <span
          aria-hidden="true"
          class="pointer-events-none absolute left-0 top-0 h-3 w-3 rounded-tl-xl border-l border-t border-(--accent-primary)/0 transition-colors duration-300 group-hover:border-(--accent-primary)/70"
        />
        <span
          aria-hidden="true"
          class="pointer-events-none absolute right-0 top-0 h-3 w-3 rounded-tr-xl border-r border-t border-(--accent-primary)/0 transition-colors duration-300 group-hover:border-(--accent-primary)/70"
        />

        <!-- Mobile-Only Period Bar -->
        <div class="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-(--glass-border) pb-3 md:hidden">
          <div class="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span class="inline-flex items-center gap-1.5 font-medium text-(--accent-primary)">
              <span
                v-if="item.isCurrent"
                aria-hidden="true"
                class="h-1.5 w-1.5 rounded-full bg-(--status-success) animate-pulse"
              />
              {{ periodLabel }}
            </span>
            <span v-if="durationLabel" class="text-(--ink-muted)">
              · {{ durationLabel }}
            </span>
          </div>

          <span
            v-if="item.isCurrent"
            class="rounded border border-(--status-success)/35 bg-(--status-success)/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-(--status-success)"
          >
            Active
          </span>
        </div>

        <!-- Role & Company Header -->
        <div class="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div class="space-y-1">
            <h3
              class="font-display text-lg font-bold tracking-tight text-(--ink-primary) transition-colors duration-200 group-hover:text-(--accent-primary) sm:text-xl"
            >
              {{ item.role }}
            </h3>

            <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm">
              <span class="inline-flex items-center gap-1.5 font-semibold text-(--accent-primary)">
                <svg
                  aria-hidden="true"
                  class="h-3.5 w-3.5 shrink-0 opacity-85"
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
                <span aria-hidden="true" class="text-(--glass-border-accent)">·</span>
                <svg
                  aria-hidden="true"
                  class="h-3.5 w-3.5 shrink-0 opacity-75"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                <span>{{ item.location }}</span>
              </span>

              <span
                v-if="item.workMode"
                class="inline-flex items-center gap-1.5"
              >
                <span aria-hidden="true" class="text-(--glass-border-accent)">·</span>
                <span class="rounded-md border border-(--glass-border) bg-(--surface-subtle)/60 px-2 py-0.5 font-mono text-[11px] text-(--ink-secondary)">
                  {{ item.workMode }}
                </span>
              </span>
            </div>
          </div>

          <span
            class="hidden shrink-0 rounded-md border border-(--glass-border) bg-(--surface-subtle)/50 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-(--ink-muted) sm:inline-flex"
          >
            #{{ sequenceLabel }}
          </span>
        </div>

        <!-- Role Summary -->
        <p class="mt-3.5 max-w-prose text-sm leading-relaxed text-(--ink-secondary)">
          {{ item.summary }}
        </p>

        <!-- Key Achievements -->
        <div
          v-if="item.achievements.length > 0"
          class="mt-4 border-t border-(--glass-border) pt-3.5"
        >
          <p class="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-(--ink-muted)">
            Key Impact
          </p>
          <ul class="space-y-2 text-sm leading-relaxed text-(--ink-secondary)">
            <li
              v-for="(achievement, aIdx) in item.achievements"
              :key="aIdx"
              class="flex items-start gap-2.5"
            >
              <span
                aria-hidden="true"
                class="mt-2 h-1.5 w-1.5 shrink-0 rotate-45 bg-(--accent-primary)"
              />
              <span>{{ achievement }}</span>
            </li>
          </ul>
        </div>

        <!-- Tech Stack -->
        <div
          v-if="item.techStack.length > 0"
          class="mt-4 flex flex-wrap items-center gap-1.5 border-t border-(--glass-border) pt-3.5"
        >
          <span class="mr-1 font-mono text-[10px] uppercase tracking-widest text-(--ink-muted)">
            Stack
          </span>
          <span
            v-for="tech in item.techStack"
            :key="tech"
            class="rounded-lg border border-(--glass-border) bg-(--glass-bg) px-2.5 py-0.5 font-mono text-[11px] text-(--ink-secondary) transition-colors hover:border-(--glass-border-accent) hover:text-(--ink-primary)"
          >
            {{ tech }}
          </span>
        </div>
      </UiGlassCard>
    </div>
  </li>
</template>
