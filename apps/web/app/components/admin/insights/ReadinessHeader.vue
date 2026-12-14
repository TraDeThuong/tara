<script setup lang="ts">
import type {
  InsightsSyncState,
  PortfolioAssessmentDto,
  PortfolioAssessmentHistoryPoint,
  PortfolioInsightsDeterministic,
} from '@tara/contracts';
import { formatDateTime } from '~/utils/format';

const props = defineProps<{
  syncState: InsightsSyncState;
  isLlmConfigured: boolean;
  deterministic: PortfolioInsightsDeterministic;
  activeAssessment: PortfolioAssessmentDto | null;
  latestAttempt: PortfolioAssessmentDto | null;
  history: PortfolioAssessmentHistoryPoint[];
  selectedAssessmentId: string | null;
  refreshing: boolean;
  loadingAssessment: boolean;
}>();

const emit = defineEmits<{
  refresh: [force: boolean];
  selectAssessment: [id: string | null];
  copyForAi: [];
  quickCopyInsights: [];
}>();

const displayedOverallScore = computed(() => {
  if (props.activeAssessment) return props.activeAssessment.overallScore;
  return props.deterministic.completenessScore;
});

// Tính toán thông số vòng cung SVG cho Gauge
const gaugeRadius = 46;
const gaugeCircumference = 2 * Math.PI * gaugeRadius;
const gaugeDashOffset = computed(() => {
  const clamped = Math.min(100, Math.max(0, displayedOverallScore.value));
  return gaugeCircumference - (clamped / 100) * gaugeCircumference;
});

// Phân hạng điểm số theo phong cách Tech HUD
const scoreTier = computed(() => {
  const score = displayedOverallScore.value;
  if (score >= 90) return { code: 'TIER-S', label: 'ELITE', color: 'text-tone-success' };
  if (score >= 75) return { code: 'TIER-A', label: 'OPTIMAL', color: 'text-tone-signal' };
  if (score >= 50) return { code: 'TIER-B', label: 'NOMINAL', color: 'text-tone-warning' };
  return { code: 'TIER-C', label: 'INIT', color: 'text-tone-danger' };
});

const previousCheckpointDelta = computed(() => {
  if (!props.activeAssessment || props.history.length < 2) return null;
  const idx = props.history.findIndex((h) => h.id === props.activeAssessment?.id);
  const prev = idx >= 0 ? props.history[idx + 1] : props.history[1];
  if (!prev) return null;
  return props.activeAssessment.overallScore - prev.overallScore;
});

const syncBadge = computed<{
  label: string;
  color: 'success' | 'info' | 'warning' | 'error' | 'neutral';
  icon: string;
  pulseClass: string;
}>(() => {
  switch (props.syncState) {
    case 'UP_TO_DATE':
      return {
        label: 'SYNCED // LIVE',
        color: 'success',
        icon: 'i-lucide-shield-check',
        pulseClass: 'bg-tone-success',
      };
    case 'RUNNING':
      return {
        label: 'NEURAL AUDIT RUNNING',
        color: 'info',
        icon: 'i-lucide-cpu',
        pulseClass: 'bg-tone-signal animate-ping',
      };
    case 'QUEUED':
      return {
        label: 'PIPELINE QUEUED',
        color: 'info',
        icon: 'i-lucide-clock',
        pulseClass: 'bg-tone-info animate-pulse',
      };
    case 'OUTDATED':
      return {
        label: 'DRIFT DETECTED',
        color: 'warning',
        icon: 'i-lucide-radio',
        pulseClass: 'bg-tone-warning animate-pulse',
      };
    case 'FAILED':
      return {
        label: 'SYS.ERR // RETRY',
        color: 'error',
        icon: 'i-lucide-triangle-alert',
        pulseClass: 'bg-tone-danger',
      };
    default:
      return {
        label: 'AWAITING DEPLOY',
        color: 'neutral',
        icon: 'i-lucide-database-zap',
        pulseClass: 'bg-(--ink-muted)',
      };
  }
});

const inventoryModules = computed(() => [
  {
    key: 'skills',
    label: 'SKILLS',
    value: props.deterministic.inventory.skills,
    icon: 'i-lucide-cpu',
  },
  {
    key: 'exp',
    label: 'EXP',
    value: props.deterministic.inventory.experiences,
    icon: 'i-lucide-briefcase',
  },
  {
    key: 'projects',
    label: 'PROJECTS',
    value: props.deterministic.inventory.projects,
    icon: 'i-lucide-folder-git-2',
  },
  {
    key: 'posts',
    label: 'JOURNAL',
    value: props.deterministic.inventory.journalPosts,
    icon: 'i-lucide-file-terminal',
  },
]);

// Cấu trúc dữ liệu rich cho dropdown lịch sử để không bao giờ bị cắt chữ
const historyItems = computed(() =>
  props.history.map((point, index) => {
    const formattedDate = formatDateTime(point.createdAt);
    return {
      label: `${index === 0 ? 'LATEST · ' : ''}${formattedDate} (${point.overallScore}/100)`,
      value: point.id,
      isLatest: index === 0,
      dateText: formattedDate,
      score: point.overallScore,
    };
  }),
);

const selectedHistoryItem = computed(() => {
  const targetId = props.selectedAssessmentId ?? historyItems.value[0]?.value;
  return historyItems.value.find((item) => item.value === targetId) ?? null;
});

const isViewingHistorical = computed(
  () =>
    props.selectedAssessmentId !== null &&
    props.history[0] &&
    props.selectedAssessmentId !== props.history[0].id,
);
</script>

<template>
  <UiGlassCard
    variant="crystal"
    padding="none"
    class="group relative overflow-hidden border border-(--glass-border) transition-all duration-500 hover:border-tone-signal/40"
  >
    <!-- Ambient Tech Grid & Top Laser Line -->
    <div
      class="pointer-events-none absolute inset-0 opacity-[0.04] [background-image:linear-gradient(to_right,currentColor_1px,transparent_1px),linear-gradient(to_bottom,currentColor_1px,transparent_1px)] [background-size:24px_24px]"
    />
    <div
      class="pointer-events-none absolute -top-24 left-1/4 h-48 w-96 rounded-full bg-tone-signal/10 blur-3xl transition-opacity duration-700 group-hover:opacity-100"
    />
    <div
      class="h-[2px] w-full bg-gradient-to-r from-transparent via-tone-signal to-transparent"
    />

    <!-- Main HUD Content -->
    <div class="relative z-10 p-5 sm:p-7">
      <div class="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <!-- LEFT SIDE: Arc Gauge + Telemetry Core -->
        <div class="flex min-w-0 flex-1 flex-col gap-6 sm:flex-row sm:items-center">
          <!-- Futuristic SVG Arc Reactor Gauge -->
          <div class="relative flex h-32 w-32 shrink-0 items-center justify-center self-start sm:self-center">
            <div
              class="absolute inset-0 rounded-full border border-dashed border-(--glass-border) opacity-60"
              :class="syncState === 'RUNNING' ? 'animate-spin [animation-duration:8s]' : ''"
            />
            <div
              class="absolute inset-4 rounded-full bg-current opacity-10 blur-xl transition-all duration-500 dark:opacity-20"
              :class="scoreTier.color"
            />

            <svg class="h-full w-full -rotate-90 transform" viewBox="0 0 112 112">
              <circle
                cx="56"
                cy="56"
                :r="gaugeRadius"
                fill="none"
                stroke="currentColor"
                stroke-width="6"
                class="text-(--glass-border)"
              />
              <circle
                cx="56"
                cy="56"
                :r="gaugeRadius"
                fill="none"
                stroke="currentColor"
                stroke-width="1"
                stroke-dasharray="2 6"
                class="text-(--ink-muted)/40"
              />
              <circle
                cx="56"
                cy="56"
                :r="gaugeRadius"
                fill="none"
                stroke="currentColor"
                stroke-width="6"
                stroke-linecap="round"
                :stroke-dasharray="gaugeCircumference"
                :stroke-dashoffset="gaugeDashOffset"
                class="transition-all duration-1000 ease-out dark:drop-shadow-[0_0_6px_currentColor]"
                :class="scoreTier.color"
              />
            </svg>

            <div class="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span
                class="font-mono text-[9px] font-bold tracking-[0.2em]"
                :class="scoreTier.color"
              >
                {{ scoreTier.code }}
              </span>
              <span class="font-display text-3xl font-extrabold leading-none tracking-tight text-(--ink-primary)">
                {{ displayedOverallScore }}
              </span>
              <span class="mt-0.5 font-mono text-[10px] tracking-widest text-(--ink-muted)">
                /100 IDX
              </span>
            </div>
          </div>

          <!-- Diagnostic Details & Dual-Engine Bars -->
          <div class="min-w-0 flex-1 space-y-3.5">
            <div class="space-y-1.5">
              <div class="flex flex-wrap items-center gap-2">
                <h1 class="font-display text-xl font-bold tracking-tight text-(--ink-primary) sm:text-2xl">
                  Portfolio &amp; Journal Insights
                </h1>

                <UBadge :color="syncBadge.color" variant="subtle" size="sm" class="font-mono tracking-wider">
                  <span class="mr-1.5 inline-flex h-2 w-2 rounded-full" :class="syncBadge.pulseClass" />
                  <UIcon
                    :name="syncBadge.icon"
                    class="mr-1 h-3.5 w-3.5"
                    :class="syncState === 'RUNNING' ? 'animate-spin' : ''"
                  />
                  {{ syncBadge.label }}
                </UBadge>

                <UBadge
                  v-if="previousCheckpointDelta !== null"
                  :color="previousCheckpointDelta >= 0 ? 'success' : 'warning'"
                  variant="soft"
                  size="xs"
                  class="font-mono"
                >
                  <UIcon
                    :name="previousCheckpointDelta >= 0 ? 'i-lucide-trending-up' : 'i-lucide-trending-down'"
                    class="mr-1 h-3 w-3"
                  />
                  {{ previousCheckpointDelta >= 0 ? `+${previousCheckpointDelta}` : previousCheckpointDelta }} PTS
                </UBadge>
              </div>

              <p class="max-w-2xl text-xs leading-relaxed text-(--ink-secondary) sm:text-sm">
                Hybrid evaluation engine fusing <span class="font-mono text-(--ink-primary)">40%</span> real-time deterministic telemetry with <span class="font-mono text-(--ink-primary)">60%</span> grounded AI recruiter audit upon every publish event.
              </p>
            </div>

            <!-- Dual Engine Score Bars (40% vs 60%) -->
            <div class="grid max-w-xl grid-cols-1 gap-3 sm:grid-cols-2">
              <div class="rounded-xl border border-(--glass-border) bg-(--surface-elevated)/40 px-3 py-2">
                <div class="flex items-center justify-between font-mono text-[11px]">
                  <span class="flex items-center gap-1.5 text-(--ink-muted)">
                    <UIcon name="i-lucide-binary" class="h-3.5 w-3.5 text-tone-signal" />
                    DETERMINISTIC <span>(40%)</span>
                  </span>
                  <span class="font-bold text-(--ink-primary)">
                    {{ deterministic.completenessScore }}<span class="text-(--ink-muted)">/100</span>
                  </span>
                </div>
                <div class="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-(--glass-border)">
                  <div
                    class="h-full rounded-full bg-gradient-to-r from-tone-signal to-tone-info transition-all duration-700"
                    :style="{ width: `${deterministic.completenessScore}%` }"
                  />
                </div>
              </div>

              <div class="rounded-xl border border-(--glass-border) bg-(--surface-elevated)/40 px-3 py-2">
                <div class="flex items-center justify-between font-mono text-[11px]">
                  <span class="flex items-center gap-1.5 text-(--ink-muted)">
                    <UIcon name="i-lucide-brain-circuit" class="h-3.5 w-3.5 text-tone-accent" />
                    AI READINESS <span>(60%)</span>
                  </span>
                  <span class="font-bold text-(--ink-primary)">
                    {{ activeAssessment?.aiReadinessScore ?? '—' }}<span class="text-(--ink-muted)">/100</span>
                  </span>
                </div>
                <div class="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-(--glass-border)">
                  <div
                    class="h-full rounded-full bg-tone-accent transition-all duration-700"
                    :style="{ width: `${activeAssessment?.aiReadinessScore ?? 0}%` }"
                  />
                </div>
              </div>
            </div>

            <!-- Inventory Spec Modules -->
            <div class="flex flex-wrap items-center gap-2">
              <div
                v-for="mod in inventoryModules"
                :key="mod.key"
                class="flex items-center gap-2 rounded-lg border border-(--glass-border)/70 bg-(--surface-elevated)/30 px-2.5 py-1 font-mono text-xs transition-colors hover:border-tone-signal/30"
              >
                <UIcon :name="mod.icon" class="h-3.5 w-3.5 text-(--ink-muted)" />
                <span class="text-[10px] tracking-wider text-(--ink-muted)">{{ mod.label }}:</span>
                <span class="font-bold text-(--ink-primary)">{{ mod.value }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- RIGHT SIDE: Dedicated Command Deck (2-Tier Stacked Layout, No Text Clipping) -->
        <div
          class="flex w-full shrink-0 flex-col gap-2.5 rounded-2xl border border-(--glass-border)/80 bg-(--surface-elevated)/35 p-3.5 lg:w-[340px]"
        >
          <!-- Tier 1: Primary Action Button -->
          <UButton
            block
            color="primary"
            variant="solid"
            size="md"
            class="justify-center font-mono text-xs font-semibold tracking-wider shadow-[0_0_20px_var(--accent-glow)] transition-transform active:scale-[0.99]"
            :icon="syncState === 'FAILED' ? 'i-lucide-rotate-cw' : 'i-lucide-sparkles'"
            :loading="refreshing || syncState === 'RUNNING'"
            :disabled="!isLlmConfigured || syncState === 'EMPTY'"
            @click="emit('refresh', syncState === 'UP_TO_DATE')"
          >
            {{
              syncState === 'FAILED'
                ? 'RETRY AI AUDIT'
                : syncState === 'UP_TO_DATE'
                  ? 'RE-EVALUATE NOW'
                  : 'RUN AI EVALUATION'
            }}
          </UButton>

          <!-- External AI Handoff Actions -->
          <div class="flex items-center gap-2">
            <UButton
              color="neutral"
              variant="outline"
              size="sm"
              icon="i-lucide-bot"
              class="flex-1 justify-center font-mono text-[11px]"
              @click="emit('copyForAi')"
            >
              Copy for External AI
            </UButton>
            <UButton
              color="neutral"
              variant="soft"
              size="sm"
              icon="i-lucide-copy"
              title="Quick copy Insights report Markdown"
              class="font-mono text-[11px]"
              @click="emit('quickCopyInsights')"
            >
              Quick Copy
            </UButton>
          </div>

          <!-- Tier 2: Full-Width Checkpoint Selector -->
          <div v-if="historyItems.length > 0" class="space-y-1.5">
            <div class="flex items-center justify-between px-0.5 font-mono text-[10px] tracking-wider text-(--ink-muted)">
              <span class="flex items-center gap-1">
                <UIcon name="i-lucide-history" class="h-3 w-3 text-tone-signal" />
                AUDIT CHECKPOINT ({{ historyItems.length }})
              </span>
              <button
                v-if="isViewingHistorical"
                type="button"
                class="cursor-pointer font-semibold text-tone-signal transition-opacity hover:opacity-75"
                @click="emit('selectAssessment', null)"
              >
                ↺ BACK TO LATEST
              </button>
            </div>

            <USelect
              :model-value="selectedAssessmentId ?? historyItems[0]?.value"
              :items="historyItems"
              value-key="value"
              label-key="label"
              size="sm"
              class="w-full font-mono text-xs"
              :loading="loadingAssessment"
              @update:model-value="(val) => emit('selectAssessment', (val as string) || null)"
            >
              <!-- Custom Trigger Display: Hiển thị đầy đủ thông tin, không bao giờ bị cắt -->
              <template #default>
                <div v-if="selectedHistoryItem" class="flex w-full items-center justify-between gap-2 pr-1">
                  <div class="flex min-w-0 items-center gap-1.5">
                    <span
                      v-if="selectedHistoryItem.isLatest"
                      class="shrink-0 rounded bg-tone-signal/15 px-1.5 py-0.5 text-[10px] font-bold text-tone-signal"
                    >
                      LATEST
                    </span>
                    <span class="truncate text-[11px] text-(--ink-primary)">
                      {{ selectedHistoryItem.dateText }}
                    </span>
                  </div>
                  <span class="shrink-0 rounded bg-(--surface-elevated) px-1.5 py-0.5 text-[11px] font-bold text-tone-signal">
                    {{ selectedHistoryItem.score }}/100
                  </span>
                </div>
              </template>

              <!-- Custom Dropdown Option Item -->
              <template #item="{ item }">
                <div class="flex w-full items-center justify-between gap-3 py-0.5 font-mono text-xs">
                  <div class="flex items-center gap-1.5">
                    <span
                      v-if="item.isLatest"
                      class="rounded bg-tone-signal/15 px-1.5 py-0.5 text-[10px] font-bold text-tone-signal"
                    >
                      LATEST
                    </span>
                    <span class="text-(--ink-primary)">{{ item.dateText }}</span>
                  </div>
                  <span class="font-bold text-tone-signal">{{ item.score }}/100</span>
                </div>
              </template>
            </USelect>
          </div>

          <!-- System Alerts / Warnings -->
          <div
            v-if="!isLlmConfigured"
            class="flex items-start gap-2 rounded-lg border border-tone-warning/30 bg-tone-warning/10 px-2.5 py-1.5 font-mono text-[10px] leading-snug text-tone-warning"
          >
            <UIcon name="i-lucide-terminal" class="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>ENV.LLM_PROVIDER missing — Tier 1 deterministic mode only.</span>
          </div>

          <div
            v-else-if="syncState === 'FAILED' && latestAttempt?.errorMessage"
            class="flex items-start gap-2 rounded-lg border border-tone-danger/30 bg-tone-danger/10 px-2.5 py-1.5 font-mono text-[10px] leading-snug text-tone-danger"
          >
            <UIcon name="i-lucide-alert-octagon" class="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span class="break-words">ERR_SYNC: {{ latestAttempt.errorMessage }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Bottom Telemetry Metadata Strip -->
    <div
      v-if="activeAssessment?.provider"
      class="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-(--glass-border)/70 bg-(--surface-elevated)/50 px-5 py-2 font-mono text-[11px] text-(--ink-muted) sm:px-7"
    >
      <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span class="flex items-center gap-1.5 text-tone-signal">
          <UIcon name="i-lucide-server" class="h-3 w-3" />
          {{ activeAssessment.provider }} :: {{ activeAssessment.model }}
        </span>
        <template v-if="activeAssessment.aiReport?.scoringMeta?.scoringEngineVersion">
          <span class="opacity-40">|</span>
          <span>ENGINE <strong class="font-medium text-(--ink-secondary)">v{{ activeAssessment.aiReport.scoringMeta.scoringEngineVersion }}</strong></span>
        </template>
        <span class="opacity-40">|</span>
        <span>TRIGGER: <strong class="font-medium text-(--ink-secondary)">{{ activeAssessment.triggerSource }}</strong></span>
        <template v-if="activeAssessment.latencyMs !== null">
          <span class="opacity-40">|</span>
          <span>LATENCY: <strong class="font-medium text-(--ink-secondary)">{{ (activeAssessment.latencyMs / 1000).toFixed(2) }}s</strong></span>
        </template>
      </div>

      <div class="flex items-center gap-1.5">
        <UIcon name="i-lucide-clock-3" class="h-3 w-3 opacity-70" />
        <span>CHECKPOINT: {{ formatDateTime(activeAssessment.createdAt) }}</span>
      </div>
    </div>
  </UiGlassCard>
</template>