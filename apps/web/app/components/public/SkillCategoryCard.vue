<script setup lang="ts">
import type { SkillDto } from '@tara/contracts';

/** One skill category card: title, skill count and proficiency chips. */
defineProps<{
  category: string;
  skills: SkillDto[];
}>();
</script>

<template>
  <UiGlassCard
    variant="crystal"
    padding="md"
    interactive
  >
    <div class="space-y-3.5">
      <div class="flex items-center justify-between border-b border-(--glass-border) pb-2.5">
        <h3 class="font-display text-base font-bold text-(--ink-primary)">
          {{ category }}
        </h3>
        <span class="font-mono text-[11px] text-(--ink-muted)">
          {{ skills.length }} {{ skills.length === 1 ? 'skill' : 'skills' }}
        </span>
      </div>
      <div class="flex flex-wrap gap-2">
        <UiSkillChip
          v-for="skill in skills"
          :key="skill.id"
          :name="skill.name"
          :proficiency="skill.proficiency"
          nested
        />
      </div>
    </div>
  </UiGlassCard>
</template>
