<script setup lang="ts">
import { computed, ref } from 'vue';
import type { InsightsSkillMatrix } from '@tara/contracts';
import type { EChartsCoreOption } from 'echarts/core';

const props = defineProps<{
  skillMatrix: InsightsSkillMatrix;
}>();

const chartTheme = useChartTheme();
const activeTab = ref<'proven' | 'unproven' | 'unlisted'>('proven');

const coverageTheme = computed(() => {
  const pct = props.skillMatrix.evidenceCoveragePercent;
  if (pct >= 70) {
    return {
      badge: 'success' as const,
      text: 'text-tone-success',
      bar: 'bg-tone-success dark:shadow-[0_0_10px_color-mix(in_oklab,var(--tone-success)_60%,transparent)]',
      label: 'HIGH INTEGRITY',
    };
  }
  if (pct >= 40) {
    return {
      badge: 'warning' as const,
      text: 'text-tone-warning',
      bar: 'bg-tone-warning dark:shadow-[0_0_10px_color-mix(in_oklab,var(--tone-warning)_60%,transparent)]',
      label: 'MODERATE',
    };
  }
  return {
    badge: 'neutral' as const,
    text: 'text-tone-info',
    bar: 'bg-tone-info dark:shadow-[0_0_10px_color-mix(in_oklab,var(--tone-info)_60%,transparent)]',
    label: 'LOW PROOF',
  };
});

const radarOption = computed<EChartsCoreOption>(() => {
  const t = chartTheme.value;
  const categories = props.skillMatrix.byCategory.slice(0, 8);
  const maxVal = Math.max(3, ...categories.map((c) => c.total));

  return {
    tooltip: {
      trigger: 'item',
      backgroundColor: t.tooltipBg,
      borderColor: t.tooltipBorder,
      textStyle: { color: t.inkPrimary, fontSize: 12 },
    },
    legend: {
      bottom: 0,
      itemWidth: 10,
      itemHeight: 10,
      icon: 'circle',
      textStyle: { color: t.inkSecondary, fontSize: 11, fontFamily: 'monospace' },
      data: ['Declared Skills', 'Proven in Work/Projects'],
    },
    radar: {
      radius: '62%',
      center: ['50%', '45%'],
      splitNumber: 4,
      indicator: categories.map((c) => ({
        name: c.category,
        max: maxVal,
      })),
      axisName: {
        color: t.inkSecondary,
        fontSize: 11,
        fontWeight: 500,
      },
      splitLine: { lineStyle: { color: t.gridLine, type: 'dashed' } },
      axisLine: { lineStyle: { color: t.gridLine } },
      splitArea: { areaStyle: { color: [withAlpha(t.info, 0.05), 'transparent'] } },
    },
    series: [
      {
        type: 'radar',
        symbol: 'circle',
        symbolSize: 5,
        data: [
          {
            value: categories.map((c) => c.total),
            name: 'Declared Skills',
            areaStyle: { color: withAlpha(t.info, t.isDark ? 0.18 : 0.12) },
            lineStyle: { color: t.info, width: 2, type: 'dashed' },
            itemStyle: { color: t.info, borderColor: t.pointBorder, borderWidth: 1 },
          },
          {
            value: categories.map((c) => c.provenCount),
            name: 'Proven in Work/Projects',
            areaStyle: { color: withAlpha(t.success, t.isDark ? 0.28 : 0.2) },
            lineStyle: { color: t.success, width: 2.5 },
            itemStyle: { color: t.success, borderColor: t.pointBorder, borderWidth: 1.5 },
          },
        ],
      },
    ],
  };
});

const totalSkillsCount = computed(() => {
  const { core, proficient, exploring } = props.skillMatrix.byProficiency;
  return Math.max(1, core + proficient + exploring);
});

const coreStackSlots = computed(() => {
  const slots = [...props.skillMatrix.coreStack];
  while (slots.length < 5) {
    slots.push(null as any);
  }
  return slots.slice(0, 5);
});

const tabItems = computed(() => [
  {
    label: `Proven (${props.skillMatrix.provenSkills.length})`,
    value: 'proven',
    icon: 'i-lucide-shield-check',
  },
  {
    label: `Unproven (${props.skillMatrix.unprovenSkills.length})`,
    value: 'unproven',
    icon: 'i-lucide-alert-triangle',
  },
  {
    label: `Unlisted Tech (${props.skillMatrix.unlistedTech.length})`,
    value: 'unlisted',
    icon: 'i-lucide-sparkles',
  },
]);
</script>

<template>
  <UiGlassCard variant="crystal" padding="md" class="relative overflow-hidden">
    <!-- Ambient Background Glow & Tech Grid -->
    <div
      class="pointer-events-none absolute -top-28 -left-24 h-64 w-64 rounded-full bg-tone-success/10 blur-3xl"
      aria-hidden="true"
    />
    <div
      class="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.03)_1px,transparent_1px)] [background-size:16px_16px]"
      aria-hidden="true"
    />

    <!-- Header Section -->
    <div class="relative z-10 mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-(--glass-border)/60 pb-3.5">
      <div class="flex items-center gap-3">
        <div class="flex h-9 w-9 items-center justify-center rounded-xl border border-tone-info/30 bg-tone-info/10 text-tone-info dark:shadow-[0_0_15px_color-mix(in_oklab,var(--tone-info)_20%,transparent)]">
          <UIcon name="i-lucide-cpu" class="h-5 w-5" />
        </div>
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="font-display text-base font-bold tracking-tight text-(--ink-primary)">
              Skill Matrix &amp; Evidence Coverage
            </h2>
            <span class="hidden rounded border border-(--glass-border) bg-(--surface-elevated)/60 px-1.5 py-0.5 font-mono text-[10px] tracking-widest text-(--ink-muted) sm:inline-block">
              CAPABILITY.RADAR
            </span>
          </div>
          <p class="text-xs text-(--ink-muted)">
            Cross-referenced capability mapping against real project &amp; work proofs
          </p>
        </div>
      </div>

      <!-- Right Controls: Evidence Meter + Manage Button -->
      <div class="flex flex-wrap items-center gap-3">
        <div class="flex items-center gap-2.5 rounded-xl border border-(--glass-border) bg-(--surface-elevated)/40 px-3 py-1.5">
          <div class="text-right">
            <div class="font-mono text-[10px] uppercase tracking-wider text-(--ink-muted)">
              Evidence Coverage
            </div>
            <div class="mt-0.5 h-1 w-24 overflow-hidden rounded-full bg-(--glass-border)">
              <div
                class="h-full rounded-full transition-all duration-700"
                :class="coverageTheme.bar"
                :style="{ width: `${Math.min(100, Math.max(0, skillMatrix.evidenceCoveragePercent))}%` }"
              />
            </div>
          </div>
          <span class="font-display text-sm font-bold tabular-nums" :class="coverageTheme.text">
            {{ skillMatrix.evidenceCoveragePercent }}%
          </span>
        </div>

        <UButton
          to="/admin/skills"
          size="xs"
          color="neutral"
          variant="soft"
          icon="i-lucide-sliders-horizontal"
          class="font-mono"
        >
          Manage Skills
        </UButton>
      </div>
    </div>

    <!-- Main Grid -->
    <div class="relative z-10 grid gap-6 lg:grid-cols-12">
      <!-- Left Column (5 cols): Radar HUD + Proficiency Tiers + Core Stack Loadout -->
      <div class="space-y-4 lg:col-span-5">
        <!-- Radar Viewport -->
        <div
          v-if="skillMatrix.byCategory.length >= 3"
          class="relative overflow-hidden rounded-2xl border border-(--glass-border) bg-gradient-to-b from-(--surface-elevated)/50 to-(--surface-elevated)/20 p-3.5"
        >
          <div class="mb-1 flex items-center justify-between px-1">
            <span class="font-mono text-[10px] uppercase tracking-widest text-(--ink-muted)">
              MULTI-AXIS CAPABILITY TOPOLOGY
            </span>
            <span class="font-mono text-[10px] font-semibold text-tone-success">
              ● LIVE SYNC
            </span>
          </div>
          <AdminInsightsEChartBox :option="radarOption" height-class="h-64" />
        </div>

        <div
          v-else
          class="flex h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-(--glass-border) bg-(--surface-elevated)/20 p-5 text-center"
        >
          <UIcon name="i-lucide-radar" class="mb-2 h-6 w-6 text-(--ink-muted)" />
          <p class="text-xs font-medium text-(--ink-secondary)">
            Insufficient Topology Data
          </p>
          <p class="mt-1 max-w-xs text-[11px] text-(--ink-muted)">
            Publish skills across at least 3 categories to render the capability radar chart.
          </p>
        </div>

        <!-- 3 Proficiency Tier Cards -->
        <div class="grid grid-cols-3 gap-2.5">
          <!-- CORE -->
          <div class="relative overflow-hidden rounded-xl border border-(--glass-border) bg-(--surface-elevated)/40 p-3 transition-colors hover:border-tone-success/40">
            <div class="flex items-center justify-between">
              <span class="font-mono text-[10px] font-semibold uppercase tracking-wider text-tone-success">
                CORE
              </span>
              <UIcon name="i-lucide-zap" class="h-3.5 w-3.5 text-tone-success" />
            </div>
            <p class="mt-1 font-display text-xl font-bold tabular-nums text-(--ink-primary)">
              {{ skillMatrix.byProficiency.core }}
            </p>
            <div class="mt-2 h-1 w-full overflow-hidden rounded-full bg-(--glass-border)">
              <div
                class="h-full rounded-full bg-tone-success"
                :style="{ width: `${(skillMatrix.byProficiency.core / totalSkillsCount) * 100}%` }"
              />
            </div>
          </div>

          <!-- PROFICIENT -->
          <div class="relative overflow-hidden rounded-xl border border-(--glass-border) bg-(--surface-elevated)/40 p-3 transition-colors hover:border-tone-info/40">
            <div class="flex items-center justify-between">
              <span class="font-mono text-[10px] font-semibold uppercase tracking-wider text-tone-info">
                PROFICIENT
              </span>
              <UIcon name="i-lucide-layers" class="h-3.5 w-3.5 text-tone-info" />
            </div>
            <p class="mt-1 font-display text-xl font-bold tabular-nums text-(--ink-primary)">
              {{ skillMatrix.byProficiency.proficient }}
            </p>
            <div class="mt-2 h-1 w-full overflow-hidden rounded-full bg-(--glass-border)">
              <div
                class="h-full rounded-full bg-tone-info"
                :style="{ width: `${(skillMatrix.byProficiency.proficient / totalSkillsCount) * 100}%` }"
              />
            </div>
          </div>

          <!-- EXPLORING -->
          <div class="relative overflow-hidden rounded-xl border border-(--glass-border) bg-(--surface-elevated)/40 p-3 transition-colors hover:border-tone-accent/40">
            <div class="flex items-center justify-between">
              <span class="font-mono text-[10px] font-semibold uppercase tracking-wider text-tone-accent">
                EXPLORING
              </span>
              <UIcon name="i-lucide-compass" class="h-3.5 w-3.5 text-tone-accent" />
            </div>
            <p class="mt-1 font-display text-xl font-bold tabular-nums text-(--ink-primary)">
              {{ skillMatrix.byProficiency.exploring }}
            </p>
            <div class="mt-2 h-1 w-full overflow-hidden rounded-full bg-(--glass-border)">
              <div
                class="h-full rounded-full bg-tone-accent"
                :style="{ width: `${(skillMatrix.byProficiency.exploring / totalSkillsCount) * 100}%` }"
              />
            </div>
          </div>
        </div>

        <!-- 5-Slot Core Stack Loadout -->
        <div class="rounded-2xl border border-(--glass-border) bg-(--surface-elevated)/30 p-3.5">
          <div class="mb-2.5 flex items-center justify-between">
            <span class="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-(--ink-secondary)">
              <UIcon name="i-lucide-cpu" class="h-3.5 w-3.5 text-tone-info" />
              Core Stack Loadout
            </span>
            <span class="font-mono text-[11px] font-bold text-tone-info">
              {{ skillMatrix.coreStack.length }} / 5 SLOTS
            </span>
          </div>

          <div class="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            <template v-for="(item, idx) in coreStackSlots" :key="item ? item.id : `empty-${idx}`">
              <div
                v-if="item"
                class="flex items-center justify-between rounded-lg border border-(--glass-border) bg-(--surface-elevated)/60 px-2.5 py-1.5 transition-colors hover:border-tone-info/40"
              >
                <div class="flex items-center gap-2 truncate">
                  <span
                    class="h-1.5 w-1.5 shrink-0 rounded-full"
                    :class="item.proofCount > 0 ? 'bg-tone-success dark:shadow-[0_0_6px_var(--tone-success)]' : 'bg-tone-warning'"
                  />
                  <span class="truncate text-xs font-semibold text-(--ink-primary)">
                    {{ item.name }}
                  </span>
                </div>
                <span
                  class="ml-2 shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px]"
                  :class="item.proofCount > 0 ? 'bg-tone-success/12 font-semibold text-tone-success' : 'bg-tone-warning/10 text-tone-warning'"
                >
                  {{ item.proofCount }}p
                </span>
              </div>

              <div
                v-else
                class="flex items-center justify-between rounded-lg border border-dashed border-(--glass-border)/70 bg-(--surface-elevated)/15 px-2.5 py-1.5 font-mono text-[10px] text-(--ink-muted)"
              >
                <span>SLOT 0{{ idx + 1 }}</span>
                <span>UNASSIGNED</span>
              </div>
            </template>
          </div>
        </div>
      </div>

      <!-- Right Column (7 cols): Evidence Verification Console -->
      <div class="flex flex-col rounded-2xl border border-(--glass-border) bg-(--surface-elevated)/20 p-4 lg:col-span-7">
        <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
          <UTabs v-model="activeTab" :items="tabItems" size="xs" />
          <span class="hidden font-mono text-[10px] uppercase tracking-wider text-(--ink-muted) sm:inline-block">
            EVIDENCE AUDIT LOG
          </span>
        </div>

        <!-- TAB 1: PROVEN SKILLS -->
        <div
          v-if="activeTab === 'proven'"
          class="max-h-[430px] flex-1 space-y-2.5 overflow-y-auto pr-1"
        >
          <div
            v-if="skillMatrix.provenSkills.length === 0"
            class="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-(--glass-border) p-5 text-center"
          >
            <UIcon name="i-lucide-search-x" class="mb-2 h-6 w-6 text-(--ink-muted)" />
            <p class="text-xs text-(--ink-muted)">
              No published skills matched techStack tags in published projects or experiences yet.
            </p>
          </div>

          <div
            v-for="skill in skillMatrix.provenSkills"
            :key="skill.id"
            class="group relative overflow-hidden rounded-xl border border-(--glass-border) border-l-2 border-l-tone-success bg-(--surface-elevated)/40 p-3.5 transition-all hover:border-tone-success/40 hover:bg-(--surface-elevated)/60"
          >
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-display text-sm font-bold text-(--ink-primary)">
                    {{ skill.name }}
                  </span>
                  <span class="rounded border border-(--glass-border) bg-(--surface-elevated)/80 px-1.5 py-0.5 font-mono text-[10px] text-(--ink-muted)">
                    {{ skill.category }}
                  </span>
                  <UBadge color="neutral" variant="soft" size="xs" class="font-mono text-[10px]">
                    {{ skill.proficiency }}
                  </UBadge>
                </div>

                <!-- Matched Sources Chips -->
                <div class="mt-2 flex flex-wrap items-center gap-1.5">
                  <span class="font-mono text-[10px] uppercase tracking-wider text-(--ink-muted)">
                    Verified in:
                  </span>
                  <span
                    v-for="(src, sIdx) in skill.matchedSources"
                    :key="sIdx"
                    class="inline-flex items-center gap-1 rounded-md border border-tone-success/25 bg-tone-success/10 px-2 py-0.5 text-[11px] font-medium text-tone-success"
                  >
                    <UIcon name="i-lucide-check-circle-2" class="h-3 w-3 text-tone-success" />
                    {{ src.title }}
                  </span>
                </div>
              </div>

              <div class="flex shrink-0 items-center gap-1.5 rounded-lg border border-tone-success/30 bg-tone-success/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-tone-success">
                <UIcon name="i-lucide-shield-check" class="h-3.5 w-3.5" />
                {{ skill.proofCount }} {{ skill.proofCount === 1 ? 'Proof' : 'Proofs' }}
              </div>
            </div>
          </div>
        </div>

        <!-- TAB 2: UNPROVEN SKILLS -->
        <div
          v-else-if="activeTab === 'unproven'"
          class="max-h-[430px] flex-1 space-y-2.5 overflow-y-auto pr-1"
        >
          <div
            v-if="skillMatrix.unprovenSkills.length === 0"
            class="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-tone-success/30 bg-tone-success/5 p-5 text-center"
          >
            <UIcon name="i-lucide-badge-check" class="mb-2 h-7 w-7 text-tone-success" />
            <p class="text-xs font-semibold text-tone-success">
              100% Skill Verification Achieved
            </p>
            <p class="mt-1 text-[11px] text-(--ink-secondary)">
              Every published skill is backed by at least one published project or work experience.
            </p>
          </div>

          <div
            v-for="skill in skillMatrix.unprovenSkills"
            :key="skill.id"
            class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-(--glass-border) border-l-2 bg-(--surface-elevated)/40 p-3.5 transition-all hover:bg-(--surface-elevated)/60"
            :class="skill.proficiency === 'CORE' ? 'border-l-tone-danger hover:border-tone-danger/40' : 'border-l-tone-warning hover:border-tone-warning/40'"
          >
            <div>
              <div class="flex items-center gap-2">
                <span class="font-display text-sm font-bold text-(--ink-primary)">
                  {{ skill.name }}
                </span>
                <span class="rounded border border-(--glass-border) bg-(--surface-elevated)/80 px-1.5 py-0.5 font-mono text-[10px] text-(--ink-muted)">
                  {{ skill.category }}
                </span>
              </div>
              <p class="mt-1 flex items-center gap-1.5 text-[11px] text-(--ink-muted)">
                <UIcon name="i-lucide-unlink" class="h-3 w-3 text-tone-warning" />
                No matching published project or experience techStack
              </p>
            </div>

            <UBadge
              :color="skill.proficiency === 'CORE' ? 'error' : 'warning'"
              variant="subtle"
              size="xs"
              class="font-mono"
            >
              {{ skill.proficiency }} · UNVERIFIED
            </UBadge>
          </div>
        </div>

        <!-- TAB 3: UNLISTED TECH -->
        <div
          v-else
          class="max-h-[430px] flex-1 space-y-2.5 overflow-y-auto pr-1"
        >
          <div
            v-if="skillMatrix.unlistedTech.length === 0"
            class="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-(--glass-border) p-5 text-center"
          >
            <UIcon name="i-lucide-check-check" class="mb-2 h-6 w-6 text-(--ink-muted)" />
            <p class="text-xs text-(--ink-muted)">
              All technologies used in published projects and experiences are already listed in Skills.
            </p>
          </div>

          <div
            v-for="tech in skillMatrix.unlistedTech"
            :key="tech.name"
            class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-(--glass-border) border-l-2 border-l-tone-info bg-(--surface-elevated)/40 p-3.5 transition-all hover:border-tone-info/40 hover:bg-(--surface-elevated)/60"
          >
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2">
                <span class="font-display text-sm font-bold text-(--ink-primary)">
                  {{ tech.name }}
                </span>
                <span class="rounded border border-tone-info/30 bg-tone-info/10 px-1.5 py-0.5 font-mono text-[10px] text-tone-info">
                  DETECTED {{ tech.count }}x
                </span>
              </div>
              <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span class="font-mono text-[10px] uppercase tracking-wider text-(--ink-muted)">
                  Found in:
                </span>
                <span
                  v-for="(src, tIdx) in tech.matchedSources"
                  :key="tIdx"
                  class="rounded bg-(--surface-elevated)/80 px-1.5 py-0.5 text-[11px] text-(--ink-secondary)"
                >
                  {{ src.title }}
                </span>
              </div>
            </div>

            <UButton
              to="/admin/skills"
              size="xs"
              color="primary"
              variant="soft"
              icon="i-lucide-plus-circle"
              class="shrink-0 font-mono"
            >
              Index Skill
            </UButton>
          </div>
        </div>
      </div>
    </div>
  </UiGlassCard>
</template>