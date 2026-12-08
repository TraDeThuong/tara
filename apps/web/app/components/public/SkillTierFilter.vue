<script setup lang="ts">
import type { SkillProficiency } from '@tara/contracts';

export type SkillTierFilterValue = 'ALL' | SkillProficiency;

const props = defineProps<{
  counts?: Partial<Record<SkillTierFilterValue, number>>;
}>();

const activeFilter = defineModel<SkillTierFilterValue>({ required: true });

const filterOptions: Array<{
  value: SkillTierFilterValue;
  label: string;
  dotColor?: string;
}> = [
  { value: 'ALL', label: 'All Tiers' },
  { value: 'CORE', label: 'Core', dotColor: 'bg-emerald-400' },
  { value: 'PROFICIENT', label: 'Proficient', dotColor: 'bg-sky-400' },
  { value: 'EXPLORING', label: 'Exploring', dotColor: 'bg-amber-400' },
];
</script>

<template>
  <div
    class="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-(--glass-border) bg-(--glass-bg) p-1.5 backdrop-blur-md"
    role="group"
    aria-label="Filter skills by tier"
  >
    <button
      v-for="option in filterOptions"
      :key="option.value"
      type="button"
      :aria-pressed="activeFilter === option.value"
      class="group flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-1.5 font-mono text-xs font-medium transition-all duration-200 ease-out select-none active:scale-[0.97]"
      :class="
        activeFilter === option.value
          ? 'border border-(--glass-border-accent) bg-(--glass-bg-strong) text-(--accent-primary) shadow-[0_6px_18px_-6px_var(--accent-glow)]'
          : 'border border-transparent text-(--ink-secondary) hover:bg-white/[0.04] hover:text-(--ink-primary)'
      "
      @click="activeFilter = option.value"
    >
      <span
        v-if="option.dotColor"
        class="h-1.5 w-1.5 rounded-full transition-opacity"
        :class="[option.dotColor, activeFilter === option.value ? 'opacity-100' : 'opacity-50 group-hover:opacity-80']"
      />

      <span>{{ option.label }}</span>

      <!-- Count Pill -->
      <span
        v-if="props.counts?.[option.value] !== undefined"
        class="rounded-md px-1.5 py-0.5 text-[10px] leading-none transition-colors"
        :class="
          activeFilter === option.value
            ? 'bg-(--accent-primary)/15 text-(--accent-primary)'
            : 'bg-white/[0.06] text-(--ink-secondary) group-hover:text-(--ink-primary)'
        "
      >
        {{ props.counts[option.value] }}
      </span>
    </button>
  </div>
</template>