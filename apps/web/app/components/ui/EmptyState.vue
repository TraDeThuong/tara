<script setup lang="ts">
withDefaults(
  defineProps<{
    title: string;
    description?: string;
  }>(),
  {
    description: undefined,
  },
);
</script>

<template>
  <UiGlassCard variant="hud" padding="lg" class="text-center">
    <div class="mx-auto max-w-md space-y-3">
      <div
        aria-hidden="true"
        class="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-(--glass-border-accent) bg-(--glass-bg-strong)"
      >
        <span class="h-3 w-3 rotate-45 rounded-[3px] bg-gradient-to-br from-(--accent-primary) to-(--accent-secondary)" />
      </div>
      <h3 class="font-display text-base font-semibold text-(--ink-primary)">
        {{ title }}
      </h3>
      <p v-if="description" class="text-sm text-(--ink-secondary)">
        {{ description }}
      </p>
      <div v-if="$slots.action" class="pt-2">
        <slot name="action" />
      </div>
    </div>
  </UiGlassCard>
</template>
