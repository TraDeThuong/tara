<script setup lang="ts">
import type { InsightsEvidenceRef, InsightsEvidenceSourceType } from '@tara/contracts';

const props = defineProps<{
  title: string;
  evidenceIds: string[];
  evidenceLookup: InsightsEvidenceRef[];
}>();

const open = defineModel<boolean>('open', { default: false });

const resolvedItems = computed(() => {
  const byId = new Map(props.evidenceLookup.map((item) => [item.sourceId, item]));
  return props.evidenceIds.map((id) => ({
    id,
    ref: byId.get(id) ?? null,
  }));
});

function adminRouteForType(sourceType: InsightsEvidenceSourceType, sourceId: string): string {
  switch (sourceType) {
    case 'PROFILE':
      return '/admin';
    case 'SKILL':
      return '/admin/skills';
    case 'EXPERIENCE':
      return '/admin/experiences';
    case 'PROJECT':
      return `/admin/projects/${sourceId}`;
    case 'EDUCATION':
      return '/admin/education';
    case 'CERTIFICATION':
      return '/admin/certifications';
    case 'JOURNAL_PROFILE':
    case 'JOURNAL_POST':
      return '/admin/journal';
  }
}
</script>

<template>
  <USlideover
    v-model:open="open"
    side="right"
    :title="title || 'Grounded Evidence'"
    description="Published Portfolio & Journal records verified for this evaluation."
  >
    <template #body>
      <div class="space-y-3">
        <div
          v-if="resolvedItems.length === 0"
          class="rounded-xl border border-(--glass-border) bg-(--surface-elevated)/40 p-4 text-sm text-(--ink-muted)"
        >
          No canonical evidence UUIDs were attached to this finding.
        </div>

        <div
          v-for="item in resolvedItems"
          :key="item.id"
          class="space-y-2 rounded-xl border border-(--glass-border) bg-(--surface-elevated)/40 p-4"
        >
          <template v-if="item.ref">
            <div class="flex items-center justify-between gap-2">
              <UBadge color="primary" variant="subtle" size="xs" class="font-mono">
                {{ item.ref.sourceType }}
              </UBadge>
              <UButton
                :to="adminRouteForType(item.ref.sourceType, item.ref.sourceId)"
                size="xs"
                color="neutral"
                variant="ghost"
                trailing-icon="i-lucide-arrow-up-right"
              >
                Open in CMS
              </UButton>
            </div>
            <p class="font-semibold text-(--ink-primary)">
              {{ item.ref.label }}
            </p>
            <p v-if="item.ref.sublabel" class="text-xs text-(--ink-secondary)">
              {{ item.ref.sublabel }}
            </p>
          </template>
          <template v-else>
            <UBadge color="neutral" variant="soft" size="xs" class="font-mono">
              SNAPSHOT ID
            </UBadge>
            <p class="text-xs text-(--ink-secondary)">
              Record from an earlier published snapshot (no longer in the current published set).
            </p>
          </template>
          <p class="break-all font-mono text-[11px] text-(--ink-muted)">
            {{ item.id }}
          </p>
        </div>
      </div>
    </template>
  </USlideover>
</template>
