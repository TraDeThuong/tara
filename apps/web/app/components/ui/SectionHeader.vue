<script setup lang="ts">
export type SectionHeaderStyle =
  | 'editorial'
  | 'crystal-display'
  | 'hud-split'
  | 'minimal-center';

const props = withDefaults(
  defineProps<{
    eyebrow?: string;
    title: string;
    subtitle?: string;
    align?: 'left' | 'center';
    styleVariant?: SectionHeaderStyle;
  }>(),
  {
    eyebrow: undefined,
    subtitle: undefined,
    align: 'left',
    styleVariant: 'editorial',
  },
);

const isCentered = computed(
  () => props.align === 'center' || props.styleVariant === 'minimal-center',
);
</script>

<template>
  <header
    v-if="styleVariant === 'hud-split'"
    class="mb-8 space-y-3"
  >
    <div class="flex items-center gap-3">
      <span
        v-if="eyebrow"
        data-reveal-eyebrow
        class="rounded-md border border-(--glass-border-accent) bg-(--glass-bg) px-2.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-(--accent-primary)"
      >
        {{ eyebrow }}
      </span>
      <div data-reveal-beam class="crystal-beam-divider flex-1" />
    </div>
    <div class="flex flex-col justify-between gap-2 md:flex-row md:items-end">
      <h2 data-reveal-title class="font-display text-2xl font-bold tracking-tight text-(--ink-primary) sm:text-3xl">
        {{ title }}
      </h2>
      <p v-if="subtitle" data-reveal-subtitle class="w-full max-w-md shrink-0 text-xs leading-relaxed text-(--ink-secondary) sm:text-sm">
        {{ subtitle }}
      </p>
    </div>
  </header>

  <header
    v-else
    class="mb-8 space-y-2.5"
    :class="isCentered ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl text-left'"
  >
    <p
      v-if="eyebrow"
      class="font-mono text-xs font-medium uppercase tracking-[0.18em] text-(--accent-primary)"
    >
      {{ eyebrow }}
    </p>
    <h2
      class="font-display text-2xl font-bold tracking-tight sm:text-3xl"
      :class="styleVariant === 'crystal-display' ? 'text-crystal' : 'text-(--ink-primary)'"
    >
      {{ title }}
    </h2>
    <p
      v-if="subtitle"
      class="text-sm leading-relaxed text-(--ink-secondary) sm:text-base"
    >
      {{ subtitle }}
    </p>
  </header>
</template>
