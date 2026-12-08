<script setup lang="ts">
import type { PortfolioEntityType } from '@tara/contracts';
import type { CategoryNavItem } from '~/components/ui/CategoryNav.vue';

export type RevisionEntityFilter = 'ALL' | PortfolioEntityType;

/** Entity-type rail (server-side filter) on the shared AdminFilterBar deck, with paging telemetry. */
defineProps<{
  total: number;
  page: number;
  totalPages: number;
}>();

const entityType = defineModel<RevisionEntityFilter>('entityType', { required: true });

const railModel = computed({
  get: () => entityType.value,
  set: (value: string) => {
    entityType.value = value as RevisionEntityFilter;
  },
});

const entityItems: CategoryNavItem[] = [
  { label: 'All Entities', value: 'ALL', icon: 'i-lucide-globe' },
  { label: 'Profile', value: 'PROFILE', icon: 'i-lucide-user-round' },
  { label: 'Skills', value: 'SKILL', icon: 'i-lucide-cpu' },
  { label: 'Experiences', value: 'WORK_EXPERIENCE', icon: 'i-lucide-briefcase' },
  { label: 'Projects', value: 'PROJECT', icon: 'i-lucide-layers' },
  { label: 'Education', value: 'EDUCATION', icon: 'i-lucide-graduation-cap' },
  { label: 'Certifications', value: 'CERTIFICATION', icon: 'i-lucide-award' },
  { label: 'Journal Story', value: 'JOURNAL_PROFILE', icon: 'i-lucide-compass' },
  { label: 'Journal Posts', value: 'JOURNAL_POST', icon: 'i-lucide-book-open-text' },
];
</script>

<template>
  <AdminFilterBar
    v-model:rail="railModel"
    :rail-items="entityItems"
    rail-label="ENTITY"
    rail-aria-label="Filter by entity type"
    :searchable="false"
  >
    <template #meta>
      <span class="font-mono text-xs text-(--ink-muted)">
        Total: {{ total }} revisions · Page {{ page }} / {{ totalPages }}
      </span>
    </template>
  </AdminFilterBar>
</template>
