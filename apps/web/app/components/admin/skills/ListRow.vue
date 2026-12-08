<script setup lang="ts">
import type { SkillDto } from '@tara/contracts';

const props = defineProps<{
  skill: SkillDto;
  busy: boolean;
  /** Core Stack is full and this skill is not in it. */
  featureLocked: boolean;
  featureBusy?: boolean;
}>();

const emit = defineEmits<{
  toggle: [];
  feature: [];
  edit: [];
  delete: [];
}>();

const meta = computed(() => proficiencyMeta(props.skill.proficiency));
const isPublished = computed(() => props.skill.status === 'PUBLISHED');
</script>

<template>
  <div
    class="group flex flex-col justify-between gap-3 rounded-lg px-2 py-3.5 transition-colors hover:bg-(--surface-subtle)/60 sm:flex-row sm:items-center"
  >
    <div class="flex items-center gap-3.5">
      <div
        class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-(--glass-border) bg-(--surface-subtle)/60 font-mono text-xs font-bold text-(--ink-muted)"
      >
        {{ skill.sortOrder }}
      </div>
      <div class="space-y-1">
        <div class="flex flex-wrap items-center gap-2">
          <span class="font-display text-base font-bold text-(--ink-primary)">{{ skill.name }}</span>
          <UBadge v-if="skill.featured" color="warning" variant="soft" size="xs" icon="i-lucide-star">Core Stack</UBadge>
          <UBadge :color="meta.color" variant="soft" size="xs">{{ skill.proficiency }}</UBadge>
          <UBadge :color="isPublished ? 'success' : 'warning'" variant="subtle" size="xs">
            {{ skill.status }}
          </UBadge>
        </div>
        <p class="font-mono text-xs text-(--ink-muted)">Domain: {{ skill.category }}</p>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <AdminSkillsFeatureStar
        :featured="skill.featured"
        :locked="featureLocked"
        :busy="featureBusy"
        @toggle="emit('feature')"
      />
      <UButton
        size="xs"
        variant="soft"
        :color="isPublished ? 'warning' : 'success'"
        :loading="busy"
        @click="emit('toggle')"
      >
        {{ isPublished ? 'Unpublish' : 'Publish' }}
      </UButton>
      <UButton size="xs" variant="outline" color="neutral" icon="i-lucide-pencil" @click="emit('edit')">
        Edit
      </UButton>
      <UButton
        size="xs"
        variant="ghost"
        color="error"
        icon="i-lucide-trash-2"
        aria-label="Delete skill"
        @click="emit('delete')"
      />
    </div>
  </div>
</template>
