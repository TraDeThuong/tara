<script setup lang="ts">
import { computed } from 'vue';
import type { PortfolioAssessmentAiReport } from '@tara/contracts';

const props = defineProps<{
  aiReport: PortfolioAssessmentAiReport | null;
  isRunning: boolean;
}>();

const emit = defineEmits<{
  openEvidence: [title: string, evidenceIds: string[]];
}>();

interface PillarMeta {
  label: string;
  icon: string;
  code: string;
}

const pillarConfig: Record<string, PillarMeta> = {
  SKILLS: { label: 'Skills & Stack', icon: 'i-lucide-cpu', code: 'SYS.01' },
  EXPERIENCE: { label: 'Work Experience', icon: 'i-lucide-briefcase', code: 'SYS.02' },
  PROJECTS: { label: 'Projects & Proof', icon: 'i-lucide-rocket', code: 'SYS.03' },
  CREDENTIALS: { label: 'Education & Certs', icon: 'i-lucide-award', code: 'SYS.04' },
  JOURNAL: { label: 'Journal & Story', icon: 'i-lucide-book-open', code: 'SYS.05' },
};

function getPillarMeta(key: string): PillarMeta {
  return pillarConfig[key] ?? { label: key, icon: 'i-lucide-layers', code: 'SYS.00' };
}

function getScoreTheme(score: number) {
  if (score >= 80) {
    return {
      badge: 'success' as const,
      text: 'text-tone-success',
      bar: 'bg-tone-success dark:shadow-[0_0_10px_color-mix(in_oklab,var(--tone-success)_60%,transparent)]',
      borderHover: 'hover:border-tone-success/40',
    };
  }
  if (score >= 60) {
    return {
      badge: 'primary' as const,
      text: 'text-tone-info',
      bar: 'bg-tone-info dark:shadow-[0_0_10px_color-mix(in_oklab,var(--tone-info)_60%,transparent)]',
      borderHover: 'hover:border-tone-info/40',
    };
  }
  if (score >= 40) {
    return {
      badge: 'warning' as const,
      text: 'text-tone-warning',
      bar: 'bg-tone-warning dark:shadow-[0_0_10px_color-mix(in_oklab,var(--tone-warning)_60%,transparent)]',
      borderHover: 'hover:border-tone-warning/40',
    };
  }
  return {
    badge: 'error' as const,
    text: 'text-tone-danger',
    bar: 'bg-tone-danger dark:shadow-[0_0_10px_color-mix(in_oklab,var(--tone-danger)_60%,transparent)]',
    borderHover: 'hover:border-tone-danger/40',
  };
}

// Calculate SVG gauge circle metrics (r = 36 -> circumference ~ 226.2)
const radius = 36;
const circumference = 2 * Math.PI * radius;

const brandScore = computed(() => props.aiReport?.recruiterPositioning.brandConsistencyScore ?? 0);
const brandStrokeOffset = computed(() => {
  const clamped = Math.min(100, Math.max(0, brandScore.value));
  return circumference - (clamped / 100) * circumference;
});
const brandTheme = computed(() => getScoreTheme(brandScore.value));
</script>

<template>
  <UiGlassCard variant="crystal" padding="md" class="relative overflow-hidden">
    <!-- Ambient Tech Glow & Subtle Grid Overlay -->
    <div
      class="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-tone-info/10 blur-3xl"
      aria-hidden="true"
    />
    <div
      class="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.03)_1px,transparent_1px)] [background-size:16px_16px]"
      aria-hidden="true"
    />

    <!-- Header Section -->
    <div class="relative z-10 mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-(--glass-border)/60 pb-3.5">
      <div class="flex items-center gap-3">
        <div class="relative flex h-9 w-9 items-center justify-center rounded-xl border border-tone-info/30 bg-tone-info/10 text-tone-info dark:shadow-[0_0_15px_color-mix(in_oklab,var(--tone-info)_20%,transparent)]">
          <UIcon name="i-lucide-scan-eye" class="h-5 w-5" />
          <span
            v-if="isRunning"
            class="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5"
          >
            <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-tone-info opacity-75" />
            <span class="relative inline-flex h-2.5 w-2.5 rounded-full bg-tone-info" />
          </span>
        </div>
        <div>
          <div class="flex items-center gap-2">
            <h2 class="font-display text-base font-bold tracking-tight text-(--ink-primary)">
              Recruiter Lens &amp; Career Positioning
            </h2>
            <span class="hidden rounded border border-(--glass-border) bg-(--surface-elevated)/60 px-1.5 py-0.5 font-mono text-[10px] tracking-widest text-(--ink-muted) sm:inline-block">
              AI.TELEMETRY
            </span>
          </div>
          <p class="text-xs text-(--ink-muted)">
            Automated market perception &amp; 5-pillar portfolio signal analysis
          </p>
        </div>
      </div>

      <!-- Telemetry Confidence Pill -->
      <div
        v-if="aiReport"
        class="flex items-center gap-2 rounded-full border border-tone-info/30 bg-tone-info/10 px-3 py-1 backdrop-blur-md"
      >
        <span class="h-1.5 w-1.5 rounded-full bg-tone-info shadow-[0_0_8px_currentColor]" />
        <span class="font-mono text-[11px] font-medium uppercase tracking-wider text-tone-info">
          Signal Confidence: <strong class="font-bold text-(--ink-primary)">{{ aiReport.recruiterPositioning.confidence }}</strong>
        </span>
      </div>
    </div>

    <!-- Empty / Running State -->
    <div
      v-if="!aiReport"
      class="relative z-10 overflow-hidden rounded-2xl border border-dashed border-(--glass-border) bg-(--surface-elevated)/20 p-8 text-center"
    >
      <!-- Scanning animation bar when running -->
      <div
        v-if="isRunning"
        class="animate-scan pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-tone-info to-transparent dark:shadow-[0_0_15px_color-mix(in_oklab,var(--tone-info)_80%,transparent)]"
      />

      <div class="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-(--glass-border) bg-(--surface-elevated)/50 text-tone-info">
        <UIcon
          :name="isRunning ? 'i-lucide-radar' : 'i-lucide-sparkles'"
          class="h-6 w-6"
          :class="{ 'animate-spin': isRunning }"
        />
      </div>

      <template v-if="isRunning">
        <p class="font-display text-sm font-semibold text-(--ink-primary)">
          Synthesizing Recruiter Telemetry...
        </p>
        <p class="mx-auto mt-1 max-w-md text-xs leading-relaxed text-(--ink-secondary)">
          AI evaluation is running in the background. Positioning &amp; pillar scores will appear automatically when ready.
        </p>
      </template>

      <template v-else>
        <p class="font-display text-sm font-semibold text-(--ink-primary)">
          Awaiting AI Diagnostic Scan
        </p>
        <p class="mx-auto mt-1 max-w-md text-xs leading-relaxed text-(--ink-secondary)">
          No AI assessment report yet. Publish content or click <strong class="text-(--ink-primary)">Run AI Evaluation</strong> above to generate the recruiter lens review.
        </p>
      </template>
    </div>

    <!-- Main Assessment Content -->
    <div v-else class="relative z-10 space-y-5">
      <!-- Top Bento Row: Role Positioning + Radial Brand Consistency -->
      <div class="grid gap-4 lg:grid-cols-12">
        <!-- Left 8 cols: Inferred Role & 30s Pitch -->
        <div class="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-(--glass-border) bg-gradient-to-br from-(--surface-elevated)/60 to-(--surface-elevated)/20 p-5 transition-all duration-300 hover:border-tone-info/30 lg:col-span-8">
          <div>
            <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span class="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-tone-info">
                <UIcon name="i-lucide-crosshair" class="h-3.5 w-3.5" />
                Target Positioning
              </span>
              <UBadge
                color="neutral"
                variant="subtle"
                size="xs"
                class="font-mono uppercase tracking-wider"
                :title="
                  aiReport.scoringMeta?.seniorityCalibration?.wasCapped
                    ? `Calibrated from ${aiReport.scoringMeta.seniorityCalibration.rawSeniority}: ${aiReport.scoringMeta.seniorityCalibration.reason ?? 'Tenure ceiling applied'}`
                    : undefined
                "
              >
                {{ aiReport.recruiterPositioning.perceivedSeniority }}
              </UBadge>
            </div>

            <h3 class="font-display text-xl font-bold tracking-tight text-(--ink-primary) sm:text-2xl">
              {{ aiReport.recruiterPositioning.inferredRole }}
            </h3>

            <!-- 30s Recruiter Pitch Box -->
            <div class="mt-3.5 rounded-xl border border-(--glass-border)/70 bg-(--surface-elevated)/40 p-3.5">
              <div class="mb-1 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-(--ink-muted)">
                <UIcon name="i-lucide-timer" class="h-3 w-3 text-tone-info" />
                30-Second Executive Impression
              </div>
              <p class="text-sm leading-relaxed text-(--ink-secondary)">
                {{ aiReport.recruiterPositioning.recruiterSummary30s }}
              </p>
            </div>
          </div>

          <!-- Core Domains Chips -->
          <div
            v-if="aiReport.recruiterPositioning.coreDomains.length > 0"
            class="mt-4 flex flex-wrap items-center gap-1.5 pt-1"
          >
            <span class="mr-1 font-mono text-[10px] uppercase tracking-wider text-(--ink-muted)">
              Domains:
            </span>
            <span
              v-for="domain in aiReport.recruiterPositioning.coreDomains"
              :key="domain"
              class="inline-flex items-center gap-1 rounded-md border border-tone-info/25 bg-tone-info/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-tone-info transition-colors hover:border-tone-info/50 hover:bg-tone-info/20"
            >
              <span class="text-tone-info">#</span>{{ domain }}
            </span>
          </div>
        </div>

        <!-- Right 4 cols: Radial HUD Brand Consistency Gauge -->
        <div class="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-(--glass-border) bg-gradient-to-b from-(--surface-elevated)/60 to-(--surface-elevated)/20 p-5 lg:col-span-4">
          <div class="flex items-center justify-between">
            <span class="font-mono text-[11px] uppercase tracking-wider text-(--ink-muted)">
              Brand Alignment
            </span>
            <UIcon name="i-lucide-shield-check" class="h-4 w-4" :class="brandTheme.text" />
          </div>

          <!-- Circular SVG Gauge -->
          <div class="my-3 flex items-center gap-4">
            <div class="relative flex h-24 w-24 shrink-0 items-center justify-center">
              <svg class="h-24 w-24 -rotate-90 transform" viewBox="0 0 88 88">
                <!-- Track Circle -->
                <circle
                  cx="44"
                  cy="44"
                  :r="radius"
                  stroke="currentColor"
                  stroke-width="6"
                  fill="transparent"
                  class="text-(--glass-border)"
                />
                <!-- Progress Circle -->
                <circle
                  cx="44"
                  cy="44"
                  :r="radius"
                  stroke="currentColor"
                  stroke-width="6"
                  stroke-linecap="round"
                  fill="transparent"
                  :stroke-dasharray="circumference"
                  :stroke-dashoffset="brandStrokeOffset"
                  class="transition-all duration-1000 ease-out"
                  :class="brandTheme.text"
                />
              </svg>
              <div class="absolute inset-0 flex flex-col items-center justify-center">
                <span class="font-display text-2xl font-bold leading-none text-(--ink-primary)">
                  {{ brandScore }}
                </span>
                <span class="mt-0.5 font-mono text-[10px] text-(--ink-muted)">/100</span>
              </div>
            </div>

            <p class="text-xs leading-relaxed text-(--ink-secondary)">
              {{ aiReport.recruiterPositioning.brandConsistencyVerdict }}
            </p>
          </div>

          <!-- Bottom micro status bar -->
          <div class="flex items-center justify-between border-t border-(--glass-border)/60 pt-2.5 font-mono text-[10px] text-(--ink-muted)">
            <span>COHERENCE INDEX</span>
            <span :class="brandTheme.text" class="font-semibold uppercase">
              {{ brandScore >= 80 ? 'Optimal' : brandScore >= 60 ? 'Aligned' : 'Fragmented' }}
            </span>
          </div>
        </div>
      </div>

      <!-- Bottom Row: 5-Pillar Diagnostic Matrix -->
      <div>
        <div class="mb-2.5 flex items-center justify-between">
          <span class="font-mono text-[11px] font-semibold uppercase tracking-wider text-(--ink-muted)">
            5-Pillar Signal Matrix
          </span>
          <span class="font-mono text-[10px] text-(--ink-muted)">
            CLICK CITATIONS TO INSPECT SOURCE PROOF
          </span>
        </div>

        <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <div
            v-for="pillar in aiReport.pillarAssessments"
            :key="pillar.pillar"
            class="group relative flex flex-col justify-between overflow-hidden rounded-xl border border-(--glass-border) bg-(--surface-elevated)/30 p-4 transition-all duration-300 hover:-translate-y-0.5 hover:bg-(--surface-elevated)/50 hover:shadow-lg"
            :class="getScoreTheme(pillar.score).borderHover"
          >
            <div>
              <!-- Top Pillar Code & Icon -->
              <div class="mb-2.5 flex items-center justify-between gap-2">
                <div class="flex items-center gap-1.5">
                  <div class="flex h-6 w-6 items-center justify-center rounded-md border border-(--glass-border) bg-(--surface-elevated)/60 text-(--ink-secondary) transition-colors group-hover:text-(--ink-primary)">
                    <UIcon :name="getPillarMeta(pillar.pillar).icon" class="h-3.5 w-3.5" />
                  </div>
                  <span class="font-mono text-[10px] tracking-wider text-(--ink-muted)">
                    {{ getPillarMeta(pillar.pillar).code }}
                  </span>
                </div>

                <div class="flex items-center gap-2">
                  <span
                    v-if="aiReport.scoringMeta?.pillarWeights?.[pillar.pillar]"
                    class="rounded border border-(--glass-border) bg-(--surface-elevated)/60 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wider text-(--ink-muted)"
                  >
                    WT {{ Math.round(aiReport.scoringMeta.pillarWeights[pillar.pillar] * 100) }}%
                  </span>
                  <span
                    class="font-mono text-sm font-bold tabular-nums"
                    :class="getScoreTheme(pillar.score).text"
                  >
                    {{ pillar.score }}<span class="text-[10px] font-normal text-(--ink-muted)">%</span>
                  </span>
                </div>
              </div>

              <!-- Pillar Title -->
              <div class="font-mono text-[11px] font-semibold uppercase tracking-wider text-(--ink-secondary)">
                {{ getPillarMeta(pillar.pillar).label }}
              </div>

              <!-- Glowing Progress Bar -->
              <div class="my-2.5 h-1.5 w-full overflow-hidden rounded-full bg-(--glass-border)/70">
                <div
                  class="h-full rounded-full transition-all duration-700 ease-out"
                  :class="getScoreTheme(pillar.score).bar"
                  :style="{ width: `${Math.min(100, Math.max(0, pillar.score))}%` }"
                />
              </div>

              <!-- Headline & Summary -->
              <p class="mt-2 text-xs font-semibold leading-snug text-(--ink-primary)">
                {{ pillar.headline }}
              </p>
              <p class="mt-1.5 text-xs leading-relaxed text-(--ink-secondary)">
                {{ pillar.summary }}
              </p>
            </div>

            <!-- Interactive Evidence Pill Footer -->
            <div class="mt-4 border-t border-(--glass-border)/50 pt-2.5">
              <button
                v-if="pillar.evidenceIds.length > 0"
                type="button"
                class="inline-flex w-full cursor-pointer items-center justify-between rounded-lg border border-(--glass-border) bg-(--surface-elevated)/50 px-2.5 py-1.5 font-mono text-[11px] text-(--accent-primary) transition-all hover:border-tone-info/40 hover:bg-tone-info/10"
                @click="emit('openEvidence', `${getPillarMeta(pillar.pillar).label} Evidence`, pillar.evidenceIds)"
              >
                <span class="inline-flex items-center gap-1.5">
                  <UIcon name="i-lucide-file-search" class="h-3.5 w-3.5" />
                  <span>{{ pillar.evidenceIds.length }} {{ pillar.evidenceIds.length === 1 ? 'Citation' : 'Citations' }}</span>
                </span>
                <UIcon name="i-lucide-arrow-up-right" class="h-3 w-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>
              <div
                v-else
                class="flex items-center gap-1.5 py-1 font-mono text-[10px] text-(--ink-muted)"
              >
                <UIcon name="i-lucide-minus-circle" class="h-3 w-3" />
                <span>No direct citations</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </UiGlassCard>
</template>

<style scoped>
@keyframes scan {
  0% {
    transform: translateY(0);
    opacity: 0;
  }
  15% {
    opacity: 1;
  }
  85% {
    opacity: 1;
  }
  100% {
    transform: translateY(180px);
    opacity: 0;
  }
}

.animate-scan {
  animation: scan 2.8s cubic-bezier(0.4, 0, 0.2, 1) infinite;
}
</style>