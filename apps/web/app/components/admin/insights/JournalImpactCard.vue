<script setup lang="ts">
import type {
  InsightsJournalMetrics,
  PortfolioAssessmentAiReport,
} from '@tara/contracts';

const props = defineProps<{
  journalMetrics: InsightsJournalMetrics;
  aiReport: PortfolioAssessmentAiReport | null;
}>();

const cadenceLabel = computed(() => {
  const days = props.journalMetrics.daysSinceLastPost;
  if (days === null) return 'No posts yet';
  if (days === 0) return 'Published today';
  return `${days}d ago`;
});
</script>

<template>
  <UiGlassCard
    variant="crystal"
    padding="md"
    class="relative overflow-hidden border border-(--glass-border)"
  >
    <!-- Subtle Top Specular Edge -->
    <div
      class="pointer-events-none absolute inset-x-16 top-0 h-px bg-gradient-to-r from-transparent via-tone-signal/45 to-transparent"
    />

    <!-- Editorial Tech Header -->
    <div class="mb-6 flex flex-wrap items-baseline justify-between gap-4 border-b border-(--glass-border) pb-4">
      <div>
        <p class="font-mono text-[10px] uppercase tracking-[0.18em] text-tone-signal">
          03 // Editorial &amp; Thought Leadership
        </p>
        <h2 class="mt-1 font-display text-lg font-semibold tracking-tight text-(--ink-primary)">
          Journal &amp; Technical Positioning
        </h2>
      </div>

      <div class="flex items-center gap-5">
        <div v-if="aiReport" class="flex items-baseline gap-2">
          <span class="font-mono text-[10px] uppercase tracking-[0.16em] text-(--ink-muted)">
            AI Score
          </span>
          <span class="font-display text-lg font-semibold tabular-nums text-tone-signal">
            {{ aiReport.journalThoughtLeadership.score }}<span class="text-xs font-normal text-(--ink-muted)">/100</span>
          </span>
        </div>

        <NuxtLink
          to="/admin/journal"
          class="border-b border-(--glass-border) pb-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-(--ink-primary) transition-colors hover:border-tone-signal hover:text-tone-signal"
        >
          Manage Journal ↗
        </NuxtLink>
      </div>
    </div>

    <div class="grid gap-6 lg:grid-cols-12">
      <!-- ==================== LEFT: DETERMINISTIC JOURNAL TELEMETRY ==================== -->
      <div class="space-y-5 lg:col-span-5">
        <!-- Hairline Bento KPIs -->
        <div
          class="grid grid-cols-2 divide-x divide-(--glass-border) overflow-hidden rounded-2xl border border-(--glass-border) bg-(--surface-elevated)/25"
        >
          <div class="p-4">
            <p class="font-mono text-[10px] uppercase tracking-[0.14em] text-(--ink-muted)">
              Story &amp; Horizon
            </p>
            <div class="mt-2 flex items-center gap-2">
              <span
                class="h-1.5 w-1.5 rounded-full"
                :class="journalMetrics.hasPublishedProfile ? 'bg-tone-success' : 'bg-(--ink-muted)'"
              />
              <p class="font-display text-lg font-semibold tracking-tight text-(--ink-primary)">
                {{ journalMetrics.hasPublishedProfile ? 'Published' : 'Draft' }}
              </p>
            </div>
            <p class="mt-1 font-mono text-[11px] tabular-nums text-(--ink-secondary)">
              {{ journalMetrics.valuesCount }} values · {{ journalMetrics.horizonsCount }} horizons
            </p>
          </div>

          <div class="p-4">
            <p class="font-mono text-[10px] uppercase tracking-[0.14em] text-(--ink-muted)">
              Published Posts
            </p>
            <p class="mt-2 font-display text-2xl font-semibold tracking-tight tabular-nums text-(--ink-primary)">
              {{ journalMetrics.totalPosts }}
            </p>
            <p class="mt-1 font-mono text-[11px] tabular-nums text-(--ink-secondary)">
              <template
                v-if="
                  journalMetrics.articleCount !== undefined &&
                    journalMetrics.principlePostCount !== undefined
                "
              >
                {{ journalMetrics.articleCount }} articles · {{ journalMetrics.principlePostCount }} principles · {{ journalMetrics.totalReadingMinutes }}m read
              </template>
              <template v-else>
                {{ journalMetrics.totalReadingMinutes }}m read · {{ journalMetrics.featuredPosts }} featured
              </template>
            </p>
          </div>
        </div>

        <!-- Cadence & Taxonomy Matrix -->
        <div class="rounded-2xl border border-(--glass-border) bg-(--surface-elevated)/20 p-4">
          <div class="flex items-baseline justify-between border-b border-(--glass-border) pb-3">
            <span class="font-mono text-[10px] uppercase tracking-[0.16em] text-(--ink-muted)">
              Publishing Cadence
            </span>
            <span class="font-mono text-xs font-semibold tabular-nums text-(--ink-primary)">
              {{ cadenceLabel }}
            </span>
          </div>

          <div class="pt-3">
            <p class="mb-2.5 font-mono text-[10px] uppercase tracking-[0.16em] text-(--ink-muted)">
              Topic Distribution
            </p>
            <div
              v-if="journalMetrics.byCategory.length > 0"
              class="flex flex-wrap gap-x-4 gap-y-2"
            >
              <div
                v-for="cat in journalMetrics.byCategory"
                :key="cat.category"
                class="flex items-baseline gap-1.5 text-xs"
              >
                <span class="text-(--ink-secondary)">{{ cat.category }}</span>
                <span class="font-mono text-xs font-semibold tabular-nums text-(--ink-primary)">
                  {{ cat.count }}
                </span>
              </div>
            </div>
            <p v-else class="text-xs text-(--ink-muted)">
              No categorized articles recorded.
            </p>
          </div>
        </div>
      </div>

      <!-- ==================== RIGHT: AI EDITORIAL SYNTHESIS ==================== -->
      <div class="lg:col-span-7">
        <div
          v-if="!aiReport"
          class="flex h-full min-h-[210px] flex-col items-center justify-center rounded-2xl border border-dashed border-(--glass-border) p-6 text-center"
        >
          <p class="font-mono text-[10px] uppercase tracking-[0.2em] text-(--ink-muted)">
            Standby
          </p>
          <p class="mt-2 max-w-sm text-xs leading-relaxed text-(--ink-secondary)">
            Run AI evaluation to analyze how your Journal articles reinforce your technical portfolio positioning.
          </p>
        </div>

        <div
          v-else
          class="divide-y divide-(--glass-border) overflow-hidden rounded-2xl border border-(--glass-border) bg-(--surface-elevated)/20"
        >
          <!-- Block 1: Summary -->
          <div class="p-4">
            <p class="font-mono text-[10px] uppercase tracking-[0.16em] text-tone-signal">
              Thought Leadership Assessment
            </p>
            <p class="mt-1.5 text-[13px] leading-relaxed text-(--ink-primary)">
              {{ aiReport.journalThoughtLeadership.summary }}
            </p>
          </div>

          <!-- Block 2: Alignment -->
          <div class="p-4">
            <p class="font-mono text-[10px] uppercase tracking-[0.16em] text-(--ink-muted)">
              Portfolio Positioning Alignment
            </p>
            <p class="mt-1.5 text-xs leading-relaxed text-(--ink-secondary)">
              {{ aiReport.journalThoughtLeadership.alignmentWithPortfolio }}
            </p>
          </div>

          <!-- Block 3: Suggested Next Topics -->
          <div
            v-if="aiReport.journalThoughtLeadership.suggestedTopics.length > 0"
            class="p-4"
          >
            <div class="mb-2.5 flex items-center justify-between">
              <p class="font-mono text-[10px] uppercase tracking-[0.16em] text-(--ink-muted)">
                Recommended Editorial Angles
              </p>
              <span class="font-mono text-[10px] tabular-nums text-(--ink-muted)">
                0{{ aiReport.journalThoughtLeadership.suggestedTopics.length }}
              </span>
            </div>
            <div class="flex flex-wrap gap-2">
              <span
                v-for="(topic, idx) in aiReport.journalThoughtLeadership.suggestedTopics"
                :key="topic"
                class="inline-flex items-baseline gap-2 rounded-lg border border-(--glass-border) bg-(--surface-elevated)/40 px-2.5 py-1 text-xs text-(--ink-primary)"
              >
                <span class="font-mono text-[10px] text-tone-signal">0{{ idx + 1 }}</span>
                <span>{{ topic }}</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </UiGlassCard>
</template>