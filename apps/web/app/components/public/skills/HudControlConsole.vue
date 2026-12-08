<script setup lang="ts">
import type { SkillCategoryGroup } from '~/components/public/skills/types';

defineProps<{
  categories: SkillCategoryGroup[];
  activeIndex: number;
}>();

const emit = defineEmits<{
  select: [index: number];
}>();
</script>

<template>
  <!-- 3D CNC Mechanical Macro-Deck Chassis -->
  <div
    class="pointer-events-auto relative flex w-full max-w-[690px] flex-col justify-between rounded-2xl border border-(--glass-border-accent)/75 border-b-[7px] border-b-black/90 bg-(--glass-bg-strong) bg-[radial-gradient(120%_100%_at_50%_0%,var(--accent-glow),transparent_70%)] px-4 pt-2.5 pb-3.5 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.9),0_0_36px_-10px_var(--accent-glow),inset_0_1px_0_rgba(255,255,255,0.22),inset_0_-2px_4px_rgba(0,0,0,0.6)] [backface-visibility:hidden] [contain:layout_paint]"
    role="tablist"
    aria-label="Filter skills by category"
  >
    <!-- Top Specular CNC Chamfer -->
    <div
      class="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-(--accent-primary) to-transparent opacity-90"
    />

    <!-- 4 Corner Hex Screws -->
    <span
      aria-hidden="true"
      class="pointer-events-none absolute top-2 left-2 h-1.5 w-1.5 rounded-full border border-white/15 bg-black/70 shadow-[inset_0_1px_1px_rgba(255,255,255,0.25)]"
    />
    <span
      aria-hidden="true"
      class="pointer-events-none absolute top-2 right-2 h-1.5 w-1.5 rounded-full border border-white/15 bg-black/70 shadow-[inset_0_1px_1px_rgba(255,255,255,0.25)]"
    />
    <span
      aria-hidden="true"
      class="pointer-events-none absolute bottom-2 left-2 h-1.5 w-1.5 rounded-full border border-white/15 bg-black/70 shadow-[inset_0_1px_1px_rgba(255,255,255,0.25)]"
    />
    <span
      aria-hidden="true"
      class="pointer-events-none absolute right-2 bottom-2 h-1.5 w-1.5 rounded-full border border-white/15 bg-black/70 shadow-[inset_0_1px_1px_rgba(255,255,255,0.25)]"
    />

    <!-- Top Bezel Status & Layer LEDs -->
    <div class="flex items-center justify-between gap-3 px-2">
      <div class="flex min-w-0 items-center gap-2">
        <span
          class="inline-block h-2 w-2 shrink-0 rounded-xs bg-(--accent-primary) shadow-[0_0_8px_var(--accent-primary)]"
        />
        <span class="truncate font-mono text-[10px] font-semibold tracking-[0.2em] text-(--accent-primary) uppercase">
          MACRO-DECK // SKILL SELECTOR
        </span>
      </div>

      <!-- Layer Indicator LEDs + Module Count -->
      <div class="flex shrink-0 items-center gap-3">
        <div class="hidden items-center gap-1 sm:flex" aria-hidden="true">
          <span
            v-for="(group, idx) in categories"
            :key="`led-${group.category}`"
            class="h-1 w-2.5 rounded-full transition-all duration-200"
            :class="
              activeIndex === idx
                ? 'bg-(--accent-primary) shadow-[0_0_8px_var(--accent-primary)]'
                : 'bg-white/10'
            "
          />
        </div>
        <span class="font-mono text-[10px] tracking-wider text-(--ink-muted)">
          {{ categories.length }} {{ categories.length === 1 ? 'MODULE' : 'MODULES' }}
        </span>
      </div>
    </div>

    <!-- Recessed PCB Switch Plate -->
    <div
      class="relative mt-2 rounded-xl border border-black/80 bg-black/55 px-2.5 pt-2 pb-2 shadow-[inset_0_5px_14px_rgba(0,0,0,0.9),inset_0_0_0_1px_rgba(255,255,255,0.05)]"
    >
      <!-- Subtle Switch Plate Grid Texture -->
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 rounded-xl bg-[radial-gradient(rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:8px_8px] opacity-60"
      />

      <!-- Scrollable 3D Keycaps Row -->
      <div
        class="relative flex items-center gap-2.5 overflow-x-auto px-0.5 pt-0.5 pb-2 [scrollbar-color:rgba(255,255,255,0.18)_transparent] [scrollbar-width:thin]"
      >
        <button
          v-for="(group, index) in categories"
          :key="group.category"
          type="button"
          role="tab"
          :aria-selected="activeIndex === index"
          class="group relative inline-flex min-w-[84px] shrink-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl px-4 pt-1.5 pb-2 font-mono transition-all duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] select-none first:ml-auto last:mr-auto"
          :class="
            activeIndex === index
              ? 'translate-y-[3px] border border-(--accent-primary)/85 border-x-[2px] border-b-[3px] border-b-(--accent-primary)/45 bg-gradient-to-b from-(--accent-primary)/28 via-(--accent-primary)/14 to-black/75 text-(--accent-primary) shadow-[0_2px_8px_rgba(0,0,0,0.95),0_0_24px_-2px_var(--accent-glow),inset_0_1px_1px_rgba(255,255,255,0.4)] active:translate-y-[4.5px] active:border-b-[1.5px]'
              : 'translate-y-0 border border-white/15 border-x-[2px] border-b-[6px] border-b-black/95 bg-gradient-to-b from-white/[0.11] via-white/[0.04] to-black/60 text-(--ink-secondary) shadow-[0_6px_10px_-2px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.24)] hover:-translate-y-[1px] hover:border-(--glass-border-accent)/75 hover:border-b-black/95 hover:text-(--ink-primary) hover:shadow-[0_8px_16px_-2px_rgba(0,0,0,0.95),0_0_16px_-4px_var(--accent-glow),inset_0_1px_0_rgba(255,255,255,0.34)] active:translate-y-[4px] active:border-b-[2px] active:shadow-[0_1px_3px_rgba(0,0,0,0.95)]'
          "
          @click="emit('select', index)"
        >
          <!-- Concave Keycap Top Dish Highlight -->
          <span
            aria-hidden="true"
            class="pointer-events-none absolute inset-[2px] rounded-[9px] bg-[radial-gradient(100%_90%_at_50%_15%,rgba(255,255,255,0.12),transparent_70%)] opacity-80"
          />

          <!-- Centered Backlit Keycap LED Bar -->
          <span
            aria-hidden="true"
            class="relative h-1 w-5 rounded-full transition-all duration-200"
            :class="
              activeIndex === index
                ? 'bg-(--accent-primary) shadow-[0_0_8px_var(--accent-primary)]'
                : 'bg-white/15 group-hover:bg-(--accent-primary)/50'
            "
          />

          <!-- Single Clean Keycap Legend -->
          <span
            class="relative text-xs font-semibold tracking-tight whitespace-nowrap transition-all"
            :class="activeIndex === index ? 'drop-shadow-[0_0_8px_var(--accent-glow)]' : ''"
          >
            {{ group.category }}
          </span>

          <!-- South-Facing RGB Underglow Bleed -->
          <span
            aria-hidden="true"
            class="pointer-events-none absolute inset-x-1.5 -bottom-[5px] h-[3px] rounded-full blur-[2px] transition-opacity duration-200"
            :class="
              activeIndex === index
                ? 'bg-(--accent-primary) opacity-100'
                : 'bg-(--accent-primary) opacity-0 group-hover:opacity-45'
            "
          />
        </button>
      </div>
    </div>
  </div>
</template>