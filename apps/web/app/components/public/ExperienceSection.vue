<script setup lang="ts">
import type { WorkExperienceDto } from '@tara/contracts';

defineProps<{
  experiences: WorkExperienceDto[];
}>();
</script>

<template>
  <UiSectionFrame id="experience" fullscreen>
    <UiSectionHeader
      eyebrow="02 // Career Timeline"
      title="Work Experience"
      subtitle="Engineering roles, architecture ownership, and measurable product impact."
      style-variant="hud-split"
    />

    <ol v-if="experiences.length > 0" class="relative">
      <PublicExperienceTimelineItem
        v-for="(item, index) in experiences"
        :key="item.id"
        :item="item"
        :index="index"
        :is-last="index === experiences.length - 1"
        data-reveal
      />
    </ol>

    <UiEmptyState
      v-else
      title="No published experience entries yet"
      description="Career milestones will appear here once published."
    />
  </UiSectionFrame>
</template>
