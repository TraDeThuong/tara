<script setup lang="ts">
import type { CompatibilityReport } from '@tara/contracts';
import {
  formatScoringCategoryLabel,
  getConfidenceColor,
  getScoreTone,
  getVerdictMeta,
} from '~/utils/career-ai-format';

const props = defineProps<{
  report: CompatibilityReport;
}>();

const scoreTone = computed(() => getScoreTone(props.report.overallScore.score));
const verdictMeta = computed(() =>
  getVerdictMeta(props.report.applicationRecommendations.shouldApply),
);
const verdictAdjustment = computed(() => {
  const meta = props.report.scoringMeta;
  if (!meta?.modelVerdict || !meta.verdictAdjustmentReason) return null;
  return {
    modelLabel: getVerdictMeta(meta.modelVerdict).label,
    reason: meta.verdictAdjustmentReason,
  };
});
const confidenceColor = computed(() =>
  getConfidenceColor(props.report.insufficientDataWarnings.confidenceLevel),
);

const RING_RADIUS = 44;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const ringDashOffset = computed(() => {
  const ratio = Math.min(100, Math.max(0, props.report.overallScore.score)) / 100;
  return RING_CIRCUMFERENCE * (1 - ratio);
});
</script>

<template>
  <div class="space-y-5">
    <!-- Section 1, 2 & 16: Score Gauge + Executive Summary + Application Verdict -->
    <div class="grid gap-4 lg:grid-cols-12">
      <div
        class="flex flex-col items-center justify-center rounded-2xl border border-(--glass-border) bg-(--surface-elevated)/35 p-5 text-center lg:col-span-4"
      >
        <div class="relative flex h-32 w-32 items-center justify-center">
          <svg class="h-full w-full -rotate-90" viewBox="0 0 108 108" aria-hidden="true">
            <circle
              cx="54"
              cy="54"
              :r="RING_RADIUS"
              fill="none"
              stroke="currentColor"
              stroke-width="8"
              class="text-(--glass-border)"
            />
            <circle
              cx="54"
              cy="54"
              :r="RING_RADIUS"
              fill="none"
              :stroke="scoreTone.ringStroke"
              stroke-width="8"
              stroke-linecap="round"
              :stroke-dasharray="RING_CIRCUMFERENCE"
              :stroke-dashoffset="ringDashOffset"
            />
          </svg>
          <div class="absolute inset-0 flex flex-col items-center justify-center">
            <span class="font-display text-3xl font-bold text-(--ink-primary)">
              {{ report.overallScore.score }}
            </span>
            <span class="font-mono text-[11px] uppercase tracking-wider text-(--ink-muted)">
              / 100
            </span>
          </div>
        </div>

        <UBadge :color="scoreTone.badgeColor" variant="subtle" class="mt-3 font-mono">
          {{ scoreTone.label }}
        </UBadge>

        <p class="mt-3 text-xs leading-relaxed text-(--ink-secondary)">
          {{ report.overallScore.explanation }}
        </p>
      </div>

      <div class="flex flex-col justify-between gap-4 lg:col-span-8">
        <div class="rounded-2xl border border-(--glass-border) bg-(--surface-elevated)/35 p-5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="font-mono text-xs font-semibold uppercase tracking-wider text-(--ink-muted)">
              01 // Executive Summary
            </span>
            <UBadge :color="verdictMeta.color" variant="subtle">
              <UIcon :name="verdictMeta.icon" class="mr-1.5 h-3.5 w-3.5" />
              {{ verdictMeta.label }}
            </UBadge>
          </div>
          <p
            v-if="verdictAdjustment"
            class="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-(--ink-secondary)"
          >
            <UIcon name="i-lucide-scale" class="mr-1 inline h-3.5 w-3.5 text-amber-500" />
            Deterministic guardrail lowered the model verdict
            <span class="font-semibold">{{ verdictAdjustment.modelLabel }}</span>.
            {{ verdictAdjustment.reason }}
          </p>
          <p class="mt-2.5 text-sm font-semibold text-(--ink-primary)">
            {{ report.executiveSummary.verdict }}
          </p>
          <p class="mt-2 text-sm leading-relaxed text-(--ink-secondary)">
            {{ report.executiveSummary.summary }}
          </p>
        </div>

        <div class="rounded-2xl border border-(--glass-border) bg-(--surface-elevated)/35 p-5">
          <span class="font-mono text-xs font-semibold uppercase tracking-wider text-(--ink-muted)">
            16 // Application & Positioning Strategy
          </span>
          <p class="mt-2 text-sm leading-relaxed text-(--ink-primary)">
            {{ report.applicationRecommendations.positioningStrategy }}
          </p>
          <p class="mt-1.5 text-xs leading-relaxed text-(--ink-secondary)">
            {{ report.applicationRecommendations.summary }}
          </p>
        </div>
      </div>
    </div>

    <!-- Section 3: Deterministic Weighted Category Breakdown -->
    <div class="rounded-2xl border border-(--glass-border) bg-(--surface-elevated)/30 p-5">
      <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h4 class="font-display text-sm font-bold text-(--ink-primary)">
          03 // Category Score Breakdown (Deterministic Re-Normalized Weights)
        </h4>
        <span class="font-mono text-[11px] text-(--ink-muted)">
          MANDATORY 1.0× · PREFERRED / INFERRED 0.4× · NOT EVIDENCED PREFERRED 0.2×
        </span>
      </div>

      <div class="grid gap-3 md:grid-cols-2">
        <div
          v-for="cat in report.categoryScores"
          :key="cat.category"
          class="rounded-xl border border-(--glass-border) bg-(--surface-elevated)/40 p-4"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="text-sm font-semibold text-(--ink-primary)">
              {{ formatScoringCategoryLabel(cat.category) }}
            </span>
            <div class="flex items-center gap-2">
              <UBadge
                v-if="cat.status === 'NOT_APPLICABLE'"
                color="neutral"
                variant="soft"
                size="xs"
                class="font-mono"
              >
                N/A (Excluded)
              </UBadge>
              <template v-else>
                <span class="font-mono text-xs text-(--ink-muted)">
                  Weight {{ Math.round(cat.weightEffective * 100) }}%
                </span>
                <UBadge :color="getScoreTone(cat.score).badgeColor" variant="subtle" size="xs" class="font-mono">
                  {{ cat.score }}/100
                </UBadge>
              </template>
            </div>
          </div>

          <div
            v-if="cat.status === 'ACTIVE'"
            class="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-(--glass-border)"
          >
            <div
              class="h-full rounded-full transition-all duration-500"
              :class="getScoreTone(cat.score).barClass"
              :style="{ width: `${cat.score}%` }"
            />
          </div>

          <p class="mt-2.5 text-xs leading-relaxed text-(--ink-secondary)">
            {{ cat.rationale }}
          </p>
        </div>
      </div>
    </div>

    <!-- Section 18: Confidence Level & Insufficient Data Warnings -->
    <div class="rounded-2xl border border-(--glass-border) bg-(--surface-elevated)/30 p-5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h4 class="font-display text-sm font-bold text-(--ink-primary)">
          18 // Confidence & Insufficient Data Warnings
        </h4>
        <UBadge :color="confidenceColor" variant="subtle" class="font-mono">
          Confidence: {{ report.insufficientDataWarnings.confidenceLevel }}
        </UBadge>
      </div>

      <p
        v-if="report.insufficientDataWarnings.warnings.length === 0"
        class="mt-2.5 text-xs text-(--ink-secondary)"
      >
        No portfolio completeness or grounding warnings detected for this analysis.
      </p>
      <ul
        v-else
        class="mt-3 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-(--ink-secondary)"
      >
        <li
          v-for="(warning, idx) in report.insufficientDataWarnings.warnings"
          :key="idx"
        >
          {{ warning }}
        </li>
      </ul>
    </div>
  </div>
</template>
