<script setup lang="ts">
import type {
  AnalyzeProgressEvent,
  CompatibilityAnalysisDto,
  CompatibilityAnalysisSummaryDto,
  EvidenceItem,
  JobDescriptionDto,
} from '@tara/contracts';
import {
  formatAnalysisCost,
  getAnalysisStaleReasons,
  getConfidenceColor,
  getScoreTone,
  resolveAnalyzedRequirement,
} from '~/utils/career-ai-format';
import { formatCompatibilityAnalysisForExternalAi } from '~/utils/external-ai-handoff';
import { formatDateTime } from '~/utils/format';

const props = defineProps<{
  jd: JobDescriptionDto;
  analyses: CompatibilityAnalysisSummaryDto[];
  selectedAnalysis: CompatibilityAnalysisDto | null;
  analyzing: boolean;
  loadingAnalysis: boolean;
  progressEvent: AnalyzeProgressEvent | null;
  cvVersionsCount: number;
}>();

const emit = defineEmits<{
  analyze: [forceReanalyze: boolean];
  'select-analysis': [analysisId: string];
}>();

const toast = useAppToast();

async function copyReport() {
  if (!props.selectedAnalysis) return;
  const text = formatCompatibilityAnalysisForExternalAi(props.selectedAnalysis);
  try {
    await navigator.clipboard.writeText(text);
    toast.success('Compatibility report copied', 'UUID-free Markdown ready to paste.');
  } catch {
    toast.error('Clipboard unavailable');
  }
}

type ReportTab = 'OVERVIEW' | 'REQUIREMENTS' | 'GAPS' | 'ROADMAP' | 'EVIDENCE';

const activeTab = ref<ReportTab>('OVERVIEW');
const evidenceSearch = ref('');
const drawerOpen = ref(false);
const activeEvidence = ref<EvidenceItem | null>(null);

const isReady = computed(() => props.jd.processingStatus === 'READY');

const runOptions = computed(() =>
  props.analyses.map((item, idx) => ({
    label: `#${item.runNumber ?? props.analyses.length - idx} · ${item.overallScore}/100 (${item.confidenceLevel}) · ${formatDateTime(item.createdAt)}`,
    value: item.id,
  })),
);

const selectedAnalysisId = computed({
  get: () => props.selectedAnalysis?.id ?? props.analyses[0]?.id,
  set: (value: string | undefined) => {
    if (value) emit('select-analysis', value);
  },
});

const progressSteps = computed(() => {
  const current = props.progressEvent?.stage;
  const order: Array<{ key: 'structuring' | 'evaluating' | 'scoring' | 'done'; label: string }> = [
    { key: 'structuring', label: '1. Snapshot & JD' },
    { key: 'evaluating', label: '2. LLM Evaluation' },
    { key: 'scoring', label: '3. Deterministic Scoring' },
    { key: 'done', label: '4. Complete' },
  ];

  const activeIndex =
    current === 'structuring'
      ? 0
      : current === 'evaluating'
        ? 1
        : current === 'scoring'
          ? 2
          : -1;

  return order.map((step, index) => ({
    ...step,
    state:
      index < activeIndex
        ? 'done'
        : index === activeIndex
          ? 'active'
          : 'pending',
  }));
});

const filteredEvidence = computed(() => {
  const list = props.selectedAnalysis?.reportJson.evidenceMap ?? [];
  const q = evidenceSearch.value.trim().toLowerCase();
  if (!q) return list;
  return list.filter(
    (item) =>
      item.evidenceId.toLowerCase().includes(q) ||
      item.requirementId.toLowerCase().includes(q) ||
      item.sourceType.toLowerCase().includes(q) ||
      item.quotedSnippet.toLowerCase().includes(q) ||
      item.connectionExplanation.toLowerCase().includes(q),
  );
});

const staleReasons = computed(() =>
  props.selectedAnalysis ? getAnalysisStaleReasons(props.selectedAnalysis, props.jd) : [],
);

const drawerRequirement = computed(() => {
  if (!activeEvidence.value || !props.selectedAnalysis) return null;
  return resolveAnalyzedRequirement(
    props.selectedAnalysis.reportJson,
    activeEvidence.value.requirementId,
  );
});

function openEvidenceById(evidenceId: string) {
  const item =
    props.selectedAnalysis?.reportJson.evidenceMap.find(
      (entry) => entry.evidenceId === evidenceId,
    ) ?? null;
  if (!item) return;
  activeEvidence.value = item;
  drawerOpen.value = true;
}

function openEvidenceItem(item: EvidenceItem) {
  activeEvidence.value = item;
  drawerOpen.value = true;
}

const tabs = computed<Array<{ key: ReportTab; label: string }>>(() => {
  const report = props.selectedAnalysis?.reportJson;
  return [
    { key: 'OVERVIEW', label: 'Overview & Scores' },
    {
      key: 'REQUIREMENTS',
      label: report
        ? `Requirements (${report.requirementResults?.length ?? report.matchedRequirements.length + report.partialMatches.length + report.missingRequirements.length})`
        : 'Requirements',
    },
    { key: 'GAPS', label: 'Gap Analysis' },
    {
      key: 'ROADMAP',
      label: report
        ? `Skill Roadmap (${report.skillDevelopmentRoadmap.length})`
        : 'Skill Roadmap',
    },
    {
      key: 'EVIDENCE',
      label: report ? `Evidence Map (${report.evidenceMap.length})` : 'Evidence Map',
    },
  ];
});
</script>

<template>
  <UiGlassCard variant="crystal" padding="none" class="overflow-hidden shadow-xl">
    <!-- Top Header / Controls -->
    <div class="border-b border-(--glass-border) bg-(--surface-elevated)/40 px-5 py-4 sm:px-6">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div class="flex items-center gap-3.5">
          <div
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-(--glass-border) bg-(--surface-elevated) text-primary-400 shadow-inner"
          >
            <UIcon name="i-lucide-radar" class="h-5.5 w-5.5" />
          </div>
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <h3 class="font-display text-lg font-bold tracking-tight text-(--ink-primary)">
                Compatibility Analysis (18-Section Report)
              </h3>
              <UBadge
                v-if="selectedAnalysis"
                :color="getScoreTone(selectedAnalysis.overallScore).badgeColor"
                variant="subtle"
                size="sm"
                class="font-mono font-semibold"
              >
                {{ selectedAnalysis.overallScore }}/100
              </UBadge>
              <UBadge
                v-if="selectedAnalysis"
                :color="getConfidenceColor(selectedAnalysis.confidenceLevel)"
                variant="soft"
                size="sm"
                class="font-mono"
              >
                {{ selectedAnalysis.confidenceLevel }} CONFIDENCE
              </UBadge>
            </div>
            <p class="mt-0.5 text-xs text-(--ink-secondary)">
              Single-pass LLM semantic matching + deterministic TypeScript weighted scoring & UUID grounding.
            </p>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <USelect
            v-if="analyses.length > 0"
            v-model="selectedAnalysisId"
            :items="runOptions"
            size="sm"
            class="w-64 font-mono text-xs"
            :disabled="analyzing || loadingAnalysis"
          />

          <UButton
            v-if="selectedAnalysis"
            color="neutral"
            variant="outline"
            size="md"
            icon="i-lucide-copy"
            @click="copyReport"
          >
            Copy Report
          </UButton>

          <UButton
            v-if="selectedAnalysis"
            color="neutral"
            variant="soft"
            size="md"
            icon="i-lucide-refresh-cw"
            :loading="analyzing"
            :disabled="!isReady"
            @click="emit('analyze', true)"
          >
            Re-analyze
          </UButton>

          <UButton
            color="primary"
            variant="solid"
            size="md"
            icon="i-lucide-sparkles"
            :loading="analyzing"
            :disabled="!isReady"
            @click="emit('analyze', false)"
          >
            {{ selectedAnalysis ? 'Analyze (Use Cache if Unchanged)' : 'Analyze Compatibility' }}
          </UButton>
        </div>
      </div>

      <UAlert
        v-if="!isReady"
        color="warning"
        variant="subtle"
        icon="i-lucide-alert-circle"
        class="mt-3"
        title="Confirm JD as READY First"
        description="Review the normalized JD text above and click Confirm Ready before running compatibility scoring."
      />

      <!-- Live SSE Progress Stepper -->
      <div
        v-if="analyzing"
        class="mt-4 rounded-xl border border-(--glass-border) bg-(--surface-elevated)/60 p-4"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="font-mono text-xs font-semibold text-primary-400">
            {{ progressEvent?.message ?? 'Connecting to compatibility stream...' }}
          </span>
          <span class="font-mono text-[11px] text-(--ink-muted)">SSE LIVE</span>
        </div>

        <div class="mt-3 grid gap-2 sm:grid-cols-4">
          <div
            v-for="step in progressSteps"
            :key="step.key"
            class="flex items-center gap-2 rounded-lg border px-3 py-2 font-mono text-xs"
            :class="
              step.state === 'done'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                : step.state === 'active'
                  ? 'border-primary-500/50 bg-primary-500/10 text-(--ink-primary)'
                  : 'border-(--glass-border) text-(--ink-muted)'
            "
          >
            <UIcon
              :name="
                step.state === 'done'
                  ? 'i-lucide-check-circle-2'
                  : step.state === 'active'
                    ? 'i-lucide-loader-2'
                    : 'i-lucide-circle'
              "
              class="h-3.5 w-3.5 shrink-0"
              :class="{ 'animate-spin': step.state === 'active' }"
            />
            <span>{{ step.label }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Body -->
    <div class="p-5 sm:p-6">
      <UiLoading
        v-if="loadingAnalysis && !selectedAnalysis"
        variant="section"
        label="Loading compatibility analysis report..."
      />

      <div
        v-else-if="!selectedAnalysis"
        class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-(--glass-border) bg-(--surface-elevated)/20 px-6 py-12 text-center"
      >
        <UIcon name="i-lucide-clipboard-check" class="mb-3 h-8 w-8 text-primary-400" />
        <h4 class="text-base font-bold text-(--ink-primary)">
          No Compatibility Analysis Yet
        </h4>
        <p class="mt-1.5 max-w-md text-xs leading-relaxed text-(--ink-secondary)">
          Run deterministic hybrid analysis to score your portfolio snapshot against this JD across 5 weighted categories and generate an evidence-grounded 18-section report.
        </p>
      </div>

      <div v-else class="space-y-5">
        <UAlert
          v-if="staleReasons.length > 0"
          color="warning"
          variant="subtle"
          icon="i-lucide-history"
          title="This report may be outdated"
        >
          <template #description>
            <ul class="mt-1 list-disc space-y-0.5 pl-4 text-xs">
              <li v-for="reason in staleReasons" :key="reason">{{ reason }}</li>
            </ul>
          </template>
        </UAlert>

        <!-- Telemetry Bar -->
        <div
          class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-(--glass-border) bg-(--surface-elevated)/30 px-4 py-2.5 font-mono text-[11px] text-(--ink-muted)"
        >
          <div class="flex flex-wrap items-center gap-3">
            <span>{{ selectedAnalysis.provider }} / {{ selectedAnalysis.model }}</span>
            <span>·</span>
            <span>Prompt {{ selectedAnalysis.promptVersion }}</span>
            <span>·</span>
            <span>Engine {{ selectedAnalysis.scoringEngineVersion ?? 'legacy' }}</span>
            <template v-if="selectedAnalysis.reportJson.scoringMeta?.usedAiDigest !== undefined">
              <span>·</span>
              <span>{{
                selectedAnalysis.reportJson.scoringMeta.usedAiDigest
                  ? 'AI Digest'
                  : 'Compact Profile'
              }}</span>
            </template>
            <span>·</span>
            <span>
              {{ selectedAnalysis.inputTokens.toLocaleString() }} in /
              {{ selectedAnalysis.outputTokens.toLocaleString() }} out tokens
            </span>
            <span>·</span>
            <span>{{ (selectedAnalysis.latencyMs / 1000).toFixed(1) }}s</span>
            <span>·</span>
            <span>{{ formatAnalysisCost(selectedAnalysis.estimatedCostUsd) }}</span>
          </div>
          <div class="flex items-center gap-3">
            <span>Snapshot {{ selectedAnalysis.profileSnapshotHash.slice(0, 10) }}</span>
            <span>·</span>
            <span>CV Versions: {{ cvVersionsCount }}</span>
          </div>
        </div>

        <!-- Tabs -->
        <div class="flex flex-wrap gap-1.5 border-b border-(--glass-border) pb-3">
          <UButton
            v-for="tab in tabs"
            :key="tab.key"
            size="sm"
            :color="activeTab === tab.key ? 'primary' : 'neutral'"
            :variant="activeTab === tab.key ? 'solid' : 'ghost'"
            @click="activeTab = tab.key"
          >
            {{ tab.label }}
          </UButton>
        </div>

        <AdminCareerAiCompatibilityOverviewTab
          v-if="activeTab === 'OVERVIEW'"
          :report="selectedAnalysis.reportJson"
        />

        <AdminCareerAiCompatibilityRequirementsTab
          v-else-if="activeTab === 'REQUIREMENTS'"
          :report="selectedAnalysis.reportJson"
          @select-evidence="openEvidenceById"
        />

        <AdminCareerAiCompatibilityGapAnalysisTab
          v-else-if="activeTab === 'GAPS'"
          :report="selectedAnalysis.reportJson"
        />

        <AdminCareerAiSkillRoadmapPanel
          v-else-if="activeTab === 'ROADMAP'"
          :items="selectedAnalysis.reportJson.skillDevelopmentRoadmap"
        />

        <!-- Section 17: Evidence Map Ledger -->
        <div v-else class="space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h4 class="font-display text-sm font-bold text-(--ink-primary)">
              17 // Grounded Evidence Map Ledger
            </h4>
            <UInput
              v-model="evidenceSearch"
              icon="i-lucide-search"
              placeholder="Search EV-ID, REQ-ID, snippet..."
              size="sm"
              class="w-full sm:w-64"
            />
          </div>

          <div
            v-if="filteredEvidence.length === 0"
            class="rounded-xl border border-dashed border-(--glass-border) py-10 text-center text-xs text-(--ink-muted)"
          >
            No verified evidence items found.
          </div>

          <div v-else class="grid gap-3 md:grid-cols-2">
            <button
              v-for="item in filteredEvidence"
              :key="item.evidenceId"
              type="button"
              class="rounded-xl border border-(--glass-border) bg-(--surface-elevated)/35 p-4 text-left transition hover:border-primary-500/50 hover:bg-(--surface-elevated)/60"
              @click="openEvidenceItem(item)"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-1.5">
                  <UBadge color="primary" variant="subtle" size="xs" class="font-mono">
                    {{ item.evidenceId }}
                  </UBadge>
                  <UBadge color="neutral" variant="soft" size="xs" class="font-mono">
                    {{ item.requirementId }}
                  </UBadge>
                </div>
                <UBadge color="success" variant="soft" size="xs" class="font-mono">
                  {{ item.sourceType }}
                </UBadge>
              </div>
              <p class="mt-2 line-clamp-2 text-xs italic text-(--ink-primary)">
                "{{ item.quotedSnippet }}"
              </p>
              <p class="mt-1.5 line-clamp-2 text-xs text-(--ink-secondary)">
                {{ item.connectionExplanation }}
              </p>
            </button>
          </div>
        </div>
      </div>
    </div>

    <AdminCareerAiEvidenceGroundingDrawer
      v-model:open="drawerOpen"
      :evidence="activeEvidence"
      :linked-requirement="drawerRequirement"
      :snapshot-json="selectedAnalysis?.profileSnapshotJson ?? {}"
    />
  </UiGlassCard>
</template>
