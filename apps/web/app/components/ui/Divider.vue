<script setup lang="ts">
export type DividerStyle = 'crystal-beam' | 'hud-ticks' | 'hairline';

withDefaults(
  defineProps<{
    styleVariant?: DividerStyle;
    label?: string;
  }>(),
  {
    styleVariant: 'crystal-beam',
    label: undefined,
  },
);
</script>

<template>
  <div v-if="styleVariant === 'hud-ticks'" class="flex items-center gap-3 py-2" role="separator">
    <span class="h-1.5 w-1.5 rotate-45 bg-(--accent-primary)" />
    <div class="h-px flex-1 bg-gradient-to-r from-(--glass-border-accent) to-transparent" />
    <span v-if="label" class="font-mono text-[10px] uppercase tracking-[0.2em] text-(--ink-muted)">
      {{ label }}
    </span>
    <span v-else class="font-mono text-[10px] tracking-[0.2em] text-(--ink-muted)">//</span>
    <div class="h-px flex-1 bg-gradient-to-l from-(--glass-border-accent) to-transparent" />
    <span class="h-1.5 w-1.5 rotate-45 bg-(--accent-secondary)" />
  </div>

  <div v-else-if="styleVariant === 'hairline'" class="flex items-center gap-3 py-2" role="separator">
    <div class="h-px flex-1 bg-(--glass-border)" />
    <span v-if="label" class="font-mono text-[10px] uppercase tracking-widest text-(--ink-muted)">
      {{ label }}
    </span>
    <div v-if="label" class="h-px flex-1 bg-(--glass-border)" />
  </div>

  <div v-else class="flex items-center gap-4 py-2" role="separator">
    <div class="crystal-beam-divider flex-1" />
    <span v-if="label" class="font-mono text-[10px] uppercase tracking-[0.2em] text-(--accent-primary)">
      {{ label }}
    </span>
    <div v-if="label" class="crystal-beam-divider flex-1" />
  </div>
</template>
