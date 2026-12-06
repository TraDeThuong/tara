<script setup lang="ts">
export type StatMetricStyle = 'glass-strip' | 'hud-counter' | 'floating-tile';

export interface StatMetricItem {
  value: string;
  label: string;
  meta?: string;
}

withDefaults(
  defineProps<{
    items: StatMetricItem[];
    styleVariant?: StatMetricStyle;
  }>(),
  {
    styleVariant: 'glass-strip',
  },
);
</script>

<template>
  <div
    v-if="styleVariant === 'glass-strip'"
    class="glass-crystal grid divide-y divide-(--glass-border) rounded-3xl sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4"
  >
    <div
      v-for="item in items"
      :key="item.label"
      class="flex flex-col justify-between gap-1.5 p-5"
    >
      <p class="font-display text-2xl font-extrabold tracking-tight text-crystal sm:text-3xl">
        {{ item.value }}
      </p>
      <p class="text-xs font-medium text-(--ink-primary)">{{ item.label }}</p>
      <p v-if="item.meta" class="font-mono text-[10px] text-(--ink-muted)">{{ item.meta }}</p>
    </div>
  </div>

  <div
    v-else-if="styleVariant === 'hud-counter'"
    class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
  >
    <div
      v-for="(item, idx) in items"
      :key="item.label"
      class="glass-panel glass-hud-frame rounded-xl p-4"
    >
      <div class="flex items-center justify-between font-mono text-[10px] text-(--accent-primary)">
        <span>SYS // 0{{ idx + 1 }}</span>
        <span v-if="item.meta">{{ item.meta }}</span>
      </div>
      <p class="mt-2 font-display text-2xl font-bold text-(--ink-primary)">{{ item.value }}</p>
      <p class="mt-1 text-xs text-(--ink-secondary)">{{ item.label }}</p>
    </div>
  </div>

  <div
    v-else
    class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
  >
    <div
      v-for="item in items"
      :key="item.label"
      class="glass-elevated rounded-2xl p-5 transition-transform duration-200 hover:-translate-y-0.5"
    >
      <p class="font-display text-2xl font-extrabold text-(--accent-primary)">{{ item.value }}</p>
      <p class="mt-1.5 text-xs font-semibold text-(--ink-primary)">{{ item.label }}</p>
      <p v-if="item.meta" class="mt-1 font-mono text-[11px] text-(--ink-muted)">{{ item.meta }}</p>
    </div>
  </div>
</template>
