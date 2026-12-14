<script setup lang="ts">
import type {
  CompatibilityReport,
  RequirementMatchStatus,
  RequirementStatusSource,
} from '@tara/contracts';

const props = defineProps<{
  report: CompatibilityReport;
}>();

const emit = defineEmits<{
  'select-evidence': [evidenceId: string];
}>();

type RowKind = 'MATCHED' | 'PARTIAL' | 'NOT_EVIDENCED' | 'NOT_MET' | 'NOT_APPLICABLE';
type ReqFilter = 'ALL' | RowKind;

const activeFilter = ref<ReqFilter>('ALL');
const searchQuery = ref('');

interface UnifiedRow {
  reqId: string;
  statement: string;
  kind: RowKind;
  category?: string;
  evidenceIds: string[];
  partialReason?: string | null;
  missingAspect?: string | null;
  importance?: 'MANDATORY' | 'PREFERRED';
  gapNote?: string | null;
  statusSource?: RequirementStatusSource;
  excludedFromScore?: boolean;
  scoringWeight?: number;
}

function toKind(status: RequirementMatchStatus): RowKind {
  return status === 'PARTIALLY_MATCHED' ? 'PARTIAL' : status;
}

const STATUS_SOURCE_LABEL: Partial<Record<RequirementStatusSource, string>> = {
  DOWNGRADED: 'Downgraded: no verified evidence',
  SYNTHESIZED: 'Omitted by model',
  RULE_NOT_APPLICABLE: 'Administrative (rule)',
  RULE_OVERRIDE: 'N/A rejected (rule)',
  RULE_CAPPED: 'Lowered: weak evidence',
  RULE_COMPUTED: 'Computed from your dates',
  OTHER_TRACK: 'Other track',
};

/** All rows, preferring the self-contained engine 2.0 `requirementResults`. */
const allRows = computed<UnifiedRow[]>(() => {
  const results = props.report.requirementResults;
  if (results && results.length > 0) {
    return results.map((item) => ({
      reqId: item.reqId,
      statement: item.statement,
      kind: toKind(item.matchStatus),
      category: item.category,
      evidenceIds: item.evidenceIds,
      partialReason: item.partialReason,
      missingAspect: item.missingAspect,
      importance: item.importance,
      gapNote: item.gapNote,
      statusSource: item.statusSource,
      excludedFromScore: item.excludedFromScore,
      scoringWeight: item.scoringWeight,
    }));
  }

  // Legacy reports (engine < 2.0.0): reconstruct from sections 4/5/6.
  const evidenceIdsByReqId = new Map<string, string[]>();
  for (const item of props.report.evidenceMap) {
    const existing = evidenceIdsByReqId.get(item.requirementId);
    if (existing) existing.push(item.evidenceId);
    else evidenceIdsByReqId.set(item.requirementId, [item.evidenceId]);
  }
  return [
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
      evidenceIds: [],
      importance: item.importance,
      gapNote: item.gapNote,
    })),
  ].sort((a, b) => a.reqId.localeCompare(b.reqId));
});

const counts = computed(() => {
  const count = (kind: RowKind) => allRows.value.filter((row) => row.kind === kind).length;
  return {
    all: allRows.value.length,
    matched: count('MATCHED'),
    partial: count('PARTIAL'),
    notEvidenced: count('NOT_EVIDENCED'),
    notMet: count('NOT_MET'),
    notApplicable: count('NOT_APPLICABLE'),
  };
});

const rows = computed<UnifiedRow[]>(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return allRows.value.filter((row) => {
    if (activeFilter.value !== 'ALL' && row.kind !== activeFilter.value) {
      return false;
    }
    if (!q) return true;
    return (
      row.reqId.toLowerCase().includes(q) ||
      row.statement.toLowerCase().includes(q) ||
      (row.category?.toLowerCase().includes(q) ?? false) ||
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
  ...(counts.value.notApplicable > 0
    ? [{ key: 'NOT_APPLICABLE' as const, label: 'Not Scored (N/A)', count: counts.value.notApplicable }]
    : []),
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
              v-else-if="row.kind === 'NOT_MET'"
              color="error"
              variant="subtle"
              size="xs"
              class="font-mono"
            >
              NOT MET
            </UBadge>
            <UBadge v-else color="neutral" variant="outline" size="xs" class="font-mono">
              N/A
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

            <span v-if="row.category" class="font-mono text-[11px] text-(--ink-muted)">
              {{ row.category }}
            </span>

            <UBadge
              v-if="row.statusSource && STATUS_SOURCE_LABEL[row.statusSource]"
              color="warning"
              variant="outline"
              size="xs"
              class="font-mono"
            >
              {{ STATUS_SOURCE_LABEL[row.statusSource] }}
            </UBadge>

            <UBadge
              v-if="row.excludedFromScore && row.kind !== 'NOT_APPLICABLE'"
              color="neutral"
              variant="outline"
              size="xs"
              class="font-mono"
            >
              Not scored
            </UBadge>
            <span
              v-else-if="row.scoringWeight !== undefined && !row.excludedFromScore"
              class="font-mono text-[11px] text-(--ink-muted)"
            >
              w {{ row.scoringWeight }}
            </span>
          </div>

          <div
            v-if="row.evidenceIds.length > 0"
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
