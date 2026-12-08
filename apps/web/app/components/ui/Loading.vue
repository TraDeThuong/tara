<script setup lang="ts">
export type LoadingVariant = 'inline' | 'section' | 'overlay';
export type LoadingSize = 'sm' | 'md' | 'lg';

const props = withDefaults(
  defineProps<{
    variant?: LoadingVariant;
    size?: LoadingSize;
    eyebrow?: string;
    label?: string;
    description?: string;
    /** Confine overlay mode to its nearest positioned parent instead of the viewport. */
    contained?: boolean;
  }>(),
  {
    variant: 'section',
    size: 'md',
    eyebrow: undefined,
    label: undefined,
    description: undefined,
    contained: false,
  },
);

const spinnerSizeClass = computed(() => {
  switch (props.size) {
    case 'sm':
      return 'h-5 w-5';
    case 'lg':
      return 'h-12 w-12';
    case 'md':
    default:
      return props.variant === 'inline' ? 'h-4 w-4' : 'h-9 w-9';
  }
});

const ringThicknessClass = computed(() => {
  if (props.size === 'sm' || props.variant === 'inline') {
    return 'border-[2px]';
  }
  return 'border-[2.5px]';
});
</script>

<template>
  <!-- Inline compact spinner -->
  <span
    v-if="variant === 'inline'"
    class="inline-flex items-center gap-2 text-xs text-(--ink-secondary)"
    role="status"
    aria-live="polite"
  >
    <span class="relative inline-flex shrink-0 items-center justify-center" :class="spinnerSizeClass" aria-hidden="true">
      <span
        class="absolute inset-0 animate-spin rounded-full border-(--accent-primary)/25 border-t-(--accent-primary)"
        :class="ringThicknessClass"
      />
      <span
        class="absolute inset-[22%] animate-spin rounded-full border-(--accent-secondary)/20 border-b-(--accent-secondary) [animation-direction:reverse] [animation-duration:1.4s]"
        :class="ringThicknessClass"
      />
    </span>
    <span v-if="label" class="font-medium text-(--ink-secondary)">{{ label }}</span>
  </span>

  <!-- Overlay blocking backdrop -->
  <div
    v-else-if="variant === 'overlay'"
    class="inset-0 z-[70] flex items-center justify-center bg-(--overlay-scrim) p-4 backdrop-blur-md"
    :class="contained ? 'absolute rounded-[inherit]' : 'fixed'"
    role="status"
    aria-live="polite"
    :aria-label="label || 'Loading'"
  >
    <div
      class="glass-crystal glass-prism-border flex w-full max-w-sm flex-col items-center gap-4 rounded-3xl px-7 py-8 text-center shadow-2xl"
    >
      <div class="relative flex items-center justify-center" :class="spinnerSizeClass" aria-hidden="true">
        <span
          class="absolute inset-0 animate-spin rounded-full border-(--accent-primary)/25 border-t-(--accent-primary)"
          :class="ringThicknessClass"
        />
        <span
          class="absolute inset-[22%] animate-spin rounded-full border-(--accent-secondary)/25 border-b-(--accent-secondary) [animation-direction:reverse] [animation-duration:1.4s]"
          :class="ringThicknessClass"
        />
        <span class="h-2 w-2 animate-pulse rounded-full bg-(--accent-primary)" />
      </div>

      <div class="space-y-1.5">
        <p
          v-if="eyebrow"
          class="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-(--accent-primary)"
        >
          {{ eyebrow }}
        </p>
        <p class="font-display text-sm font-bold tracking-tight text-(--ink-primary)">
          {{ label || 'Processing request...' }}
        </p>
        <p v-if="description" class="text-xs leading-relaxed text-(--ink-secondary)">
          {{ description }}
        </p>
      </div>
    </div>
  </div>

  <!-- Section centered loader -->
  <div
    v-else
    class="flex flex-col items-center justify-center gap-3.5 py-10 text-center"
    role="status"
    aria-live="polite"
    :aria-label="label || eyebrow || 'Loading content'"
  >
    <div class="relative flex items-center justify-center" :class="spinnerSizeClass" aria-hidden="true">
      <span
        class="absolute inset-0 animate-spin rounded-full border-(--accent-primary)/25 border-t-(--accent-primary)"
        :class="ringThicknessClass"
      />
      <span
        class="absolute inset-[22%] animate-spin rounded-full border-(--accent-secondary)/25 border-b-(--accent-secondary) [animation-direction:reverse] [animation-duration:1.4s]"
        :class="ringThicknessClass"
      />
      <span class="h-1.5 w-1.5 animate-pulse rounded-full bg-(--accent-primary)" />
    </div>

    <div class="max-w-md space-y-1">
      <p
        v-if="eyebrow"
        class="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-(--accent-primary)"
      >
        {{ eyebrow }}
      </p>
      <p v-if="label" class="text-sm font-medium text-(--ink-secondary)">
        {{ label }}
      </p>
      <p v-if="description" class="text-xs leading-relaxed text-(--ink-muted)">
        {{ description }}
      </p>
    </div>
  </div>
</template>
