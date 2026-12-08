<script setup lang="ts">
import type { SkillDto } from '@tara/contracts';
import type { SkillTierFilterValue } from '~/components/public/SkillTierFilter.vue';

const props = defineProps<{
  skills: SkillDto[];
}>();

const activeFilter = ref<SkillTierFilterValue>('ALL');

// A Core Stack click targets a category the tier filter may hide: show all tiers.
const spotlight = useSkillSpotlight();
watch(spotlight.request, (request) => {
  if (request) activeFilter.value = 'ALL';
});

const filteredSkills = computed(() => {
  if (activeFilter.value === 'ALL') {
    return props.skills;
  }
  return props.skills.filter((skill) => skill.proficiency === activeFilter.value);
});

const groupedSkills = computed(() => {
  const groups = new Map<string, SkillDto[]>();
  for (const skill of filteredSkills.value) {
    const existing = groups.get(skill.category);
    if (existing) {
      existing.push(skill);
    } else {
      groups.set(skill.category, [skill]);
    }
  }
  return Array.from(groups.entries()).map(([category, items]) => ({
    category,
    items,
  }));
});
</script>

<template>
  <UiSectionFrame id="skills" fullscreen max-width="wide">
    <UiSectionHeader
      eyebrow="01 // Capabilities"
      title="Technical Skills & Proficiency"
      subtitle="Core engineering foundations, daily production tools, and technologies actively explored."
      style-variant="hud-split"
      class="mb-4!"
    />

    <div v-if="skills.length > 0" class="space-y-3">
      <div class="flex items-center justify-between gap-4" data-reveal>
        <PublicSkillTierFilter v-model="activeFilter" />
        <PublicCoreStack :skills="skills" variant="strip" class="hidden min-w-0 lg:inline-flex" />
      </div>

      <PublicSkillsHudStage
        v-if="groupedSkills.length > 0"
        :categories="groupedSkills"
      />

      <UiEmptyState
        v-else
        title="No skills in this tier"
        description="Select another proficiency filter to inspect the rest of the stack."
      />
    </div>

    <UiEmptyState
      v-else
      title="No published skills yet"
      description="Published skills will appear here once curated in the Admin workspace."
    />
  </UiSectionFrame>
</template>
