<script setup lang="ts">
import type {
  PortfolioAssessmentAiReport,
  PortfolioAssessmentHistoryPoint,
  PortfolioInsightsDeterministic,
} from '@tara/contracts';
import type { EChartsCoreOption } from 'echarts/core';
import { formatDateTime } from '~/utils/format';

const props = defineProps<{
  deterministic: PortfolioInsightsDeterministic;
  aiReport: PortfolioAssessmentAiReport | null;
  history: PortfolioAssessmentHistoryPoint[];
}>();

const chartTheme = useChartTheme();

// --- Interactive Filter for Audit Checklist ---
type SeverityFilter = 'ALL' | 'HIGH' | 'MEDIUM' | 'LOW';
const activeSeverity = ref<SeverityFilter>('ALL');

const filteredChecklist = computed(() => {
  if (activeSeverity.value === 'ALL') return props.deterministic.auditChecklist;
  return props.deterministic.auditChecklist.filter(
    (item) => item.severity === activeSeverity.value,
  );
});

const severityCounts = computed(() => {
  const counts = { ALL: props.deterministic.auditChecklist.length, HIGH: 0, MEDIUM: 0, LOW: 0 };
  for (const item of props.deterministic.auditChecklist) {
    if (item.severity === 'HIGH') counts.HIGH++;
    else if (item.severity === 'MEDIUM') counts.MEDIUM++;
    else counts.LOW++;
  }
  return counts;
});

// --- Executive KPI Computations ---
const latestHistory = computed(() => props.history[0] ?? null);
const previousHistory = computed(() => props.history[1] ?? null);

const scoreDelta = computed(() => {
  if (!latestHistory.value || !previousHistory.value) return null;
  return Number((latestHistory.value.overallScore - previousHistory.value.overallScore).toFixed(1));
});

const highPriorityActionCount = computed(
  () => props.aiReport?.priorityActionPlan.filter((a) => a.priority === 'HIGH').length ?? 0,
);

// --- Enhanced ECharts Timeline with Gradient Area & Glass Tooltip ---
const timelineOption = computed<EChartsCoreOption>(() => {
  const t = chartTheme.value;
  const textColor = t.inkSecondary;
  const gridLine = t.gridLine;

  const chronological = [...props.history].reverse();

  return {
    tooltip: {
      trigger: 'axis',
      backgroundColor: t.tooltipBg,
      borderColor: t.tooltipBorder,
      borderWidth: 1,
      padding: [10, 14],
      textStyle: {
        color: t.inkPrimary,
        fontSize: 12,
      },
      axisPointer: {
        type: 'line',
        lineStyle: {
          color: t.info,
          width: 1,
          type: 'dashed',
        },
      },
    },
    legend: {
      bottom: 0,
      icon: 'circle',
      itemWidth: 8,
      itemHeight: 8,
      itemGap: 16,
      textStyle: { color: textColor, fontSize: 11, fontWeight: 500 },
      data: ['Overall', 'Completeness', 'AI Readiness'],
    },
    grid: { left: 6, right: 12, top: 16, bottom: 36, containLabel: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: chronological.map((pt) =>
        new Date(pt.createdAt).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          timeZone: 'Asia/Ho_Chi_Minh',
        }),
      ),
      axisLabel: { color: textColor, fontSize: 10, margin: 10 },
      axisLine: { lineStyle: { color: gridLine } },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      min: 0,
      max: 100,
      splitNumber: 4,
      axisLabel: { color: textColor, fontSize: 10 },
      splitLine: { lineStyle: { color: gridLine, type: 'dashed' } },
    },
    series: [
      {
        name: 'Overall',
        type: 'line',
        smooth: 0.35,
        symbol: 'circle',
        symbolSize: 6,
        data: chronological.map((pt) => pt.overallScore),
        lineStyle: { color: t.info, width: 3 },
        itemStyle: { color: t.info, borderWidth: 2, borderColor: t.pointBorder },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: withAlpha(t.info, t.isDark ? 0.28 : 0.18) },
              { offset: 1, color: withAlpha(t.info, 0) },
            ],
          },
        },
      },
      {
        name: 'Completeness',
        type: 'line',
        smooth: 0.35,
        symbol: 'none',
        data: chronological.map((pt) => pt.completenessScore),
        lineStyle: { color: t.success, width: 2 },
        itemStyle: { color: t.success },
      },
      {
        name: 'AI Readiness',
        type: 'line',
        smooth: 0.35,
        symbol: 'none',
        data: chronological.map((pt) => pt.aiReadinessScore ?? 0),
        lineStyle: { color: t.accent, width: 2, type: 'dashed' },
        itemStyle: { color: t.accent },
      },
    ],
  };
});

function getSeverityAccent(severity: string) {
  if (severity === 'HIGH') return 'border-l-tone-danger';
  if (severity === 'MEDIUM') return 'border-l-tone-warning';
  return 'border-l-(--ink-muted)/50';
}

function getEntityIcon(entityType: string) {
  const type = entityType.toLowerCase();
  if (type.includes('project')) return 'i-lucide-folder-git-2';
  if (type.includes('experience') || type.includes('work')) return 'i-lucide-briefcase';
  if (type.includes('skill')) return 'i-lucide-cpu';
  return 'i-lucide-sparkles';
}
</script>

<template>
  <div class="space-y-6">
    <!-- Top KPI Command Strip -->
    <div class="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
      <!-- KPI 1: Overall Score -->
      <UiGlassCard variant="crystal" padding="sm" class="relative overflow-hidden">
        <div class="flex items-start justify-between">
          <div>
            <p class="text-[11px] font-medium uppercase tracking-wider text-(--ink-muted)">
              Readiness Score
            </p>
            <div class="mt-1 flex items-baseline gap-2">
              <span class="font-display text-2xl font-extrabold tracking-tight text-(--ink-primary)">
                {{ latestHistory ? `${latestHistory.overallScore}` : '—' }}
              </span>
              <span v-if="latestHistory" class="text-xs text-(--ink-muted)">/ 100</span>
              <span
                v-if="scoreDelta !== null && scoreDelta !== 0"
                :class="[
                  'inline-flex items-center rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold',
                  scoreDelta > 0
                    ? 'bg-tone-success/15 text-tone-success'
                    : 'bg-tone-danger/15 text-tone-danger',
                ]"
              >
                {{ scoreDelta > 0 ? `+${scoreDelta}` : scoreDelta }}
              </span>
            </div>
          </div>
          <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-tone-info/10 text-tone-info">
            <UIcon name="i-lucide-gauge" class="h-4 w-4" />
          </div>
        </div>
      </UiGlassCard>

      <!-- KPI 2: Audit Open Items -->
      <UiGlassCard variant="crystal" padding="sm" class="relative overflow-hidden">
        <div class="flex items-start justify-between">
          <div>
            <p class="text-[11px] font-medium uppercase tracking-wider text-(--ink-muted)">
              Audit Issues
            </p>
            <div class="mt-1 flex items-baseline gap-2">
              <span class="font-display text-2xl font-extrabold tracking-tight text-(--ink-primary)">
                {{ severityCounts.ALL }}
              </span>
              <span
                v-if="severityCounts.HIGH > 0"
                class="font-mono text-[11px] font-medium text-tone-danger"
              >
                {{ severityCounts.HIGH }} critical
              </span>
              <span v-else class="font-mono text-[11px] text-tone-success">
                Healthy
              </span>
            </div>
          </div>
          <div
            :class="[
              'flex h-8 w-8 items-center justify-center rounded-lg',
              severityCounts.HIGH > 0
                ? 'bg-tone-danger/10 text-tone-danger'
                : 'bg-tone-success/10 text-tone-success',
            ]"
          >
            <UIcon name="i-lucide-shield-check" class="h-4 w-4" />
          </div>
        </div>
      </UiGlassCard>

      <!-- KPI 3: AI Action Plan -->
      <UiGlassCard variant="crystal" padding="sm" class="relative overflow-hidden">
        <div class="flex items-start justify-between">
          <div>
            <p class="text-[11px] font-medium uppercase tracking-wider text-(--ink-muted)">
              AI Action Items
            </p>
            <div class="mt-1 flex items-baseline gap-2">
              <span class="font-display text-2xl font-extrabold tracking-tight text-(--ink-primary)">
                {{ aiReport?.priorityActionPlan.length ?? 0 }}
              </span>
              <span v-if="highPriorityActionCount > 0" class="font-mono text-[11px] text-tone-warning">
                {{ highPriorityActionCount }} high impact
              </span>
            </div>
          </div>
          <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-tone-accent/10 text-tone-accent">
            <UIcon name="i-lucide-sparkles" class="h-4 w-4" />
          </div>
        </div>
      </UiGlassCard>

      <!-- KPI 4: Market JD Fit -->
      <UiGlassCard variant="crystal" padding="sm" class="relative overflow-hidden">
        <div class="flex items-start justify-between">
          <div>
            <p class="text-[11px] font-medium uppercase tracking-wider text-(--ink-muted)">
              Avg Market JD Fit
            </p>
            <div class="mt-1 flex items-baseline gap-2">
              <span class="font-display text-2xl font-extrabold tracking-tight text-(--ink-primary)">
                {{
                  deterministic.careerAiCrossSignals.analyzedJdCount > 0
                    ? `${deterministic.careerAiCrossSignals.averageJdScore}%`
                    : '—'
                }}
              </span>
              <span class="text-[11px] text-(--ink-muted)">
                ({{ deterministic.careerAiCrossSignals.analyzedJdCount }} JDs)
              </span>
            </div>
          </div>
          <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-tone-info/10 text-tone-info">
            <UIcon name="i-lucide-target" class="h-4 w-4" />
          </div>
        </div>
      </UiGlassCard>
    </div>

    <!-- Main 12-Column Workspace -->
    <div class="grid gap-6 lg:grid-cols-12">
      <!-- Left Column (7 cols): Rule-Based Audit + AI Priority Action Plan -->
      <div class="space-y-6 lg:col-span-7">
        <!-- 1. Rule-Based Completeness Audit -->
        <UiGlassCard variant="crystal" padding="md">
          <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-2.5">
              <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-tone-info/10 text-tone-info">
                <UIcon name="i-lucide-list-checks" class="h-4 w-4" />
              </div>
              <div>
                <h2 class="font-display text-base font-bold text-(--ink-primary)">
                  Rule-Based Completeness Audit
                </h2>
                <p class="text-[11px] text-(--ink-muted)">
                  Deterministic structural checks across portfolio sections
                </p>
              </div>
            </div>

            <!-- Interactive Filter Pills -->
            <div
              v-if="deterministic.auditChecklist.length > 0"
              class="flex items-center gap-1 rounded-lg border border-(--glass-border) bg-(--surface-elevated)/50 p-1"
            >
              <button
                v-for="tab in (['ALL', 'HIGH', 'MEDIUM', 'LOW'] as const)"
                :key="tab"
                type="button"
                :class="[
                  'rounded-md px-2 py-1 font-mono text-[10px] font-semibold transition-all',
                  activeSeverity === tab
                    ? 'bg-tone-info/20 text-tone-info shadow-xs'
                    : 'text-(--ink-muted) hover:text-(--ink-primary)',
                ]"
                @click="activeSeverity = tab"
              >
                {{ tab }} ({{ severityCounts[tab] }})
              </button>
            </div>
          </div>

          <!-- Empty / All Passed State -->
          <div
            v-if="deterministic.auditChecklist.length === 0"
            class="flex items-center gap-3 rounded-xl border border-tone-success/30 bg-tone-success/10 p-4 text-tone-success"
          >
            <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tone-success/20">
              <UIcon name="i-lucide-check-circle-2" class="h-5 w-5" />
            </div>
            <div>
              <p class="text-xs font-bold">100% Rule Compliance</p>
              <p class="text-[11px] opacity-90">
                All deterministic completeness rules pass cleanly. Ready for AI synthesis.
              </p>
            </div>
          </div>

          <!-- Filtered Empty State -->
          <div
            v-else-if="filteredChecklist.length === 0"
            class="rounded-xl border border-dashed border-(--glass-border) p-6 text-center text-xs text-(--ink-muted)"
          >
            No issues found under <span class="font-mono font-semibold">{{ activeSeverity }}</span> severity.
          </div>

          <!-- Checklist Items -->
          <div v-else class="space-y-2.5">
            <div
              v-for="item in filteredChecklist"
              :key="item.id"
              :class="[
                'group flex flex-col gap-3 rounded-xl border border-(--glass-border) border-l-4 bg-(--surface-elevated)/35 p-3.5 transition-all duration-200 hover:border-tone-info/40 hover:bg-(--surface-elevated)/65 sm:flex-row sm:items-center sm:justify-between',
                getSeverityAccent(item.severity),
              ]"
            >
              <div class="space-y-1">
                <div class="flex flex-wrap items-center gap-2">
                  <UBadge
                    :color="item.severity === 'HIGH' ? 'error' : item.severity === 'MEDIUM' ? 'warning' : 'neutral'"
                    variant="subtle"
                    size="xs"
                    class="font-mono font-semibold"
                  >
                    {{ item.severity }}
                  </UBadge>
                  <span class="text-xs font-bold text-(--ink-primary)">
                    {{ item.title }}
                  </span>
                </div>
                <p class="text-xs leading-relaxed text-(--ink-secondary)">
                  {{ item.detail }}
                </p>
              </div>

              <UButton
                :to="item.fixPath"
                size="xs"
                color="primary"
                variant="soft"
                trailing-icon="i-lucide-arrow-right"
                class="shrink-0 self-start transition-transform group-hover:translate-x-0.5 sm:self-center"
              >
                Resolve
              </UButton>
            </div>
          </div>
        </UiGlassCard>

        <!-- 2. AI Priority Action Plan -->
        <UiGlassCard variant="crystal" padding="md">
          <div class="mb-4 flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5">
              <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-tone-accent/10 text-tone-accent">
                <UIcon name="i-lucide-rocket" class="h-4 w-4" />
              </div>
              <div>
                <h2 class="font-display text-base font-bold text-(--ink-primary)">
                  AI Priority Action Plan
                </h2>
                <p class="text-[11px] text-(--ink-muted)">
                  High-leverage improvements ranked by recruiter & ATS impact
                </p>
              </div>
            </div>
            <UBadge v-if="aiReport?.priorityActionPlan.length" color="primary" variant="subtle" size="xs" class="font-mono">
              {{ aiReport.priorityActionPlan.length }} steps
            </UBadge>
          </div>

          <div
            v-if="!aiReport || aiReport.priorityActionPlan.length === 0"
            class="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-(--glass-border) p-8 text-center"
          >
            <UIcon name="i-lucide-wand-2" class="h-6 w-6 text-(--ink-muted)" />
            <p class="text-xs font-medium text-(--ink-secondary)">No AI Action Plan Generated Yet</p>
            <p class="max-w-xs text-[11px] text-(--ink-muted)">
              Run an AI evaluation to receive step-by-step strategic recommendations tailored to your portfolio.
            </p>
          </div>

          <div v-else class="space-y-3">
            <div
              v-for="(action, idx) in aiReport.priorityActionPlan"
              :key="idx"
              class="group relative flex flex-col gap-3 rounded-xl border border-(--glass-border) bg-(--surface-elevated)/35 p-4 transition-all duration-200 hover:border-tone-accent/40 hover:bg-(--surface-elevated)/65 sm:flex-row sm:items-start sm:justify-between"
            >
              <div class="flex items-start gap-3.5">
                <!-- Step Number Pill -->
                <div
                  class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-(--glass-border) bg-(--surface-elevated) font-mono text-xs font-bold text-(--ink-primary)"
                >
                  {{ String(idx + 1).padStart(2, '0') }}
                </div>

                <div class="space-y-1.5">
                  <div class="flex flex-wrap items-center gap-2">
                    <UBadge
                      :color="action.priority === 'HIGH' ? 'error' : action.priority === 'MEDIUM' ? 'warning' : 'neutral'"
                      variant="subtle"
                      size="xs"
                      class="font-mono font-semibold"
                    >
                      {{ action.priority }}
                    </UBadge>
                    <UBadge color="primary" variant="soft" size="xs" class="font-mono">
                      {{ action.category }}
                    </UBadge>
                    <span class="text-xs font-bold text-(--ink-primary)">
                      {{ action.title }}
                    </span>
                  </div>

                  <p class="text-xs leading-relaxed text-(--ink-secondary)">
                    {{ action.rationale }}
                  </p>

                  <!-- Highlighted Expected Impact Callout -->
                  <div
                    class="inline-flex items-center gap-1.5 rounded-md border border-tone-success/20 bg-tone-success/10 px-2.5 py-1 font-mono text-[11px] text-tone-success"
                  >
                    <UIcon name="i-lucide-trending-up" class="h-3.5 w-3.5 shrink-0" />
                    <span>{{ action.expectedImpact }}</span>
                  </div>
                </div>
              </div>

              <UButton
                :to="action.targetPath"
                size="xs"
                color="neutral"
                variant="soft"
                trailing-icon="i-lucide-arrow-up-right"
                class="shrink-0 self-end sm:self-start"
              >
                Open
              </UButton>
            </div>
          </div>
        </UiGlassCard>
      </div>

      <!-- Right Column (5 cols): Growth Timeline + Career AI Signals + Activity Feed -->
      <div class="space-y-6 lg:col-span-5">
        <!-- 3. Growth Timeline Chart -->
        <UiGlassCard variant="crystal" padding="md">
          <div class="mb-3 flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5">
              <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-tone-info/10 text-tone-info">
                <UIcon name="i-lucide-trending-up" class="h-4 w-4" />
              </div>
              <div>
                <h2 class="font-display text-base font-bold text-(--ink-primary)">
                  Growth Trajectory
                </h2>
                <p class="text-[11px] text-(--ink-muted)">
                  Score progression across evaluation milestones
                </p>
              </div>
            </div>
          </div>

          <div
            v-if="history.length === 0"
            class="flex h-52 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-(--glass-border) p-4 text-center"
          >
            <UIcon name="i-lucide-line-chart" class="h-6 w-6 text-(--ink-muted)" />
            <p class="max-w-xs text-xs text-(--ink-muted)">
              Your readiness score trend across publish milestones will chart here once evaluations are recorded.
            </p>
          </div>
          <AdminInsightsEChartBox v-else :option="timelineOption" height-class="h-60" />
        </UiGlassCard>

        <!-- 4. Career AI Market Signals -->
        <UiGlassCard variant="crystal" padding="md">
          <div class="mb-3.5 flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5">
              <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-tone-warning/10 text-tone-warning">
                <UIcon name="i-lucide-radar" class="h-4 w-4" />
              </div>
              <div>
                <h2 class="font-display text-base font-bold text-(--ink-primary)">
                  Career AI Market Signals
                </h2>
                <p class="text-[11px] text-(--ink-muted)">
                  Cross-JD skill gap intelligence
                </p>
              </div>
            </div>
            <UButton
              to="/admin/career-ai"
              size="xs"
              color="primary"
              variant="ghost"
              trailing-icon="i-lucide-arrow-right"
            >
              Career AI
            </UButton>
          </div>

          <div
            v-if="deterministic.careerAiCrossSignals.analyzedJdCount === 0"
            class="rounded-xl border border-dashed border-(--glass-border) p-4 text-center text-xs text-(--ink-muted)"
          >
            Analyze target JDs in Career AI to surface recurring skill gaps here.
          </div>

          <div v-else class="space-y-3.5">
            <!-- Summary Banner -->
            <div
              class="flex items-center justify-between rounded-xl border border-(--glass-border) bg-(--surface-elevated)/45 px-3.5 py-2.5"
            >
              <div class="text-xs text-(--ink-secondary)">
                Analyzed <strong class="text-(--ink-primary)">{{ deterministic.careerAiCrossSignals.analyzedJdCount }}</strong> target JD(s)
              </div>
              <div class="flex items-center gap-1.5">
                <span class="text-[11px] text-(--ink-muted)">Avg Match:</span>
                <UBadge
                  :color="(deterministic.careerAiCrossSignals.averageJdScore ?? 0) >= 75 ? 'success' : 'warning'"
                  variant="subtle"
                  size="xs"
                  class="font-mono font-bold"
                >
                  {{ deterministic.careerAiCrossSignals.averageJdScore ?? '—' }}%
                </UBadge>
              </div>
            </div>

            <div
              v-if="deterministic.careerAiCrossSignals.topRecurringGaps.length === 0"
              class="rounded-lg bg-tone-success/10 px-3 py-2 text-xs text-tone-success"
            >
              No recurring missing requirements detected across analyzed JDs.
            </div>

            <div v-else class="space-y-2">
              <p class="font-mono text-[10px] font-semibold uppercase tracking-wider text-(--ink-muted)">
                Top Recurring Gaps
              </p>
              <div
                v-for="gap in deterministic.careerAiCrossSignals.topRecurringGaps"
                :key="gap.label"
                class="space-y-1.5 rounded-xl border border-(--glass-border) bg-(--surface-elevated)/30 p-3"
              >
                <div class="flex items-center justify-between gap-2 text-xs">
                  <span class="font-medium text-(--ink-primary)">{{ gap.label }}</span>
                  <UBadge color="warning" variant="soft" size="xs" class="shrink-0 font-mono">
                    {{ gap.count }}/{{ deterministic.careerAiCrossSignals.analyzedJdCount }} JDs
                  </UBadge>
                </div>
                <!-- Visual Frequency Bar -->
                <div class="h-1.5 w-full overflow-hidden rounded-full bg-(--glass-border)">
                  <div
                    class="h-full rounded-full bg-tone-warning transition-all duration-500"
                    :style="{
                      width: `${Math.min(100, Math.round((gap.count / deterministic.careerAiCrossSignals.analyzedJdCount) * 100))}%`,
                    }"
                  />
                </div>
              </div>
            </div>
          </div>
        </UiGlassCard>

        <!-- 5. Recent Growth Activity (Vertical Visual Timeline) -->
        <UiGlassCard variant="crystal" padding="md">
          <div class="mb-4 flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5">
              <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-tone-success/10 text-tone-success">
                <UIcon name="i-lucide-history" class="h-4 w-4" />
              </div>
              <div>
                <h2 class="font-display text-base font-bold text-(--ink-primary)">
                  Recent Growth Activity
                </h2>
                <p class="text-[11px] text-(--ink-muted)">
                  Latest published portfolio milestones
                </p>
              </div>
            </div>
            <UButton
              to="/admin/revisions"
              size="xs"
              color="neutral"
              variant="ghost"
              trailing-icon="i-lucide-arrow-right"
            >
              Revisions
            </UButton>
          </div>

          <div
            v-if="deterministic.recentGrowthEvents.length === 0"
            class="rounded-xl border border-dashed border-(--glass-border) p-4 text-center text-xs text-(--ink-muted)"
          >
            No recent published milestones recorded yet.
          </div>

          <div v-else class="relative ml-2.5 space-y-4 border-l border-(--glass-border) pl-5">
            <div
              v-for="evt in deterministic.recentGrowthEvents.slice(0, 6)"
              :key="evt.id"
              class="relative"
            >
              <!-- Timeline Node -->
              <span
                class="absolute -left-[25px] top-1 flex h-2.5 w-2.5 items-center justify-center rounded-full bg-tone-info ring-4 ring-(--surface-elevated)"
              />

              <div class="flex items-start justify-between gap-2">
                <div class="space-y-1">
                  <p class="text-xs font-medium leading-snug text-(--ink-primary)">
                    {{ evt.summary }}
                  </p>
                  <div class="flex items-center gap-1.5 font-mono text-[10px] text-(--ink-muted)">
                    <UIcon :name="getEntityIcon(evt.entityType)" class="h-3 w-3 text-tone-info" />
                    <span>{{ evt.entityType }}</span>
                    <span>·</span>
                    <span class="uppercase text-(--ink-secondary)">{{ evt.action }}</span>
                  </div>
                </div>
                <span class="shrink-0 font-mono text-[10px] text-(--ink-muted)">
                  {{ formatDateTime(evt.createdAt) }}
                </span>
              </div>
            </div>
          </div>
        </UiGlassCard>
      </div>
    </div>
  </div>
</template>