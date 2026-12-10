<script setup lang="ts">
import type {
  JdHiringStatus,
  JobDescriptionDto,
  StructuredRequirement,
  StructuredResponsibility,
} from '@tara/contracts';

const props = defineProps<{
  jd: JobDescriptionDto;
  structuring: boolean;
}>();

const emit = defineEmits<{
  structure: [forceRestructure: boolean];
}>();

type WorkspaceTab = 'REQUIREMENTS' | 'RESPONSIBILITIES';
type RequirementFilter = 'ALL' | 'MANDATORY' | 'PREFERRED' | 'INFERRED';

const activeTab = ref<WorkspaceTab>('REQUIREMENTS');
const activeFilter = ref<RequirementFilter>('ALL');
const selectedCategory = ref<string>('ALL');
const searchQuery = ref('');
const copiedItemId = ref<string | null>(null);
const rulesScrollContainer = ref<HTMLElement | null>(null);
const showScrollTop = ref(false);

const structured = computed(() => props.jd.structuredRequirementsJson);
const requirements = computed(() => structured.value?.requirements ?? []);
const responsibilities = computed(() => structured.value?.responsibilities ?? []);

const hiringStatus = computed<JdHiringStatus>(
  () => structured.value?.hiringStatus ?? 'UNKNOWN',
);
const targetTimeline = computed(() => structured.value?.targetTimeline ?? null);
const region = computed(() => structured.value?.region ?? null);

// Aggregate counts, ratios, and per-category breakdown over candidate requirements
const stats = computed(() => {
  let mandatory = 0;
  let preferred = 0;
  let inferred = 0;
  const categoryMap = new Map<string, number>();

  for (const req of requirements.value) {
    if (req.importance === 'MANDATORY') mandatory += 1;
    if (req.importance === 'PREFERRED') preferred += 1;
    if (req.originType === 'INFERRED') inferred += 1;

    categoryMap.set(req.category, (categoryMap.get(req.category) ?? 0) + 1);
  }

  const total = requirements.value.length;
  const mandatoryPct = total > 0 ? Math.round((mandatory / total) * 100) : 0;
  const preferredPct = total > 0 ? 100 - mandatoryPct : 0;

  const categories = Array.from(categoryMap.entries()).map(([key, count]) => ({
    key,
    label: formatCategoryLabel(key),
    count,
  }));

  return {
    all: total,
    mandatory,
    preferred,
    inferred,
    mandatoryPct,
    preferredPct,
    categories,
  };
});

// Multi-criteria requirement filter: Importance + Category + Search
const filteredRequirements = computed<StructuredRequirement[]>(() => {
  let list = requirements.value;

  if (activeFilter.value === 'MANDATORY') {
    list = list.filter((req) => req.importance === 'MANDATORY');
  } else if (activeFilter.value === 'PREFERRED') {
    list = list.filter((req) => req.importance === 'PREFERRED');
  } else if (activeFilter.value === 'INFERRED') {
    list = list.filter((req) => req.originType === 'INFERRED');
  }

  if (selectedCategory.value !== 'ALL') {
    list = list.filter((req) => req.category === selectedCategory.value);
  }

  const q = searchQuery.value.trim().toLowerCase();
  if (q) {
    list = list.filter(
      (req) =>
        req.statement.toLowerCase().includes(q) ||
        req.reqId.toLowerCase().includes(q) ||
        req.category.toLowerCase().includes(q) ||
        req.keywords.some((kw) => kw.toLowerCase().includes(q)),
    );
  }

  return list;
});

// Search filter for separated day-to-day responsibilities
const filteredResponsibilities = computed<StructuredResponsibility[]>(() => {
  const q = searchQuery.value.trim().toLowerCase();
  if (!q) return responsibilities.value;

  return responsibilities.value.filter(
    (resp) =>
      resp.statement.toLowerCase().includes(q) ||
      resp.respId.toLowerCase().includes(q) ||
      resp.keywords.some((kw) => kw.toLowerCase().includes(q)),
  );
});

const filterOptions = computed<
  Array<{ key: RequirementFilter; label: string; count: number; dotClass?: string }>
>(() => [
  { key: 'ALL', label: 'All', count: stats.value.all },
  {
    key: 'MANDATORY',
    label: 'Mandatory',
    count: stats.value.mandatory,
    dotClass: 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.75)]',
  },
  {
    key: 'PREFERRED',
    label: 'Preferred',
    count: stats.value.preferred,
    dotClass: 'bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.75)]',
  },
  {
    key: 'INFERRED',
    label: 'Inferred',
    count: stats.value.inferred,
    dotClass: 'bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.75)]',
  },
]);

const CATEGORY_LABELS: Record<string, string> = {
  ELIGIBILITY_LOCATION: 'Eligibility & Location',
  APPLICATION_PROCESS: 'Application Process',
};

function formatCategoryLabel(category: string): string {
  const custom = CATEGORY_LABELS[category];
  if (custom) return custom;
  return category
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function formatCost(costUsd: number | null): string {
  if (costUsd === null) return 'n/a';
  if (costUsd === 0) return '$0.00 (Cached)';
  return `$${costUsd.toFixed(5)}`;
}

function selectCategoryFilter(categoryKey: string) {
  selectedCategory.value = selectedCategory.value === categoryKey ? 'ALL' : categoryKey;
  if (selectedCategory.value !== 'ALL') {
    activeTab.value = 'REQUIREMENTS';
  }
}

function toggleKeywordSearch(keyword: string) {
  searchQuery.value = searchQuery.value === keyword ? '' : keyword;
}

function resetAllFilters() {
  activeFilter.value = 'ALL';
  selectedCategory.value = 'ALL';
  searchQuery.value = '';
}

function handleRulesScroll(e: Event) {
  const el = e.target as HTMLElement;
  showScrollTop.value = el.scrollTop > 220;
}

function scrollToTopRules() {
  rulesScrollContainer.value?.scrollTo({ top: 0, behavior: 'smooth' });
}

// Automatically scroll to the top of the list whenever tab or filters change
watch([activeTab, activeFilter, selectedCategory, searchQuery], () => {
  if (rulesScrollContainer.value && rulesScrollContainer.value.scrollTop > 0) {
    rulesScrollContainer.value.scrollTo({ top: 0, behavior: 'smooth' });
  }
});

async function copyItemId(itemId: string) {
  try {
    await navigator.clipboard.writeText(itemId);
    copiedItemId.value = itemId;
    setTimeout(() => {
      if (copiedItemId.value === itemId) copiedItemId.value = null;
    }, 1500);
  } catch {
    // Silent clipboard fallback
  }
}
</script>

<template>
  <UiGlassCard variant="crystal" padding="none" class="flex flex-col overflow-hidden shadow-xl">
    <!-- TOP COMMAND BAR -->
    <div class="relative shrink-0 border-b border-(--glass-border) bg-(--surface-elevated)/40 px-5 py-3.5 sm:px-6">
      <div
        class="pointer-events-none absolute -top-24 left-1/4 h-40 w-96 rounded-full bg-primary-500/12 blur-3xl"
      />

      <div class="relative flex flex-wrap items-center justify-between gap-4">
        <div class="flex items-center gap-3.5">
          <div
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-(--glass-border) bg-gradient-to-br from-primary-500/15 via-(--surface-elevated) to-(--surface-elevated)/40 text-(--ink-primary) shadow-inner"
          >
            <UIcon name="i-lucide-cpu" class="h-5.5 w-5.5 text-primary-400" />
          </div>

          <div>
            <div class="flex flex-wrap items-center gap-2">
              <h3 class="font-display text-lg font-bold tracking-tight text-(--ink-primary)">
                Structured JD Blueprint
              </h3>
              <UBadge
                :color="structured ? 'success' : 'neutral'"
                variant="subtle"
                size="sm"
                class="font-mono font-semibold tracking-wider"
              >
                <span
                  class="mr-1.5 inline-block h-1.5 w-1.5 rounded-full"
                  :class="structured ? 'bg-emerald-400 animate-pulse' : 'bg-(--ink-muted)'"
                />
                {{ structured ? `${stats.all} REQUIREMENTS` : 'UNPROCESSED' }}
              </UBadge>
              <UBadge
                v-if="structured && responsibilities.length > 0"
                color="neutral"
                variant="soft"
                size="sm"
                class="font-mono font-semibold tracking-wider"
              >
                {{ responsibilities.length }} RESPONSIBILITIES
              </UBadge>
              <UBadge
                v-if="structured && hiringStatus === 'TALENT_POOL'"
                color="warning"
                variant="subtle"
                size="sm"
                class="font-mono font-semibold tracking-wider"
              >
                TALENT POOL
              </UBadge>
            </div>

            <div class="mt-1 flex flex-wrap items-center gap-2 text-xs text-(--ink-secondary) sm:text-[13px]">
              <span class="inline-flex items-center gap-1 font-mono">
                <UIcon name="i-lucide-fingerprint" class="h-3.5 w-3.5 opacity-80" />
                {{ jd.contentHash.slice(0, 12) }}
              </span>
              <span class="opacity-40">•</span>
              <span>
                Responsibilities separated from entry gates; inferred rules capped at
                <span class="font-mono font-semibold text-sky-400">PREFERRED</span>
              </span>
            </div>
          </div>
        </div>

        <UButton
          :color="structured ? 'neutral' : 'primary'"
          :variant="structured ? 'soft' : 'solid'"
          size="md"
          :icon="structured ? 'i-lucide-refresh-cw' : 'i-lucide-sparkles'"
          :loading="structuring"
          class="shrink-0 font-medium shadow-xs"
          @click="emit('structure', Boolean(structured))"
        >
          {{ structured ? 'Re-extract Rules' : 'Extract Requirements' }}
        </UButton>
      </div>
    </div>

    <!-- EMPTY STATE -->
    <div v-if="!structured" class="p-6 sm:p-10">
      <div
        class="relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-(--glass-border) bg-(--surface-elevated)/20 px-6 py-14 text-center"
      >
        <div
          class="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-(--glass-border) bg-(--surface-elevated)/80 text-primary-400 shadow-sm"
        >
          <UIcon name="i-lucide-scan-text" class="h-7 w-7" />
        </div>
        <h4 class="text-lg font-bold text-(--ink-primary)">
          Ready to Deconstruct Job Description
        </h4>
        <p class="mt-2 max-w-lg text-sm leading-relaxed text-(--ink-secondary)">
          Separate job responsibilities (<code
            class="rounded bg-(--surface-elevated) px-1.5 py-0.5 font-mono text-xs text-(--ink-primary)"
            >RESP-01..NN</code
          >) from candidate requirements (<code
            class="rounded bg-(--surface-elevated) px-1.5 py-0.5 font-mono text-xs text-(--ink-primary)"
            >REQ-01..NN</code
          >) with hiring status detection, priority weighting, and named-entity tags.
        </p>
        <UButton
          color="primary"
          size="md"
          icon="i-lucide-sparkles"
          :loading="structuring"
          class="mt-5"
          @click="emit('structure', false)"
        >
          Run AI Structuring Now
        </UButton>
      </div>
    </div>

    <!-- MAIN BENTO WORKSPACE -->
    <div
      v-else
      class="grid grid-cols-1 divide-y divide-(--glass-border) lg:h-[760px] lg:grid-cols-12 lg:divide-x lg:divide-y-0"
    >
      <!-- LEFT RAIL: ROLE BLUEPRINT, PRIORITY BALANCE, CATEGORIES & TELEMETRY -->
      <aside
        class="custom-scrollbar space-y-5 bg-(--surface-elevated)/15 p-5 sm:p-6 lg:col-span-4 lg:h-full lg:overflow-y-auto"
      >
        <!-- 1. Role Blueprint Card -->
        <div class="space-y-2.5">
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold uppercase tracking-widest text-(--ink-secondary)">
              Role Blueprint
            </span>
            <UIcon name="i-lucide-compass" class="h-4 w-4 text-(--ink-muted)" />
          </div>

          <div
            class="rounded-xl border border-(--glass-border) bg-gradient-to-b from-(--surface-elevated)/65 to-(--surface-elevated)/30 p-4 shadow-xs"
          >
            <h4 v-if="structured.roleTitle" class="text-base font-bold leading-snug text-(--ink-primary)">
              {{ structured.roleTitle }}
            </h4>

            <div class="mt-3 flex flex-wrap gap-2">
              <UBadge
                v-if="hiringStatus === 'TALENT_POOL'"
                color="warning"
                variant="subtle"
                size="sm"
                class="font-medium"
              >
                <UIcon name="i-lucide-calendar-clock" class="mr-1 h-3.5 w-3.5" />
                Talent Pool / Pipeline
              </UBadge>
              <UBadge
                v-else-if="hiringStatus === 'ACTIVE'"
                color="success"
                variant="subtle"
                size="sm"
                class="font-medium"
              >
                <UIcon name="i-lucide-radio" class="mr-1 h-3.5 w-3.5" />
                Active Opening
              </UBadge>

              <UBadge v-if="targetTimeline" color="neutral" variant="soft" size="sm" class="font-mono">
                <UIcon name="i-lucide-calendar" class="mr-1 h-3.5 w-3.5" />
                {{ targetTimeline }}
              </UBadge>

              <UBadge v-if="region" color="neutral" variant="soft" size="sm">
                <UIcon name="i-lucide-globe" class="mr-1 h-3.5 w-3.5" />
                {{ region }}
              </UBadge>

              <UBadge v-if="structured.seniorityLevel" color="primary" variant="soft" size="sm" class="font-medium">
                <UIcon name="i-lucide-award" class="mr-1 h-3.5 w-3.5" />
                {{ structured.seniorityLevel }}
              </UBadge>
            </div>

            <div
              v-if="structured.domain"
              class="mt-3 rounded-lg border border-(--glass-border)/70 bg-(--surface-elevated)/35 px-3 py-2"
            >
              <div class="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-(--ink-muted)">
                <UIcon name="i-lucide-layers" class="h-3.5 w-3.5" />
                <span>Domain</span>
              </div>
              <p class="mt-1 text-[13px] font-medium leading-relaxed text-(--ink-primary)">
                {{ structured.domain }}
              </p>
            </div>

            <p class="mt-3 border-t border-(--glass-border)/70 pt-3 text-sm leading-relaxed text-(--ink-secondary)">
              {{ structured.summary }}
            </p>
          </div>
        </div>

        <!-- 2. Requirement Priority Balance -->
        <div class="rounded-xl border border-(--glass-border) bg-(--surface-elevated)/25 p-4 space-y-3">
          <div class="flex items-center justify-between text-xs">
            <div>
              <span class="font-bold uppercase tracking-widest text-(--ink-secondary)">
                Priority Balance
              </span>
              <span class="ml-1.5 text-[11px] text-(--ink-muted)">(Requirements)</span>
            </div>
            <span class="font-mono text-[13px] font-semibold text-(--ink-primary)">
              {{ stats.mandatoryPct }}% / {{ stats.preferredPct }}%
            </span>
          </div>

          <div class="h-2.5 w-full overflow-hidden rounded-full bg-(--surface-elevated) p-0.5 ring-1 ring-(--glass-border)">
            <div class="flex h-full w-full gap-0.5 overflow-hidden rounded-full">
              <div
                class="bg-gradient-to-r from-amber-500 to-amber-300 transition-all duration-500"
                :style="{ width: `${stats.mandatoryPct}%` }"
                :title="`Mandatory: ${stats.mandatory} (${stats.mandatoryPct}%)`"
              />
              <div
                class="bg-gradient-to-r from-sky-500 to-sky-300 transition-all duration-500"
                :style="{ width: `${stats.preferredPct}%` }"
                :title="`Preferred: ${stats.preferred} (${stats.preferredPct}%)`"
              />
            </div>
          </div>

          <div class="flex items-center justify-between text-xs text-(--ink-secondary)">
            <span class="flex items-center gap-1.5">
              <span class="h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.6)]" />
              Mandatory ({{ stats.mandatory }})
            </span>
            <span class="flex items-center gap-1.5">
              <span class="h-2 w-2 rounded-full bg-sky-400 shadow-[0_0_6px_rgba(56,189,248,0.6)]" />
              Preferred ({{ stats.preferred }})
            </span>
          </div>
        </div>

        <!-- 3. Category Breakdown Filter -->
        <div v-if="stats.categories.length > 0" class="space-y-2.5">
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold uppercase tracking-widest text-(--ink-secondary)">
              Requirement Categories
            </span>
            <button
              v-if="selectedCategory !== 'ALL'"
              type="button"
              class="text-xs font-medium text-primary-400 hover:underline"
              @click="selectedCategory = 'ALL'"
            >
              Reset
            </button>
          </div>

          <div class="flex flex-wrap gap-2">
            <button
              v-for="cat in stats.categories"
              :key="cat.key"
              type="button"
              class="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all"
              :class="
                selectedCategory === cat.key
                  ? 'border-primary-400/60 bg-primary-500/15 text-(--ink-primary) shadow-xs ring-1 ring-primary-400/20'
                  : 'border-(--glass-border) bg-(--surface-elevated)/35 text-(--ink-secondary) hover:border-(--ink-muted)/30 hover:bg-(--surface-elevated)/70'
              "
              @click="selectCategoryFilter(cat.key)"
            >
              <span>{{ cat.label }}</span>
              <span
                class="rounded px-1.5 font-mono text-[11px]"
                :class="selectedCategory === cat.key ? 'bg-primary-500/25 text-primary-300' : 'opacity-85'"
              >
                {{ cat.count }}
              </span>
            </button>
          </div>
        </div>

        <!-- 4. AI Telemetry Spec Box -->
        <div class="space-y-2.5 pt-1">
          <span class="text-xs font-bold uppercase tracking-widest text-(--ink-secondary)">
            Extraction Telemetry
          </span>

          <div class="rounded-xl border border-(--glass-border) bg-(--surface-elevated)/30 p-3.5 font-mono text-xs">
            <div class="flex items-center justify-between gap-2 border-b border-(--glass-border)/60 pb-2.5">
              <span class="shrink-0 text-(--ink-muted)">Model</span>
              <span
                class="truncate font-semibold text-(--ink-primary)"
                :title="`${jd.structuringProvider}/${jd.structuringModel}`"
              >
                {{ jd.structuringModel ?? 'n/a' }}
              </span>
            </div>

            <div class="mt-2.5 grid grid-cols-3 gap-2 text-center">
              <div class="rounded-lg border border-(--glass-border)/40 bg-(--surface-elevated)/50 p-2">
                <div class="text-[11px] uppercase text-(--ink-muted)">Tokens</div>
                <div class="mt-0.5 text-[13px] font-semibold text-(--ink-primary)">
                  {{ (jd.structuringInputTokens ?? 0) + (jd.structuringOutputTokens ?? 0) }}
                </div>
              </div>
              <div class="rounded-lg border border-(--glass-border)/40 bg-(--surface-elevated)/50 p-2">
                <div class="text-[11px] uppercase text-(--ink-muted)">Latency</div>
                <div class="mt-0.5 text-[13px] font-semibold text-(--ink-primary)">
                  {{ jd.structuringLatencyMs ?? 0 }}ms
                </div>
              </div>
              <div class="rounded-lg border border-(--glass-border)/40 bg-(--surface-elevated)/50 p-2">
                <div class="text-[11px] uppercase text-(--ink-muted)">Cost</div>
                <div class="mt-0.5 truncate text-[13px] font-semibold text-emerald-400">
                  {{ formatCost(jd.structuringCostUsd) }}
                </div>
              </div>
            </div>

            <div class="mt-2.5 flex items-center justify-between text-xs text-(--ink-secondary)">
              <span>Provider: {{ jd.structuringProvider ?? 'n/a' }}</span>
              <span>Prompt: {{ jd.structuringPromptVersion ?? 'n/a' }}</span>
            </div>
          </div>
        </div>
      </aside>

      <!-- RIGHT MAIN WORKSPACE: DUAL STREAM TABS + STICKY CONTROLS + SCROLLABLE CARDS -->
      <section class="relative flex min-h-0 flex-col lg:col-span-8 lg:h-full">
        <!-- Sticky Control Header -->
        <div
          class="z-10 shrink-0 space-y-3 border-b border-(--glass-border)/70 bg-(--surface-elevated)/30 px-5 py-4 backdrop-blur-md sm:px-6"
        >
          <!-- Primary Stream Switcher: Candidate Requirements vs Job Responsibilities -->
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div
              class="inline-flex items-center gap-1 rounded-xl border border-(--glass-border) bg-(--surface-elevated)/60 p-1"
            >
              <button
                type="button"
                class="inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-[13px] font-semibold transition-all sm:text-sm"
                :class="
                  activeTab === 'REQUIREMENTS'
                    ? 'bg-(--surface-elevated) text-(--ink-primary) shadow-xs ring-1 ring-(--glass-border)'
                    : 'text-(--ink-secondary) hover:text-(--ink-primary)'
                "
                @click="activeTab = 'REQUIREMENTS'"
              >
                <UIcon name="i-lucide-list-checks" class="h-4 w-4 text-primary-400" />
                <span>Candidate Requirements</span>
                <span
                  class="rounded px-1.5 py-0.5 font-mono text-xs"
                  :class="
                    activeTab === 'REQUIREMENTS'
                      ? 'bg-primary-500/20 text-primary-300'
                      : 'bg-(--surface-elevated)/70 text-(--ink-secondary)'
                  "
                >
                  {{ stats.all }}
                </span>
              </button>

              <button
                type="button"
                class="inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-[13px] font-semibold transition-all sm:text-sm"
                :class="
                  activeTab === 'RESPONSIBILITIES'
                    ? 'bg-(--surface-elevated) text-(--ink-primary) shadow-xs ring-1 ring-(--glass-border)'
                    : 'text-(--ink-secondary) hover:text-(--ink-primary)'
                "
                @click="activeTab = 'RESPONSIBILITIES'"
              >
                <UIcon name="i-lucide-briefcase" class="h-4 w-4 text-emerald-400" />
                <span>Job Responsibilities</span>
                <span
                  class="rounded px-1.5 py-0.5 font-mono text-xs"
                  :class="
                    activeTab === 'RESPONSIBILITIES'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-(--surface-elevated)/70 text-(--ink-secondary)'
                  "
                >
                  {{ responsibilities.length }}
                </span>
              </button>
            </div>

            <!-- Search Input (Applies to Active Tab) -->
            <div class="relative w-full sm:w-72">
              <UInput
                v-model="searchQuery"
                icon="i-lucide-search"
                size="md"
                :placeholder="
                  activeTab === 'REQUIREMENTS'
                    ? 'Search REQ, tag, criteria...'
                    : 'Search RESP, tag, duty...'
                "
                class="w-full"
                :ui="{ base: 'bg-(--surface-elevated)/50' }"
              />
              <button
                v-if="searchQuery"
                type="button"
                class="absolute top-1/2 right-2.5 -translate-y-1/2 text-(--ink-muted) hover:text-(--ink-primary)"
                @click="searchQuery = ''"
              >
                <UIcon name="i-lucide-x" class="h-4 w-4" />
              </button>
            </div>
          </div>

          <!-- Secondary Controls per Tab -->
          <div
            v-if="activeTab === 'REQUIREMENTS'"
            class="flex flex-wrap items-center justify-between gap-2.5"
          >
            <div
              class="inline-flex flex-wrap items-center gap-1 rounded-xl border border-(--glass-border) bg-(--surface-elevated)/50 p-1"
            >
              <button
                v-for="option in filterOptions"
                :key="option.key"
                type="button"
                class="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-all"
                :class="
                  activeFilter === option.key
                    ? 'bg-(--surface-elevated) text-(--ink-primary) shadow-xs ring-1 ring-(--glass-border)'
                    : 'text-(--ink-secondary) hover:text-(--ink-primary)'
                "
                @click="activeFilter = option.key"
              >
                <span v-if="option.dotClass" class="h-2 w-2 rounded-full" :class="option.dotClass" />
                <span>{{ option.label }}</span>
                <span
                  class="rounded px-1.5 py-0.5 font-mono text-[11px]"
                  :class="
                    activeFilter === option.key
                      ? 'bg-primary-500/20 text-primary-300'
                      : 'bg-(--surface-elevated)/70 text-(--ink-secondary)'
                  "
                >
                  {{ option.count }}
                </span>
              </button>
            </div>

            <div
              v-if="activeFilter !== 'ALL' || selectedCategory !== 'ALL' || searchQuery"
              class="flex items-center gap-2.5 text-xs sm:text-[13px]"
            >
              <span class="text-(--ink-secondary)">
                Showing <strong class="font-mono text-(--ink-primary)">{{ filteredRequirements.length }}</strong>/{{ stats.all }}
              </span>
              <button
                type="button"
                class="inline-flex items-center gap-1 font-medium text-primary-400 hover:underline"
                @click="resetAllFilters"
              >
                <UIcon name="i-lucide-rotate-ccw" class="h-3.5 w-3.5" />
                Clear
              </button>
            </div>
          </div>

          <div
            v-else
            class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/8 px-3.5 py-2 text-xs text-(--ink-secondary) sm:text-[13px]"
          >
            <span class="inline-flex items-center gap-2">
              <UIcon name="i-lucide-info" class="h-4 w-4 shrink-0 text-emerald-400" />
              Day-to-day role duties guide Tailored CV bullets and are excluded from mandatory entry-gate scoring.
            </span>
            <button
              v-if="searchQuery"
              type="button"
              class="inline-flex items-center gap-1 font-medium text-emerald-400 hover:underline"
              @click="searchQuery = ''"
            >
              <UIcon name="i-lucide-rotate-ccw" class="h-3.5 w-3.5" />
              Clear ({{ filteredResponsibilities.length }}/{{ responsibilities.length }})
            </button>
          </div>
        </div>

        <!-- SCROLLABLE LIST AREA -->
        <div
          ref="rulesScrollContainer"
          class="custom-scrollbar max-h-[580px] flex-1 overflow-y-auto px-5 py-4 sm:px-6 lg:max-h-none"
          @scroll="handleRulesScroll"
        >
          <!-- TAB 1: CANDIDATE REQUIREMENTS -->
          <template v-if="activeTab === 'REQUIREMENTS'">
            <div
              v-if="filteredRequirements.length === 0"
              class="flex h-full min-h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-(--glass-border) bg-(--surface-elevated)/15 px-4 py-12 text-center"
            >
              <UIcon name="i-lucide-filter-x" class="mb-2.5 h-8 w-8 text-(--ink-muted)" />
              <p class="text-base font-semibold text-(--ink-primary)">No matching requirements</p>
              <p class="mt-1 max-w-sm text-sm text-(--ink-secondary)">
                Try adjusting your keyword search or clearing active category/importance filters.
              </p>
              <UButton size="sm" color="neutral" variant="soft" class="mt-4" @click="resetAllFilters">
                Reset Filters
              </UButton>
            </div>

            <div v-else class="space-y-3.5 pb-4">
              <article
                v-for="req in filteredRequirements"
                :key="req.reqId"
                class="group relative overflow-hidden rounded-xl border border-(--glass-border) bg-gradient-to-br from-(--surface-elevated)/40 to-(--surface-elevated)/15 p-4 transition-all duration-200 hover:border-(--ink-muted)/35 hover:from-(--surface-elevated)/65 hover:to-(--surface-elevated)/30 hover:shadow-md sm:p-5"
              >
                <div
                  class="absolute inset-y-0 left-0 w-1 transition-all duration-200 group-hover:w-1.5"
                  :class="
                    req.importance === 'MANDATORY'
                      ? 'bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600'
                      : 'bg-gradient-to-b from-sky-300 via-sky-400 to-sky-600'
                  "
                />

                <div class="pl-3">
                  <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        class="inline-flex items-center gap-1.5 rounded-md border border-(--glass-border) bg-(--surface-elevated)/90 px-2.5 py-1 font-mono text-[13px] font-bold text-(--ink-primary) shadow-2xs transition-colors hover:border-primary-400/60 hover:text-primary-300"
                        :title="`Click to copy ${req.reqId}`"
                        @click="copyItemId(req.reqId)"
                      >
                        <span>{{ req.reqId }}</span>
                        <UIcon
                          :name="copiedItemId === req.reqId ? 'i-lucide-check' : 'i-lucide-copy'"
                          class="h-3.5 w-3.5 opacity-70"
                          :class="copiedItemId === req.reqId ? 'text-emerald-400 opacity-100' : ''"
                        />
                      </button>

                      <span
                        class="rounded-md border border-(--glass-border)/60 bg-(--surface-elevated)/40 px-2.5 py-1 text-xs font-medium text-(--ink-secondary)"
                      >
                        {{ formatCategoryLabel(req.category) }}
                      </span>
                    </div>

                    <div class="flex items-center gap-1.5">
                      <UBadge
                        v-if="req.originType === 'INFERRED'"
                        color="neutral"
                        variant="outline"
                        size="sm"
                        class="font-mono text-[11px]"
                      >
                        <UIcon name="i-lucide-wand-2" class="mr-1 h-3 w-3 text-violet-400" />
                        INFERRED
                      </UBadge>
                      <UBadge
                        v-else
                        color="success"
                        variant="soft"
                        size="sm"
                        class="font-mono text-[11px]"
                      >
                        EXPLICIT
                      </UBadge>

                      <UBadge
                        :color="req.importance === 'MANDATORY' ? 'warning' : 'info'"
                        variant="subtle"
                        size="sm"
                        class="font-semibold tracking-wide"
                      >
                        <UIcon
                          :name="req.importance === 'MANDATORY' ? 'i-lucide-flame' : 'i-lucide-sparkles'"
                          class="mr-1 h-3.5 w-3.5"
                        />
                        {{ req.importance }}
                      </UBadge>
                    </div>
                  </div>

                  <p class="text-[15px] font-medium leading-relaxed text-(--ink-primary)">
                    {{ req.statement }}
                  </p>

                  <div
                    v-if="req.keywords.length > 0"
                    class="mt-3.5 flex flex-wrap items-center gap-2 border-t border-(--glass-border)/40 pt-3"
                  >
                    <button
                      v-for="keyword in req.keywords"
                      :key="keyword"
                      type="button"
                      class="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-mono text-xs transition-all"
                      :class="
                        searchQuery.toLowerCase() === keyword.toLowerCase()
                          ? 'border-primary-400 bg-primary-500/20 text-primary-200 shadow-2xs'
                          : 'border-(--glass-border) bg-(--surface-elevated)/40 text-(--ink-secondary) hover:border-(--ink-muted)/40 hover:bg-(--surface-elevated)/80 hover:text-(--ink-primary)'
                      "
                      :title="`Filter by '${keyword}'`"
                      @click="toggleKeywordSearch(keyword)"
                    >
                      <span class="opacity-55">#</span>{{ keyword }}
                    </button>
                  </div>
                </div>
              </article>
            </div>
          </template>

          <!-- TAB 2: JOB RESPONSIBILITIES -->
          <template v-else>
            <div
              v-if="filteredResponsibilities.length === 0"
              class="flex h-full min-h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-(--glass-border) bg-(--surface-elevated)/15 px-4 py-12 text-center"
            >
              <UIcon name="i-lucide-briefcase" class="mb-2.5 h-8 w-8 text-(--ink-muted)" />
              <p class="text-base font-semibold text-(--ink-primary)">
                {{
                  responsibilities.length === 0
                    ? 'No separate responsibilities extracted'
                    : 'No matching responsibilities'
                }}
              </p>
              <p class="mt-1 max-w-sm text-sm text-(--ink-secondary)">
                {{
                  responsibilities.length === 0
                    ? 'Click "Re-extract Rules" above to separate job responsibilities from candidate criteria.'
                    : 'Try adjusting your keyword search.'
                }}
              </p>
              <UButton
                v-if="searchQuery"
                size="sm"
                color="neutral"
                variant="soft"
                class="mt-4"
                @click="searchQuery = ''"
              >
                Clear Search
              </UButton>
            </div>

            <div v-else class="space-y-3.5 pb-4">
              <article
                v-for="resp in filteredResponsibilities"
                :key="resp.respId"
                class="group relative overflow-hidden rounded-xl border border-(--glass-border) bg-gradient-to-br from-(--surface-elevated)/40 to-(--surface-elevated)/15 p-4 transition-all duration-200 hover:border-(--ink-muted)/35 hover:from-(--surface-elevated)/65 hover:to-(--surface-elevated)/30 hover:shadow-md sm:p-5"
              >
                <div
                  class="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-emerald-300 via-emerald-400 to-teal-600 transition-all duration-200 group-hover:w-1.5"
                />

                <div class="pl-3">
                  <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        class="inline-flex items-center gap-1.5 rounded-md border border-(--glass-border) bg-(--surface-elevated)/90 px-2.5 py-1 font-mono text-[13px] font-bold text-(--ink-primary) shadow-2xs transition-colors hover:border-emerald-400/60 hover:text-emerald-300"
                        :title="`Click to copy ${resp.respId}`"
                        @click="copyItemId(resp.respId)"
                      >
                        <span>{{ resp.respId }}</span>
                        <UIcon
                          :name="copiedItemId === resp.respId ? 'i-lucide-check' : 'i-lucide-copy'"
                          class="h-3.5 w-3.5 opacity-70"
                          :class="copiedItemId === resp.respId ? 'text-emerald-400 opacity-100' : ''"
                        />
                      </button>

                      <span
                        class="rounded-md border border-(--glass-border)/60 bg-(--surface-elevated)/40 px-2.5 py-1 text-xs font-medium text-(--ink-secondary)"
                      >
                        Role Responsibility
                      </span>
                    </div>

                    <UBadge color="success" variant="soft" size="sm" class="font-mono text-[11px]">
                      DUTY / SCOPE
                    </UBadge>
                  </div>

                  <p class="text-[15px] font-medium leading-relaxed text-(--ink-primary)">
                    {{ resp.statement }}
                  </p>

                  <div
                    v-if="resp.keywords.length > 0"
                    class="mt-3.5 flex flex-wrap items-center gap-2 border-t border-(--glass-border)/40 pt-3"
                  >
                    <button
                      v-for="keyword in resp.keywords"
                      :key="keyword"
                      type="button"
                      class="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-mono text-xs transition-all"
                      :class="
                        searchQuery.toLowerCase() === keyword.toLowerCase()
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200 shadow-2xs'
                          : 'border-(--glass-border) bg-(--surface-elevated)/40 text-(--ink-secondary) hover:border-(--ink-muted)/40 hover:bg-(--surface-elevated)/80 hover:text-(--ink-primary)'
                      "
                      :title="`Filter by '${keyword}'`"
                      @click="toggleKeywordSearch(keyword)"
                    >
                      <span class="opacity-55">#</span>{{ keyword }}
                    </button>
                  </div>
                </div>
              </article>
            </div>
          </template>
        </div>

        <!-- Subtle Bottom Fade + Floating Scroll-To-Top Button -->
        <div
          class="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-(--surface-base,rgba(15,23,42,0.5)) to-transparent"
        />

        <Transition
          enter-active-class="transition duration-200 ease-out"
          enter-from-class="translate-y-2 opacity-0"
          enter-to-class="translate-y-0 opacity-100"
          leave-active-class="transition duration-150 ease-in"
          leave-from-class="translate-y-0 opacity-100"
          leave-to-class="translate-y-2 opacity-0"
        >
          <button
            v-if="showScrollTop"
            type="button"
            title="Scroll to top"
            class="absolute right-6 bottom-4 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-(--glass-border) bg-(--surface-elevated)/90 text-(--ink-primary) shadow-lg backdrop-blur-md transition-transform hover:scale-105 hover:border-primary-400/50 hover:text-primary-400"
            @click="scrollToTopRules"
          >
            <UIcon name="i-lucide-arrow-up" class="h-4 w-4" />
          </button>
        </Transition>
      </section>
    </div>
  </UiGlassCard>
</template>

<style scoped>
.custom-scrollbar {
  scrollbar-width: thin;
  scrollbar-color: rgba(148, 163, 184, 0.25) transparent;
}

.custom-scrollbar::-webkit-scrollbar {
  width: 5px;
  height: 5px;
}

.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}

.custom-scrollbar::-webkit-scrollbar-thumb {
  background-color: rgba(148, 163, 184, 0.22);
  border-radius: 9999px;
}

.custom-scrollbar::-webkit-scrollbar-thumb:hover {
  background-color: rgba(148, 163, 184, 0.42);
}
</style>
