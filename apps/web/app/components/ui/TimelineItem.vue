<script setup lang="ts">
export type TimelineItemStyle = 'orbital-line' | 'hud-rail' | 'glass-step';

withDefaults(
  defineProps<{
    period: string;
    title: string;
    subtitle: string;
    description: string;
    tags?: string[];
    isLast?: boolean;
    styleVariant?: TimelineItemStyle;
  }>(),
  {
    tags: () => [],
    isLast: false,
    styleVariant: 'orbital-line',
  },
);
</script>

<template>
  <div v-if="styleVariant === 'hud-rail'" class="relative pl-7" :class="isLast ? '' : 'pb-6'">
    <span
      v-if="!isLast"
      aria-hidden="true"
      class="absolute bottom-0 left-[7px] top-4 w-px bg-(--glass-border-accent)"
    />
    <span
      aria-hidden="true"
      class="absolute left-0 top-1.5 h-4 w-4 rotate-45 border border-(--accent-primary) bg-(--surface-canvas)"
    />
    <div class="glass-panel glass-hud-frame rounded-xl p-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <p class="font-display text-sm font-bold text-(--ink-primary)">{{ title }}</p>
        <span class="font-mono text-[11px] text-(--accent-primary)">{{ period }}</span>
      </div>
      <p class="mt-0.5 font-mono text-xs text-(--ink-muted)">{{ subtitle }}</p>
      <p class="mt-2 text-xs leading-relaxed text-(--ink-secondary)">{{ description }}</p>
      <div v-if="tags.length" class="mt-3 flex flex-wrap gap-1.5">
        <span
          v-for="tag in tags"
          :key="tag"
          class="rounded border border-(--glass-border) bg-(--surface-subtle)/60 px-2 py-0.5 font-mono text-[10px] text-(--ink-secondary)"
        >
          {{ tag }}
        </span>
      </div>
    </div>
  </div>

  <div v-else-if="styleVariant === 'glass-step'" class="glass-crystal rounded-2xl p-5">
    <div class="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
      <div>
        <h4 class="font-display text-sm font-bold text-(--ink-primary)">{{ title }}</h4>
        <p class="text-xs font-medium text-(--accent-primary)">{{ subtitle }}</p>
      </div>
      <span class="self-start rounded-full border border-(--glass-border) bg-(--surface-subtle)/70 px-3 py-1 font-mono text-[11px] text-(--ink-muted) sm:self-center">
        {{ period }}
      </span>
    </div>
    <p class="mt-3 text-xs leading-relaxed text-(--ink-secondary)">{{ description }}</p>
    <div v-if="tags.length" class="mt-3 flex flex-wrap gap-1.5">
      <span
        v-for="tag in tags"
        :key="tag"
        class="rounded-full border border-(--glass-border) bg-(--glass-bg) px-2.5 py-0.5 font-mono text-[10px] text-(--ink-primary)"
      >
        {{ tag }}
      </span>
    </div>
  </div>

  <div v-else class="relative pl-8" :class="isLast ? '' : 'pb-7'">
    <span
      v-if="!isLast"
      aria-hidden="true"
      class="absolute bottom-0 left-[9px] top-5 w-px bg-gradient-to-b from-(--accent-primary) to-(--glass-border)"
    />
    <span
      aria-hidden="true"
      class="absolute left-0 top-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-(--glass-border-accent) bg-(--glass-bg-strong) shadow-[0_0_14px_-2px_var(--accent-glow)]"
    >
      <span class="h-2 w-2 rounded-full bg-(--accent-primary)" />
    </span>

    <div class="space-y-1.5">
      <span class="font-mono text-[11px] font-medium uppercase tracking-wider text-(--accent-primary)">
        {{ period }}
      </span>
      <h4 class="font-display text-base font-bold text-(--ink-primary)">
        {{ title }}
      </h4>
      <p class="text-xs font-medium text-(--ink-muted)">{{ subtitle }}</p>
      <p class="max-w-prose text-sm leading-relaxed text-(--ink-secondary)">
        {{ description }}
      </p>
      <div v-if="tags.length" class="flex flex-wrap gap-1.5 pt-1">
        <span
          v-for="tag in tags"
          :key="tag"
          class="rounded-lg border border-(--glass-border) bg-(--glass-bg) px-2.5 py-0.5 font-mono text-[10px] text-(--ink-secondary)"
        >
          {{ tag }}
        </span>
      </div>
    </div>
  </div>
</template>
