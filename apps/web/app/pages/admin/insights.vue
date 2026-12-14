<script setup lang="ts">
import type {
  InsightsSyncState,
  PortfolioAssessmentDto,
  PortfolioInsightsOverviewResponse,
} from '@tara/contracts';
import { formatInsightsForExternalAi } from '~/utils/external-ai-handoff';

definePageMeta({
  layout: 'admin',
  middleware: 'auth',
});

useSeoMeta({
  title: 'Portfolio Insights — TARA Admin',
  robots: 'noindex, nofollow',
});

const insights = useInsights();
const toast = useAppToast();

const {
  data: overview,
  pending,
  error: loadError,
  refresh,
} = await useAsyncData<PortfolioInsightsOverviewResponse>('admin-insights', () =>
  insights.getOverview(),
);

const refreshing = ref(false);
const loadingAssessment = ref(false);
const selectedAssessmentId = ref<string | null>(null);
const historicalAssessment = ref<PortfolioAssessmentDto | null>(null);
const liveSyncOverride = ref<InsightsSyncState | null>(null);

const drawerOpen = ref(false);
const drawerTitle = ref('');
const drawerEvidenceIds = ref<string[]>([]);
const copyModalOpen = ref(false);

let disconnectSse: (() => void) | null = null;

const effectiveSyncState = computed<InsightsSyncState>(() => {
  return liveSyncOverride.value ?? overview.value?.syncState ?? 'EMPTY';
});

const activeAssessment = computed<PortfolioAssessmentDto | null>(() => {
  if (selectedAssessmentId.value && historicalAssessment.value) {
    return historicalAssessment.value;
  }
  return overview.value?.latestReadyAssessment ?? null;
});

const activeDeterministic = computed(() => {
  if (
    selectedAssessmentId.value &&
    historicalAssessment.value &&
    overview.value?.history[0]?.id !== selectedAssessmentId.value
  ) {
    return historicalAssessment.value.deterministicMetrics;
  }
  return overview.value?.deterministic ?? null;
});

const activeAiReport = computed(() => activeAssessment.value?.aiReport ?? null);

function handleOpenEvidence(title: string, evidenceIds: string[]) {
  drawerTitle.value = title;
  drawerEvidenceIds.value = evidenceIds;
  drawerOpen.value = true;
}

async function handleQuickCopyInsights() {
  if (!activeDeterministic.value) return;
  const text = formatInsightsForExternalAi(
    activeDeterministic.value,
    activeAiReport.value,
    activeAssessment.value
      ? {
          overallScore: activeAssessment.value.overallScore,
          provider: activeAssessment.value.provider,
          model: activeAssessment.value.model,
        }
      : null,
  );
  try {
    await navigator.clipboard.writeText(text);
    toast.success('Insights report copied', 'UUID-free Markdown ready to paste.');
  } catch {
    toast.error('Clipboard unavailable');
  }
}

async function handleSelectAssessment(assessmentId: string | null) {
  const latestId = overview.value?.history[0]?.id ?? null;
  if (!assessmentId || assessmentId === latestId) {
    selectedAssessmentId.value = null;
    historicalAssessment.value = null;
    return;
  }

  loadingAssessment.value = true;
  try {
    const loaded = await insights.getAssessment(assessmentId);
    selectedAssessmentId.value = assessmentId;
    historicalAssessment.value = loaded;
  } catch (err) {
    toast.fromError(err, 'Failed to load historical assessment');
  } finally {
    loadingAssessment.value = false;
  }
}

async function handleRefresh(force: boolean) {
  if (refreshing.value) return;
  refreshing.value = true;
  liveSyncOverride.value = 'RUNNING';
  try {
    await insights.refreshInsights(force);
    selectedAssessmentId.value = null;
    historicalAssessment.value = null;
    await refresh();
    liveSyncOverride.value = null;
    toast.success('Portfolio & Journal insights updated');
  } catch (err) {
    liveSyncOverride.value = null;
    await refresh();
    toast.fromError(err, 'Failed to evaluate portfolio insights');
  } finally {
    refreshing.value = false;
  }
}

onMounted(() => {
  disconnectSse = insights.connectSyncEvents((event) => {
    liveSyncOverride.value = event.syncState;
    if (event.syncState === 'UP_TO_DATE' || event.syncState === 'FAILED') {
      void refresh().finally(() => {
        liveSyncOverride.value = null;
      });
    }
  });
});

onUnmounted(() => {
  disconnectSse?.();
  disconnectSse = null;
});
</script>

<template>
  <div class="insights-page space-y-6">
    <div
      v-if="pending && !overview"
      class="flex min-h-64 items-center justify-center rounded-2xl border border-(--glass-border) bg-(--surface-elevated)/30"
    >
      <div class="flex items-center gap-3 text-sm text-(--ink-secondary)">
        <UIcon name="i-lucide-loader-circle" class="h-5 w-5 animate-spin text-tone-info" />
        <span>Computing published portfolio insights...</span>
      </div>
    </div>

    <UiGlassCard v-else-if="loadError && !overview" variant="crystal" padding="lg">
      <div class="flex flex-col items-center gap-3 py-6 text-center">
        <UIcon name="i-lucide-alert-triangle" class="h-8 w-8 text-tone-danger" />
        <p class="font-display text-base font-semibold text-(--ink-primary)">
          Unable to load Portfolio Insights
        </p>
        <p class="text-xs text-(--ink-secondary)">
          {{ loadError.message }}
        </p>
        <UButton color="primary" size="sm" @click="refresh()">
          Retry
        </UButton>
      </div>
    </UiGlassCard>

    <template v-else-if="overview && activeDeterministic">
      <AdminInsightsReadinessHeader
        :sync-state="effectiveSyncState"
        :is-llm-configured="overview.isLlmConfigured"
        :deterministic="activeDeterministic"
        :active-assessment="activeAssessment"
        :latest-attempt="overview.latestAttempt"
        :history="overview.history"
        :selected-assessment-id="selectedAssessmentId"
        :refreshing="refreshing"
        :loading-assessment="loadingAssessment"
        @refresh="handleRefresh"
        @select-assessment="handleSelectAssessment"
        @copy-for-ai="copyModalOpen = true"
        @quick-copy-insights="handleQuickCopyInsights"
      />

      <AdminInsightsPositioningCard
        :ai-report="activeAiReport"
        :is-running="effectiveSyncState === 'RUNNING'"
        @open-evidence="handleOpenEvidence"
      />

      <AdminInsightsSkillEvidenceMatrix
        :skill-matrix="activeDeterministic.skillMatrix"
      />

      <AdminInsightsDepthAnalyticsGrid
        :experience-depth="activeDeterministic.experienceDepth"
        :project-depth="activeDeterministic.projectDepth"
        :credentials-health="activeDeterministic.credentialsHealth"
        :ai-report="activeAiReport"
        @open-evidence="handleOpenEvidence"
      />

      <AdminInsightsJournalImpactCard
        :journal-metrics="activeDeterministic.journalMetrics"
        :ai-report="activeAiReport"
      />

      <AdminInsightsActionPlanAndHistory
        :deterministic="activeDeterministic"
        :ai-report="activeAiReport"
        :history="overview.history"
      />

      <AdminInsightsEvidenceDrawer
        v-model:open="drawerOpen"
        :title="drawerTitle"
        :evidence-ids="drawerEvidenceIds"
        :evidence-lookup="overview.evidenceLookup"
      />

      <AdminCareerAiExternalAiCopyModal
        v-model:open="copyModalOpen"
        default-preset="portfolio-audit"
        :insights-deterministic="activeDeterministic"
        :insights-ai-report="activeAiReport"
        :insights-meta="
          activeAssessment
            ? {
                overallScore: activeAssessment.overallScore,
                provider: activeAssessment.provider,
                model: activeAssessment.model,
              }
            : null
        "
        file-prefix="tara-portfolio-insights"
      />
    </template>
  </div>
</template>

<style scoped>
/* Nuxt UI semantic colours default to shade 500 in light mode, which is too
 * faint for the subtle/soft badges used across this dense dashboard.
 * Use AA-contrast shades in light mode; keep Nuxt UI's 400 defaults in dark. */
.insights-page {
  --ui-primary: var(--ui-color-primary-700);
  --ui-secondary: var(--ui-color-secondary-600);
  --ui-success: var(--ui-color-success-700);
  --ui-info: var(--ui-color-info-700);
  --ui-warning: var(--ui-color-warning-700);
  --ui-error: var(--ui-color-error-700);
}

:global(.dark) .insights-page {
  --ui-primary: var(--ui-color-primary-400);
  --ui-secondary: var(--ui-color-secondary-400);
  --ui-success: var(--ui-color-success-400);
  --ui-info: var(--ui-color-info-400);
  --ui-warning: var(--ui-color-warning-400);
  --ui-error: var(--ui-color-error-400);
}
</style>
