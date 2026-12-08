<script setup lang="ts">
/** Shown when the public portfolio API fails before any data has loaded. */
defineProps<{
  message?: string;
}>();

defineEmits<{
  retry: [];
}>();
</script>

<template>
  <UiSectionFrame spacious>
    <UiGlassCard variant="hud" padding="lg">
      <div class="mx-auto max-w-lg space-y-4 text-center">
        <UiStatusBadge label="PORTFOLIO UNAVAILABLE" tone="warning" />
        <h1 class="font-display text-2xl font-bold text-(--ink-primary)">
          Unable to load public portfolio
        </h1>
        <p class="text-sm text-(--ink-secondary)">
          {{ message || 'The portfolio API did not return a published profile yet.' }}
        </p>
        <div class="flex flex-wrap justify-center gap-3 pt-1">
          <UiCrystalButton variant="primary" size="md" @click="$emit('retry')">
            Retry
          </UiCrystalButton>
          <UiCrystalButton to="/admin/login" variant="glass" size="md">
            Open Admin CMS
          </UiCrystalButton>
        </div>
      </div>
    </UiGlassCard>
  </UiSectionFrame>
</template>
