<script setup lang="ts">
import type {
  InsightsCredentialsHealth,
  InsightsExperienceDepth,
  InsightsProjectDepth,
  PortfolioAssessmentAiReport,
} from '@tara/contracts';
import type { EChartsCoreOption } from 'echarts/core';

const props = defineProps<{
  experienceDepth: InsightsExperienceDepth;
  projectDepth: InsightsProjectDepth;
  credentialsHealth: InsightsCredentialsHealth;
  aiReport: PortfolioAssessmentAiReport | null;
}>();

const emit = defineEmits<{
  openEvidence: [title: string, evidenceIds: string[]];
}>();

const chartTheme = useChartTheme();

const experienceDurationLabel = computed(() => {
  const months = props.experienceDepth.totalExperienceMonths;
  if (months === 0) return '0 mo';
  const yrs = Math.floor(months / 12);
  const rem = months % 12;
  if (yrs === 0) return `${rem} mo`;
  if (rem === 0) return `${yrs} yr`;
  return `${yrs}y ${rem}m`;
});

const projectMixItems = computed(() => [
  { label: 'Work', count: props.projectDepth.byContext.WORK },
  { label: 'Freelance', count: props.projectDepth.byContext.FREELANCE },
  { label: 'Personal', count: props.projectDepth.byContext.PERSONAL },
  { label: 'Academic', count: props.projectDepth.byContext.ACADEMIC },
]);

const projectBarOption = computed<EChartsCoreOption>(() => {
  const t = chartTheme.value;
  const textColor = t.inkSecondary;
  const gridLine = t.gridLine;
  const trackBg = t.track;

  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'none' },
      backgroundColor: t.tooltipBg,
      borderColor: t.tooltipBorder,
      borderWidth: 1,
      padding: [8, 12],
      textStyle: {
        color: t.inkPrimary,
        fontSize: 12,
      },
      formatter: (params: any) => {
        const item = Array.isArray(params) ? params[0] : params;
        const total = props.projectDepth.totalProjects || 1;
        const pct = Math.round((item.value / total) * 100);
        return `
          <div style="font-family: ui-monospace, monospace; font-size: 10px; opacity: 0.75; text-transform: uppercase; letter-spacing: 0.06em;">
            ${item.name}
          </div>
          <div style="margin-top: 3px; font-weight: 600; font-variant-numeric: tabular-nums;">
            ${item.value} <span style="opacity: 0.7; font-weight: 400;">/ ${props.projectDepth.totalProjects} (${pct}%)</span>
          </div>
        `;
      },
    },
    grid: { left: 4, right: 8, top: 14, bottom: 22, containLabel: true },
    xAxis: {
      type: 'category',
      data: ['Live URL', 'Repo', 'Video', 'Contrib', 'Timeline', 'Case Study'],
      axisLabel: {
        color: textColor,
        fontSize: 10,
        fontFamily: 'ui-monospace, monospace',
        interval: 0,
        margin: 10,
      },
      axisLine: { lineStyle: { color: gridLine } },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      max: Math.max(1, props.projectDepth.totalProjects),
      axisLabel: {
        color: textColor,
        fontSize: 10,
        fontFamily: 'ui-monospace, monospace',
      },
      splitLine: { lineStyle: { color: gridLine } },
    },
    series: [
      {
        name: 'Projects',
        type: 'bar',
        barWidth: '34%',
        showBackground: true,
        backgroundStyle: {
          color: trackBg,
          borderRadius: [4, 4, 0, 0],
        },
        data: [
          props.projectDepth.withLiveUrl,
          props.projectDepth.withRepoUrl,
          props.projectDepth.withVideo,
          props.projectDepth.withContributions,
          props.projectDepth.withTimeline,
          props.projectDepth.detailedCaseStudyCount,
        ],
        itemStyle: {
          borderRadius: [4, 4, 0, 0],
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: t.info },
              { offset: 1, color: withAlpha(t.info, t.isDark ? 0.45 : 0.6) },
            ],
          },
        },
      },
    ],
  };
});
</script>

<template>
  <div class="grid gap-6 lg:grid-cols-2">
    <!-- ==================== LEFT COLUMN: DETERMINISTIC TELEMETRY ==================== -->
    <UiGlassCard
      variant="crystal"
      padding="md"
      class="relative overflow-hidden border border-(--glass-border)"
    >
      <!-- Subtle Top Specular Edge -->
      <div
        class="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-tone-info/45 to-transparent"
      />

      <!-- Editorial Tech Header -->
      <div class="mb-6 flex items-baseline justify-between gap-4 border-b border-(--glass-border) pb-4">
        <div>
          <p class="font-mono text-[10px] uppercase tracking-[0.18em] text-tone-info">
            01 // Telemetry &amp; Depth
          </p>
          <h2 class="mt-1 font-display text-lg font-semibold tracking-tight text-(--ink-primary)">
            Experience, Projects &amp; Credentials
          </h2>
        </div>
        <span class="font-mono text-[10px] uppercase tracking-[0.16em] text-(--ink-muted)">
          Deterministic
        </span>
      </div>

      <div class="space-y-6">
        <!-- Hairline Bento Grid for KPIs (No boxy borders around every single card) -->
        <div
          class="grid grid-cols-2 divide-y divide-(--glass-border) overflow-hidden rounded-2xl border border-(--glass-border) bg-(--surface-elevated)/25 sm:grid-cols-4 sm:divide-x sm:divide-y-0"
        >
          <!-- KPI 1 -->
          <div class="p-4">
            <p class="font-mono text-[10px] uppercase tracking-[0.14em] text-(--ink-muted)">
              Tenure
            </p>
            <p class="mt-2 font-display text-2xl font-semibold tracking-tight tabular-nums text-(--ink-primary)">
              {{ experienceDurationLabel }}
            </p>
            <p class="mt-1 text-[11px] text-(--ink-secondary)">
              <template v-if="(experienceDepth.internRoles ?? 0) > 0">
                <template v-if="experienceDepth.internRoles === experienceDepth.totalRoles">
                  {{ experienceDepth.totalRoles }} intern {{ experienceDepth.totalRoles === 1 ? 'role' : 'roles' }}
                </template>
                <template v-else>
                  {{ experienceDepth.totalRoles }} roles ({{ experienceDepth.internRoles }} intern)
                </template>
              </template>
              <template v-else>
                {{ experienceDepth.totalRoles }} {{ experienceDepth.totalRoles === 1 ? 'role' : 'roles' }}
              </template>
            </p>
          </div>

          <!-- KPI 2 -->
          <div class="p-4">
            <p class="font-mono text-[10px] uppercase tracking-[0.14em] text-(--ink-muted)">
              Quantified
            </p>
            <p class="mt-2 font-display text-2xl font-semibold tracking-tight tabular-nums text-(--ink-primary)">
              {{ experienceDepth.quantifiedRatioPercent }}<span class="text-sm font-normal text-(--ink-muted)">%</span>
            </p>
            <div class="mt-2 h-[2px] w-full overflow-hidden rounded-full bg-(--glass-border)">
              <div
                class="h-full bg-tone-info transition-all duration-500"
                :style="{ width: `${Math.min(100, experienceDepth.quantifiedRatioPercent)}%` }"
              />
            </div>
            <p class="mt-1 font-mono text-[10px] tabular-nums text-(--ink-secondary)">
              {{ experienceDepth.quantifiedAchievementsCount }}/{{ experienceDepth.totalAchievements }} bullets
            </p>
          </div>

          <!-- KPI 3 -->
          <div class="p-4">
            <p class="font-mono text-[10px] uppercase tracking-[0.14em] text-(--ink-muted)">
              Team / Solo
            </p>
            <p class="mt-2 font-display text-2xl font-semibold tracking-tight tabular-nums text-(--ink-primary)">
              {{ projectDepth.teamCount }}<span class="mx-1 font-light text-(--ink-muted)">/</span>{{ projectDepth.soloCount }}
            </p>
            <p class="mt-1 text-[11px] text-(--ink-secondary)">
              {{ projectDepth.featuredCount }} featured
            </p>
          </div>

          <!-- KPI 4 -->
          <div class="p-4">
            <p class="font-mono text-[10px] uppercase tracking-[0.14em] text-(--ink-muted)">
              Credentials
            </p>
            <p class="mt-2 font-display text-2xl font-semibold tracking-tight tabular-nums text-(--ink-primary)">
              {{ credentialsHealth.educationCount }}<span class="ml-0.5 mr-2 text-xs font-normal text-(--ink-muted)">Edu</span>
              {{ credentialsHealth.certificationCount }}<span class="ml-0.5 text-xs font-normal text-(--ink-muted)">Cert</span>
            </p>
            <p class="mt-1 text-[11px] text-(--ink-secondary)">
              {{ credentialsHealth.verifiedUrlCerts }} verified URL
            </p>
          </div>
        </div>

        <!-- Minimal Context Strip -->
        <div class="flex flex-wrap items-center justify-between gap-3 border-y border-(--glass-border) py-2.5">
          <span class="font-mono text-[10px] uppercase tracking-[0.16em] text-(--ink-muted)">
            Context Mix
          </span>
          <div class="flex flex-wrap items-center gap-4">
            <div
              v-for="ctx in projectMixItems"
              :key="ctx.label"
              class="flex items-baseline gap-1.5 text-xs"
            >
              <span class="text-(--ink-secondary)">{{ ctx.label }}</span>
              <span class="font-mono text-xs font-semibold tabular-nums text-(--ink-primary)">
                {{ ctx.count }}
              </span>
            </div>
          </div>
        </div>

        <!-- ECharts Project Proof Completeness -->
        <div>
          <div class="mb-3 flex items-baseline justify-between">
            <p class="font-mono text-[10px] uppercase tracking-[0.16em] text-(--ink-muted)">
              Artifact Completeness
            </p>
            <p class="font-mono text-[11px] tabular-nums text-(--ink-secondary)">
              Scale: 0 — {{ projectDepth.totalProjects }} projects
            </p>
          </div>
          <div class="rounded-2xl border border-(--glass-border) bg-(--surface-elevated)/20 p-3.5">
            <AdminInsightsEChartBox :option="projectBarOption" height-class="h-48" />
          </div>
        </div>

        <!-- Certification Expiry Alerts -->
        <div
          v-if="credentialsHealth.alerts.length > 0"
          class="rounded-2xl border border-tone-warning/25 bg-tone-warning/[0.04] p-4"
        >
          <p class="font-mono text-[10px] uppercase tracking-[0.16em] text-tone-warning">
            Expiration Notice
          </p>
          <div class="mt-2.5 divide-y divide-tone-warning/15">
            <div
              v-for="alert in credentialsHealth.alerts"
              :key="alert.id"
              class="flex items-center justify-between py-2 first:pt-0 last:pb-0 text-xs"
            >
              <span class="font-medium text-(--ink-primary)">{{ alert.name }}</span>
              <span
                class="font-mono text-[11px] tabular-nums"
                :class="alert.status === 'EXPIRED' ? 'text-tone-danger' : 'text-tone-warning'"
              >
                {{ alert.status }} · {{ alert.expiryDate }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </UiGlassCard>

    <!-- ==================== RIGHT COLUMN: AI SYNTHESIS ==================== -->
    <UiGlassCard
      variant="crystal"
      padding="md"
      class="relative overflow-hidden border border-(--glass-border)"
    >
      <!-- Subtle Top Specular Edge -->
      <div
        class="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-tone-accent/45 to-transparent"
      />

      <!-- Editorial Tech Header -->
      <div class="mb-6 flex items-baseline justify-between gap-4 border-b border-(--glass-border) pb-4">
        <div>
          <p class="font-mono text-[10px] uppercase tracking-[0.18em] text-tone-accent">
            02 // Neural Evaluation
          </p>
          <h2 class="mt-1 font-display text-lg font-semibold tracking-tight text-(--ink-primary)">
            Strengths &amp; Portfolio Gaps
          </h2>
        </div>
        <span
          v-if="aiReport"
          class="font-mono text-[10px] uppercase tracking-[0.16em] tabular-nums text-(--ink-muted)"
        >
          {{ aiReport.strengths.length + aiReport.weaknessesAndGaps.length }} Findings
        </span>
      </div>

      <!-- Empty State -->
      <div
        v-if="!aiReport"
        class="flex min-h-[360px] flex-col items-center justify-center rounded-2xl border border-dashed border-(--glass-border) px-6 text-center"
      >
        <p class="font-mono text-[10px] uppercase tracking-[0.2em] text-(--ink-muted)">
          Standby
        </p>
        <p class="mt-2 max-w-xs text-xs leading-relaxed text-(--ink-secondary)">
          AI-identified strengths and portfolio blind spots will appear once the evaluation completes.
        </p>
      </div>

      <!-- Findings Feed -->
      <div v-else class="space-y-6">
        <!-- Key Strengths -->
        <div>
          <div class="mb-3 flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="h-1.5 w-1.5 rounded-full bg-tone-success" />
              <p class="font-mono text-[10px] uppercase tracking-[0.16em] text-tone-success">
                Key Strengths
              </p>
            </div>
            <span class="font-mono text-[10px] tabular-nums text-(--ink-muted)">
              0{{ aiReport.strengths.length }}
            </span>
          </div>

          <div class="divide-y divide-(--glass-border) rounded-2xl border border-(--glass-border) bg-(--surface-elevated)/20">
            <div
              v-for="(item, idx) in aiReport.strengths"
              :key="idx"
              class="p-4 transition-colors duration-150 hover:bg-(--surface-elevated)/40"
            >
              <div class="flex items-start justify-between gap-3">
                <p class="text-[13px] font-medium leading-snug text-(--ink-primary)">
                  {{ item.title }}
                </p>
                <button
                  v-if="item.evidenceIds.length > 0"
                  type="button"
                  class="shrink-0 cursor-pointer border-b border-tone-info/40 pb-0.5 font-mono text-[10px] uppercase tracking-wider text-tone-info transition-colors hover:border-tone-info"
                  @click="emit('openEvidence', item.title, item.evidenceIds)"
                >
                  {{ item.evidenceIds.length }} proof ↗
                </button>
              </div>
              <p class="mt-1.5 text-xs leading-relaxed text-(--ink-secondary)">
                {{ item.detail }}
              </p>
            </div>
          </div>
        </div>

        <!-- Weaknesses & Blind Spots -->
        <div>
          <div class="mb-3 flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="h-1.5 w-1.5 rounded-full bg-tone-warning" />
              <p class="font-mono text-[10px] uppercase tracking-[0.16em] text-tone-warning">
                Weaknesses &amp; Blind Spots
              </p>
            </div>
            <span class="font-mono text-[10px] tabular-nums text-(--ink-muted)">
              0{{ aiReport.weaknessesAndGaps.length }}
            </span>
          </div>

          <div class="divide-y divide-(--glass-border) rounded-2xl border border-(--glass-border) bg-(--surface-elevated)/20">
            <div
              v-for="(gap, idx) in aiReport.weaknessesAndGaps"
              :key="idx"
              class="p-4 transition-colors duration-150 hover:bg-(--surface-elevated)/40"
            >
              <div class="flex items-start justify-between gap-3">
                <div class="flex flex-wrap items-center gap-2.5">
                  <span
                    class="font-mono text-[10px] font-semibold uppercase tracking-wider"
                    :class="
                      gap.severity === 'HIGH'
                        ? 'text-tone-danger'
                        : gap.severity === 'MEDIUM'
                          ? 'text-tone-warning'
                          : 'text-(--ink-muted)'
                    "
                  >
                    [{{ gap.severity }}]
                  </span>
                  <p class="text-[13px] font-medium leading-snug text-(--ink-primary)">
                    {{ gap.title }}
                  </p>
                </div>

                <button
                  v-if="gap.evidenceIds.length > 0"
                  type="button"
                  class="shrink-0 cursor-pointer border-b border-tone-info/40 pb-0.5 font-mono text-[10px] uppercase tracking-wider text-tone-info transition-colors hover:border-tone-info"
                  @click="emit('openEvidence', gap.title, gap.evidenceIds)"
                >
                  {{ gap.evidenceIds.length }} proof ↗
                </button>
              </div>
              <p class="mt-1.5 text-xs leading-relaxed text-(--ink-secondary)">
                {{ gap.detail }}
              </p>
            </div>
          </div>
        </div>
      </div>
    </UiGlassCard>
  </div>
</template>