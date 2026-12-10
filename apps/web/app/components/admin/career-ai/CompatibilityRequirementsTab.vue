<script setup lang="ts">
import type { CompatibilityReport } from '@tara/contracts';

const props = defineProps<{
  report: CompatibilityReport;
}>();

const emit = defineEmits<{
  'select-evidence': [evidenceId: string];
}>();

type ReqFilter = 'ALL' | 'MATCHED' | 'PARTIAL' | 'NOT_EVIDENCED' | 'NOT_MET';

const activeFilter = ref<ReqFilter>('ALL');
const searchQuery = ref('');

const counts = computed(() => {
  const notEvidenced = props.report.missingRequirements.filter(
    (item) => item.matchStatus === 'NOT_EVIDENCED',
  ).length;
  const notMet = props.report.missingRequirements.filter(
    (item) => item.matchStatus === 'NOT_MET',
  ).length;
  const matched = props.report.matchedRequirements.length;
  const partial = props.report.partialMatches.length;

  return {
    all: matched + partial + notEvidenced + notMet,
    matched,
    partial,
    notEvidenced,
    notMet,
  };
});

interface UnifiedRow {
  reqId: string;
  statement: string;
  kind: 'MATCHED' | 'PARTIAL' | 'NOT_EVIDENCED' | 'NOT_MET';
  evidenceIds?: string[];
  partialReason?: string | null;
  missingAspect?: string | null;
  importance?: 'MANDATORY' | 'PREFERRED';
  gapNote?: string | null;
}

const rows = computed<UnifiedRow[]>(() => {
  const evidenceIdsByReqId = new Map<string, string[]>();
  for (const item of props.report.evidenceMap) {
    const existing = evidenceIdsByReqId.get(item.requirementId);
    if (existing) {
      existing.push(item.evidenceId);
    } else {
      evidenceIdsByReqId.set(item.requirementId, [item.evidenceId]);
    }
  }

  const all: UnifiedRow[] = [
    ...props.report.matchedRequirements.map((item) => ({
      reqId: item.reqId,
      statement: item.statement,
      kind: 'MATCHED' as const,
      evidenceIds: item.evidenceIds,
    })),
    ...props.report.partialMatches.map((item) => ({
      reqId: item.reqId,
      statement: item.statement,
      kind: 'PARTIAL' as const,
      evidenceIds: evidenceIdsByReqId.get(item.reqId) ?? [],
      partialReason: item.partialReason,
      missingAspect: item.missingAspect,
    })),
    ...props.report.missingRequirements.map((item) => ({
      reqId: item.reqId,
      statement: item.statement,
      kind: item.matchStatus,
      importance: item.importance,
      gapNote: item.gapNote,
    })),
  ];

  all.sort((a, b) => a.reqId.localeCompare(b.reqId));

  const q = searchQuery.value.trim().toLowerCase();
  return all.filter((row) => {
    if (activeFilter.value !== 'ALL' && row.kind !== activeFilter.value) {
      return false;
    }
    if (!q) return true;
    return (
      row.reqId.toLowerCase().includes(q) ||
      row.statement.toLowerCase().includes(q) ||
      (row.partialReason?.toLowerCase().includes(q) ?? false) ||
      (row.missingAspect?.toLowerCase().includes(q) ?? false) ||
      (row.gapNote?.toLowerCase().includes(q) ?? false)
    );
  });
});

const filterOptions = computed<Array<{ key: ReqFilter; label: string; count: number }>>(() => [
  { key: 'ALL', label: 'All', count: counts.value.all },
  { key: 'MATCHED', label: 'Matched (Sec 4)', count: counts.value.matched },
  { key: 'PARTIAL', label: 'Partial (Sec 5)', count: counts.value.partial },
  { key: 'NOT_EVIDENCED', label: 'Not Evidenced (Sec 6)', count: counts.value.notEvidenced },
  { key: 'NOT_MET', label: 'Not Met (Sec 6)', count: counts.value.notMet },
]);
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap gap-1.5">
        <UButton
          v-for="opt in filterOptions"
          :key="opt.key"
          size="xs"
          :color="activeFilter === opt.key ? 'primary' : 'neutral'"
          :variant="activeFilter === opt.key ? 'solid' : 'soft'"
          class="font-mono"
          @click="activeFilter = opt.key"
        >
          {{ opt.label }} ({{ opt.count }})
        </UButton>
      </div>

      <UInput
        v-model="searchQuery"
        icon="i-lucide-search"
        placeholder="Filter requirements or notes..."
        size="sm"
        class="w-full sm:w-64"
      />
    </div>

    <div
      v-if="rows.length === 0"
      class="rounded-xl border border-dashed border-(--glass-border) py-10 text-center text-xs text-(--ink-muted)"
    >
      No requirement evaluations match the current filter.
    </div>

    <div v-else class="space-y-2.5">
      <div
        v-for="row in rows"
        :key="row.reqId"
        class="rounded-xl border border-(--glass-border) bg-(--surface-elevated)/35 p-4"
      >
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-mono text-xs font-bold text-(--ink-primary)">
              {{ row.reqId }}
            </span>

            <UBadge
              v-if="row.kind === 'MATCHED'"
              color="success"
              variant="subtle"
              size="xs"
              class="font-mono"
            >
              MATCHED
            </UBadge>
            <UBadge
              v-else-if="row.kind === 'PARTIAL'"
              color="warning"
              variant="subtle"
              size="xs"
              class="font-mono"
            >
              PARTIALLY MATCHED
            </UBadge>
            <UBadge
              v-else-if="row.kind === 'NOT_EVIDENCED'"
              color="info"
              variant="subtle"
              size="xs"
              class="font-mono"
            >
              NOT EVIDENCED
            </UBadge>
            <UBadge
              v-else
              color="error"
              variant="subtle"
              size="xs"
              class="font-mono"
            >
              NOT MET
            </UBadge>

            <UBadge
              v-if="row.importance"
              :color="row.importance === 'MANDATORY' ? 'warning' : 'neutral'"
              variant="soft"
              size="xs"
              class="font-mono"
            >
              {{ row.importance }}
            </UBadge>
          </div>

          <div
            v-if="row.evidenceIds && row.evidenceIds.length > 0"
            class="flex flex-wrap items-center gap-1.5"
          >
            <UButton
              v-for="evId in row.evidenceIds"
              :key="evId"
              size="xs"
              color="primary"
              variant="soft"
              icon="i-lucide-link-2"
              class="font-mono"
              @click="emit('select-evidence', evId)"
            >
              {{ evId }}
            </UButton>
          </div>
        </div>

        <p class="mt-2 text-sm leading-relaxed text-(--ink-primary)">
          {{ row.statement }}
        </p>

        <div
          v-if="row.kind === 'PARTIAL' && (row.partialReason || row.missingAspect)"
          class="mt-2.5 grid gap-2 border-t border-(--glass-border) pt-2.5 text-xs sm:grid-cols-2"
        >
          <div v-if="row.partialReason">
            <span class="font-semibold text-(--ink-muted)">Matched Aspect: </span>
            <span class="text-(--ink-secondary)">{{ row.partialReason }}</span>
          </div>
          <div v-if="row.missingAspect">
            <span class="font-semibold text-amber-500">Missing Aspect: </span>
            <span class="text-(--ink-secondary)">{{ row.missingAspect }}</span>
          </div>
        </div>

        <p
          v-if="row.gapNote"
          class="mt-2 border-t border-(--glass-border) pt-2 text-xs leading-relaxed text-(--ink-secondary)"
        >
          <span class="font-semibold text-(--ink-muted)">
            {{ row.kind === 'NOT_EVIDENCED' ? 'Evidence Note: ' : 'Gap Note: ' }}
          </span>
          {{ row.gapNote }}
        </p>
      </div>
    </div>
  </div>
</template>
