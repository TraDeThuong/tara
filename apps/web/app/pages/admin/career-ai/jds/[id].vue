<script setup lang="ts">
import {
  EmploymentTypeValues,
  JD_MAX_CHARS,
  type AnalyzeProgressEvent,
  type CompatibilityAnalysisDto,
  type CompatibilityAnalysisSummaryDto,
  type EmploymentType,
} from '@tara/contracts';
import { formatJdForExternalAi } from '~/utils/external-ai-handoff';
import { formatDateTime } from '~/utils/format';

definePageMeta({
  layout: 'admin',
  middleware: 'auth',
});

useSeoMeta({
  title: 'Review Job Description — TARA Admin',
  robots: 'noindex, nofollow',
});

const route = useRoute();
const router = useRouter();
const careerAi = useCareerAi();
const toast = useAppToast();
const confirm = useConfirm();

const jdId = computed(() => String(route.params.id));

const {
  data: detailBundle,
  pending,
  error: loadError,
  refresh,
} = await useAsyncData(
  () => `admin-career-ai-jd-${jdId.value}`,
  async () => {
    const [detail, analyses] = await Promise.all([
      careerAi.getJdDetail(jdId.value),
      careerAi.listJdAnalyses(jdId.value).catch(() => [] as CompatibilityAnalysisSummaryDto[]),
    ]);
    const latestId = analyses[0]?.id ?? detail.latestAnalysis?.id;
    const latestReport = latestId
      ? await careerAi.getAnalysis(latestId).catch(() => null)
      : null;

    return { detail, analyses, latestReport };
  },
);

const detail = computed(() => detailBundle.value?.detail ?? null);

const title = ref('');
const company = ref('');
const location = ref('');
const employmentType = ref<EmploymentType | undefined>(undefined);
const normalizedText = ref('');
const saving = ref(false);
const structuring = ref(false);
const deleting = ref(false);
const copyModalOpen = ref(false);

const analysesList = ref<CompatibilityAnalysisSummaryDto[]>([]);
const selectedAnalysis = ref<CompatibilityAnalysisDto | null>(null);
const analyzing = ref(false);
const loadingAnalysis = ref(false);
const analyzeProgress = ref<AnalyzeProgressEvent | null>(null);

function syncFromBundle() {
  const bundle = detailBundle.value;
  if (!bundle) return;
  const jd = bundle.detail.jd;
  title.value = jd.title ?? '';
  company.value = jd.company ?? '';
  location.value = jd.location ?? '';
  employmentType.value = jd.employmentType ?? undefined;
  normalizedText.value = jd.normalizedText;
  analysesList.value = bundle.analyses;
  if (!selectedAnalysis.value || !bundle.analyses.some((a) => a.id === selectedAnalysis.value?.id)) {
    selectedAnalysis.value = bundle.latestReport;
  }
}

watch(detailBundle, syncFromBundle, { immediate: true });

const warnings = computed<string[]>(() => {
  const raw = detail.value?.jd.extractionMetaJson?.warnings;
  return Array.isArray(raw) ? raw.filter((item): item is string => typeof item === 'string') : [];
});

const employmentItems = [
  { label: 'Unspecified', value: undefined },
  ...EmploymentTypeValues.map((value) => ({
    label: value.replace(/_/g, ' '),
    value,
  })),
];

async function saveJd(confirmReady: boolean) {
  if (saving.value || structuring.value || !detail.value) return;
  if (!normalizedText.value.trim()) {
    toast.error('Normalized JD text cannot be empty');
    return;
  }

  saving.value = true;
  try {
    const updated = await careerAi.updateJd(jdId.value, {
      title: title.value.trim() || null,
      company: company.value.trim() || null,
      location: location.value.trim() || null,
      employmentType: employmentType.value ?? null,
      normalizedText: normalizedText.value,
      ...(confirmReady ? { confirmReady: true } : {}),
    });
    await refresh();
    toast.success(
      confirmReady
        ? updated.structuredRequirementsJson
          ? 'Job description confirmed READY and requirements structured'
          : 'Job description confirmed READY for analysis'
        : 'Job description saved',
    );
  } catch (err) {
    if (confirmReady) {
      await refresh().catch(() => {});
    }
    toast.fromError(err, 'Failed to save job description');
  } finally {
    saving.value = false;
  }
}

async function handleStructure(forceRestructure: boolean) {
  if (structuring.value || saving.value || !detail.value) return;
  structuring.value = true;
  try {
    await careerAi.structureJd(jdId.value, { forceRestructure });
    await refresh();
    toast.success(
      forceRestructure
        ? 'Structured requirements refreshed'
        : 'Structured requirements extracted',
    );
  } catch (err) {
    toast.fromError(err, 'Failed to extract structured requirements');
  } finally {
    structuring.value = false;
  }
}

async function handleDelete() {
  if (!detail.value || deleting.value) return;
  const confirmed = await confirm.open({
    eyebrow: 'Career AI',
    title: 'Delete job description?',
    description: 'This permanently deletes the JD and any linked analyses or CV versions.',
    tone: 'danger',
    confirmLabel: 'Delete JD',
  });
  if (!confirmed) return;

  deleting.value = true;
  try {
    await careerAi.deleteJd(jdId.value);
    toast.success('Job description deleted');
    await router.push('/admin/career-ai');
  } catch (err) {
    toast.fromError(err, 'Failed to delete job description');
    deleting.value = false;
  }
}

async function handleSelectAnalysis(analysisId: string) {
  if (loadingAnalysis.value || analyzing.value) return;
  loadingAnalysis.value = true;
  try {
    selectedAnalysis.value = await careerAi.getAnalysis(analysisId);
  } catch (err) {
    toast.fromError(err, 'Failed to load compatibility report');
  } finally {
    loadingAnalysis.value = false;
  }
}

async function handleAnalyze(forceReanalyze: boolean) {
  if (analyzing.value || saving.value || structuring.value || !detail.value) return;
  analyzing.value = true;
  analyzeProgress.value = {
    stage: 'structuring',
    message: 'Starting compatibility analysis...',
  };

  try {
    const idempotencyKey =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : undefined;

    const result = await careerAi.analyzeJd(jdId.value, {
      forceReanalyze,
      idempotencyKey,
      onProgress: (event) => {
        analyzeProgress.value = event;
      },
    });

    selectedAnalysis.value = result.analysis;
    await refresh();
    toast.success(
      result.reused
        ? 'Loaded matching compatibility analysis'
        : `Compatibility analysis complete (${result.analysis.overallScore}/100)`,
    );
  } catch (err) {
    toast.fromError(err, 'Compatibility analysis failed');
  } finally {
    analyzing.value = false;
    analyzeProgress.value = null;
  }
}

async function handleCopyJd() {
  if (!detail.value) return;
  const mode = detail.value.jd.structuredRequirementsJson ? 'structured' : 'normalized';
  const text = formatJdForExternalAi(detail.value.jd, mode);
  try {
    await navigator.clipboard.writeText(text);
    toast.success(
      mode === 'structured' ? 'Structured JD copied' : 'JD text copied',
      'Clean Markdown ready for an external AI.',
    );
  } catch {
    toast.error('Clipboard unavailable');
  }
}
</script>

<template>
  <div class="space-y-5">
    <AdminPageHeader
      title="Review"
      title-accent="Job Description"
      description="Inspect and clean extracted text before running AI structuring and compatibility analysis."
      action-label="Back to Career AI"
      action-icon="i-lucide-arrow-left"
      action-to="/admin/career-ai"
    >
      <UButton
        v-if="detail"
        color="neutral"
        variant="outline"
        icon="i-lucide-bot"
        class="rounded-xl! border-(--glass-border) bg-(--glass-bg)/65 px-4! py-2! text-sm backdrop-blur-md"
        @click="copyModalOpen = true"
      >
        Copy for External AI
      </UButton>
    </AdminPageHeader>

    <UiLoading v-if="pending && !detail" variant="section" label="Loading job description..." />

    <UAlert
      v-else-if="loadError || !detail"
      color="error"
      variant="subtle"
      title="Job Description Not Found"
      description="This job description may have been deleted or belongs to another account."
      icon="i-lucide-alert-triangle"
    />

    <template v-else>
      <UAlert
        v-if="warnings.length > 0"
        color="warning"
        variant="subtle"
        title="Extraction Quality Warnings"
        icon="i-lucide-alert-circle"
      >
        <template #description>
          <ul class="mt-1 list-disc space-y-1 pl-4 text-xs">
            <li v-for="warning in warnings" :key="warning">{{ warning }}</li>
          </ul>
        </template>
      </UAlert>

      <UiGlassCard variant="crystal" padding="md">
        <div class="space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-(--glass-border) pb-3">
            <div class="flex flex-wrap items-center gap-2">
              <UBadge
                :color="detail.jd.processingStatus === 'READY' ? 'success' : 'warning'"
                variant="subtle"
              >
                {{ detail.jd.processingStatus }}
              </UBadge>
              <UBadge color="neutral" variant="soft" class="font-mono text-xs">
                {{ detail.jd.sourceType }}
              </UBadge>
              <span class="font-mono text-xs text-(--ink-muted)">
                Hash: {{ detail.jd.contentHash.slice(0, 12) }}
              </span>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <span class="font-mono text-xs text-(--ink-muted)">
                Updated {{ formatDateTime(detail.jd.updatedAt) }}
              </span>
              <UButton
                color="neutral"
                variant="outline"
                size="xs"
                icon="i-lucide-copy"
                @click="handleCopyJd"
              >
                Copy JD
              </UButton>
            </div>
          </div>

          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <UFormField label="Role Title">
              <UInput v-model="title" placeholder="Role title" />
            </UFormField>
            <UFormField label="Company">
              <UInput v-model="company" placeholder="Company name" />
            </UFormField>
            <UFormField label="Location">
              <UInput v-model="location" placeholder="Location" />
            </UFormField>
            <UFormField label="Employment Type">
              <USelect
                v-model="employmentType"
                :items="employmentItems"
                placeholder="Unspecified"
              />
            </UFormField>
          </div>

          <div v-if="detail.jd.sourceUrl" class="text-xs text-(--ink-muted)">
            Source URL:
            <a
              :href="detail.jd.sourceUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="text-(--accent-primary) underline"
            >
              {{ detail.jd.sourceUrl }}
            </a>
          </div>

          <UFormField
            label="Normalized Job Description Text (Editable)"
            :hint="`${normalizedText.length.toLocaleString()} / ${JD_MAX_CHARS.toLocaleString()} chars`"
          >
            <UTextarea
              v-model="normalizedText"
              :rows="14"
              :maxlength="JD_MAX_CHARS"
              class="w-full font-mono text-xs"
            />
          </UFormField>

          <div class="flex flex-wrap items-center justify-between gap-3 pt-2">
            <UButton
              color="error"
              variant="ghost"
              size="sm"
              icon="i-lucide-trash-2"
              :loading="deleting"
              @click="handleDelete"
            >
              Delete JD
            </UButton>

            <div class="flex flex-wrap items-center gap-2">
              <UButton
                color="neutral"
                variant="outline"
                size="md"
                :loading="saving"
                @click="saveJd(false)"
              >
                Save Changes
              </UButton>
              <UButton
                color="primary"
                variant="solid"
                size="md"
                icon="i-lucide-check-circle"
                :loading="saving"
                @click="saveJd(true)"
              >
                {{ detail.jd.processingStatus === 'READY' ? 'Save & Keep Ready' : 'Confirm Ready' }}
              </UButton>
            </div>
          </div>
        </div>
      </UiGlassCard>

      <AdminCareerAiStructuredJdPanel
        :jd="detail.jd"
        :structuring="structuring || saving"
        @structure="handleStructure"
      />

      <AdminCareerAiCompatibilityWorkspace
        :jd="detail.jd"
        :analyses="analysesList"
        :selected-analysis="selectedAnalysis"
        :analyzing="analyzing"
        :loading-analysis="loadingAnalysis"
        :progress-event="analyzeProgress"
        :cv-versions-count="detail.cvVersionsCount"
        @analyze="handleAnalyze"
        @select-analysis="handleSelectAnalysis"
      />

      <AdminCareerAiTailoredCvPanel
        :jd-id="detail.jd.id"
        :jd-ready="detail.jd.processingStatus === 'READY'"
        :selected-analysis="selectedAnalysis"
        :busy="analyzing || saving || structuring"
        @generated="refresh"
      />

      <AdminCareerAiExternalAiCopyModal
        v-model:open="copyModalOpen"
        :jd="detail.jd"
        :analysis="selectedAnalysis"
        :default-preset="selectedAnalysis ? 'second-opinion' : 'context-only'"
        :file-prefix="detail.jd.title || 'jd-handoff'"
      />
    </template>
  </div>
</template>
