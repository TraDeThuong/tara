<script setup lang="ts">
import type { EducationDto } from '@tara/contracts';

defineProps<{
  education: EducationDto[];
}>();
</script>

<template>
  <UiSectionFrame id="education" fullscreen>
    <UiSectionHeader
      eyebrow="04 // Academic"
      title="Education"
      subtitle="Academic foundations and formal engineering studies."
      style-variant="hud-split"
    />

    <UiGlassCard variant="crystal" padding="lg" data-reveal>
      <div class="space-y-5">
        <div class="flex items-center justify-between border-b border-(--glass-border) pb-3">
          <h3 class="font-display text-lg font-bold text-(--ink-primary)">Education</h3>
          <span class="font-mono text-xs text-(--ink-muted)">{{ education.length }}</span>
        </div>

        <div v-if="education.length > 0" class="space-y-5">
          <PublicEducationItem
            v-for="item in education"
            :key="item.id"
            :item="item"
            data-reveal-line
          />
        </div>

        <UiEmptyState
          v-else
          title="No education entries published"
          description="Academic history will show here once published."
        />
      </div>
    </UiGlassCard>
  </UiSectionFrame>
</template>
