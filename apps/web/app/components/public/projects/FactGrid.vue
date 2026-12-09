<script setup lang="ts">
import type { ProjectDto } from '@tara/contracts';
import {
  PROJECT_CONTEXT_LABELS,
  projectDurationLabel,
  projectPeriodLabel,
  projectTeamLabel,
} from '~/utils/project-meta';

/**
 * At-a-glance project facts: timeline, context, team setup and the owner's role.
 * Facts without data are skipped, so legacy projects render only what they have.
 */
const props = withDefaults(
  defineProps<{
    project: ProjectDto;
    /** `wide` lays facts out in 4 columns on larger screens (full case-study page). */
    layout?: 'compact' | 'wide';
  }>(),
  { layout: 'compact' },
);

const facts = computed(() => {
  const p = props.project;
  const items: Array<{ key: string; label: string; value: string; detail?: string }> = [];

  const period = projectPeriodLabel(p);
  if (period) {
    items.push({ key: 'timeline', label: 'Timeline', value: period, detail: projectDurationLabel(p) });
  }
  items.push({
    key: 'context',
    label: 'Type',
    value: PROJECT_CONTEXT_LABELS[p.context],
    detail: p.organization ?? undefined,
  });
  items.push({ key: 'team', label: 'Team', value: projectTeamLabel(p.teamSize) });
  if (p.role) {
    items.push({ key: 'role', label: 'My Role', value: p.role });
  }
  return items;
});
</script>

<template>
  <dl
    class="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-(--glass-border) bg-(--glass-border)"
    :class="layout === 'wide' ? 'sm:grid-cols-4' : ''"
  >
    <div
      v-for="fact in facts"
      :key="fact.key"
      class="flex min-w-0 flex-col gap-1 bg-(--glass-bg) px-3.5 py-3"
    >
      <dt class="font-mono text-[10px] uppercase tracking-[0.18em] text-(--ink-muted)">
        {{ fact.label }}
      </dt>
      <dd class="text-sm font-semibold leading-snug text-(--ink-primary)">
        {{ fact.value }}
      </dd>
      <dd v-if="fact.detail" class="truncate text-xs text-(--ink-secondary)" :title="fact.detail">
        {{ fact.detail }}
      </dd>
    </div>
  </dl>
</template>
