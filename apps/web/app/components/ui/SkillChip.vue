<script setup lang="ts">
import type { SkillProficiency } from '@tara/contracts';

export type SkillChipStyle = 'glass-pill' | 'hud-tag' | 'prism-outline' | 'meter-bar';

const props = withDefaults(
  defineProps<{
    name: string;
    proficiency?: SkillProficiency;
    styleVariant?: SkillChipStyle;
    /**
     * Set when the chip sits inside a surface that already applies backdrop-filter (e.g. UiGlassCard).
     * That surface is the chip's backdrop root, so its own blur would only re-blur the card's smooth
     * background: visually redundant, but still an extra render surface per chip.
     */
    nested?: boolean;
  }>(),
  {
    proficiency: 'PROFICIENT',
    styleVariant: 'glass-pill',
    nested: false,
  },
);

const blurClass = computed(() => (props.nested ? '' : 'backdrop-blur-md'));

const tierMeta = computed(() => {
  switch (props.proficiency) {
    case 'CORE':
      return {
        dot: 'bg-(--accent-primary)',
        label: 'CORE',
        percent: 92,
      };
    case 'EXPLORING':
      return {
        dot: 'bg-(--accent-secondary)',
        label: 'EXPLORING',
        percent: 48,
      };
    case 'PROFICIENT':
    default:
      return {
        dot: 'bg-(--status-success)',
        label: 'PROFICIENT',
        percent: 76,
      };
  }
});

const tierToneClass = computed(() => {
  switch (props.proficiency) {
    case 'CORE':
      return 'border-(--glass-border-accent) bg-(--glass-bg-strong) text-(--ink-primary) shadow-[0_4px_16px_-6px_var(--accent-glow)]';
    case 'EXPLORING':
      return 'border-(--glass-border) bg-(--glass-bg)/60 text-(--ink-secondary) border-dashed';
    case 'PROFICIENT':
    default:
      return 'border-(--glass-border) bg-(--glass-bg) text-(--ink-primary)';
  }
});
</script>

<template>
  <div
    v-if="styleVariant === 'meter-bar'"
    class="glass-panel min-w-[165px] space-y-1.5 rounded-xl px-3.5 py-2.5"
  >
    <div class="flex items-center justify-between gap-3 text-xs">
      <span class="font-medium text-(--ink-primary)">{{ name }}</span>
      <span class="font-mono text-[10px] text-(--accent-primary)">{{ tierMeta.label }}</span>
    </div>
    <div class="h-1.5 w-full overflow-hidden rounded-full bg-(--surface-subtle)">
      <div
        class="h-full rounded-full bg-gradient-to-r from-(--accent-primary) to-(--accent-secondary)"
        :style="{ width: `${tierMeta.percent}%` }"
      />
    </div>
  </div>

  <span
    v-else-if="styleVariant === 'hud-tag'"
    class="glass-chamfer-sm inline-flex items-center gap-2 border border-(--glass-border-accent) bg-(--glass-bg-strong) px-3 py-1.5 text-xs font-medium text-(--ink-primary)"
    :class="blurClass"
  >
    <span class="h-1.5 w-1.5 rotate-45" :class="tierMeta.dot" />
    <span>{{ name }}</span>
    <span class="font-mono text-[10px] tracking-wider text-(--accent-primary)">
      // {{ tierMeta.label }}
    </span>
  </span>

  <span
    v-else-if="styleVariant === 'prism-outline'"
    class="glass-prism-border inline-flex items-center gap-2 rounded-full bg-(--glass-bg)/70 px-3.5 py-1.5 text-xs font-medium text-(--ink-primary)"
    :class="blurClass"
  >
    <span class="h-1.5 w-1.5 rounded-full" :class="tierMeta.dot" />
    <span>{{ name }}</span>
    <span class="font-mono text-[10px] tracking-wider text-(--ink-muted)">
      {{ tierMeta.label }}
    </span>
  </span>

  <span
    v-else
    class="inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors"
    :class="[tierToneClass, blurClass]"
  >
    <span class="h-1.5 w-1.5 rounded-full" :class="tierMeta.dot" />
    <span>{{ name }}</span>
    <span class="font-mono text-[10px] tracking-wider text-(--ink-muted)">
      {{ tierMeta.label }}
    </span>
  </span>
</template>
