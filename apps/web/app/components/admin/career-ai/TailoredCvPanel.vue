<script setup lang="ts">
import {
  CvTemplateIdValues,
  type CompatibilityAnalysisDto,
  type CvTemplateId,
  type TailoredCvSummaryDto,
} from '@tara/contracts';
import { formatDateTime } from '~/utils/format';

/**
 * Tailored CV versions for one JD (Step 4.4): lists versions and generates a new
 * grounded version from the currently selected compatibility analysis.
 */
const props = defineProps<{
  jdId: string;
  jdReady: boolean;
  selectedAnalysis: CompatibilityAnalysisDto | null;
  busy?: boolean;
}>();

const emit = defineEmits<{
  generated: [];
}>();

const careerAi = useCareerAi();
const toast = useAppToast();
const confirm = useConfirm();
const router = useRouter();

const TEMPLATE_LABELS: Record<CvTemplateId, string> = {
  'classic-ats': 'Classic ATS',
  'modern-clean': 'Modern Clean',
};
const templateItems = CvTemplateIdValues.map((value) => ({ label: TEMPLATE_LABELS[value], value }));
const templateId = ref<CvTemplateId>('classic-ats');

const versions = ref<TailoredCvSummaryDto[]>([]);
const loading = ref(false);
const generating = ref(false);
const deletingId = ref<string | null>(null);

async function loadVersions() {
  loading.value = true;
  try {
    versions.value = await careerAi.listJdCvs(props.jdId);
  } catch (err) {
    toast.fromError(err, 'Failed to load CV versions');
  } finally {
    loading.value = false;
  }
}

onMounted(loadVersions);
watch(() => props.jdId, loadVersions);

async function handleGenerate() {
  if (generating.value || props.busy || !props.jdReady) return;
  generating.value = true;
  try {
    const idempotencyKey =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : undefined;
    const cv = await careerAi.generateCv(props.jdId, {
      compatibilityAnalysisId: props.selectedAnalysis?.id,
      templateId: templateId.value,
      idempotencyKey,
    });
    toast.success(`Tailored CV v${cv.versionNumber} generated`);
    emit('generated');
    await router.push(`/admin/career-ai/cvs/${cv.id}`);
  } catch (err) {
    toast.fromError(err, 'Tailored CV generation failed');
  } finally {
    generating.value = false;
  }
}

async function handleDelete(version: TailoredCvSummaryDto) {
  if (deletingId.value || generating.value || props.busy) return;
  const confirmed = await confirm.open({
    eyebrow: 'Tailored CV',
    title: `Delete v${version.versionNumber}?`,
    description: `This permanently deletes "${version.title}".`,
    tone: 'danger',
    confirmLabel: 'Delete CV',
  });
  if (!confirmed) return;

  deletingId.value = version.id;
  try {
    await careerAi.deleteCv(version.id);
    versions.value = versions.value.filter((v) => v.id !== version.id);
    emit('generated');
    toast.success(`Deleted CV v${version.versionNumber}`);
  } catch (err) {
    toast.fromError(err, 'Failed to delete CV version');
  } finally {
    deletingId.value = null;
  }
}
</script>

<template>
  <UiGlassCard variant="crystal" padding="md">
    <div class="space-y-4">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 class="text-base font-semibold text-(--ink-primary)">Tailored CV Versions</h2>
          <p class="mt-0.5 max-w-2xl text-xs text-(--ink-muted)">
            Facts (employers, dates, degrees, skills, proficiency) are copied from your portfolio; AI only selects what is relevant and rewrites summary &amp; bullets from your own entries.
            <template v-if="selectedAnalysis">
              Tailoring uses the selected analysis ({{ selectedAnalysis.overallScore }}/100).
            </template>
            <template v-else>Run a compatibility analysis first for sharper tailoring.</template>
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <USelect v-model="templateId" :items="templateItems" size="sm" class="w-40" />
          <UButton
            color="primary"
            icon="i-lucide-file-text"
            :loading="generating"
            :disabled="!jdReady || busy"
            @click="handleGenerate"
          >
            Generate Tailored CV
          </UButton>
        </div>
      </div>

      <UAlert
        v-if="!jdReady"
        color="warning"
        variant="subtle"
        icon="i-lucide-info"
        title="Confirm the job description as READY to generate a tailored CV."
      />

      <UiLoading v-if="loading && versions.length === 0" variant="section" label="Loading CV versions..." />

      <p v-else-if="versions.length === 0" class="text-sm text-(--ink-muted)">
        No CV versions yet.
      </p>

      <ul v-else class="divide-y divide-(--glass-border) rounded-lg border border-(--glass-border)">
        <li
          v-for="version in versions"
          :key="version.id"
          class="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5"
        >
          <div class="min-w-0">
            <NuxtLink
              :to="`/admin/career-ai/cvs/${version.id}`"
              class="block truncate text-sm font-medium text-(--ink-primary) hover:text-(--accent-primary)"
            >
              <span class="font-mono text-xs text-(--ink-muted)">v{{ version.versionNumber }}</span>
              {{ version.title }}
            </NuxtLink>
            <p class="font-mono text-xs text-(--ink-muted)">
              {{ TEMPLATE_LABELS[version.templateId] }} · {{ formatDateTime(version.createdAt) }}
              <template v-if="version.lastExportedAt"> · exported {{ formatDateTime(version.lastExportedAt) }}</template>
            </p>
          </div>
          <div class="flex items-center gap-1.5">
            <UButton
              size="xs"
              variant="ghost"
              icon="i-lucide-printer"
              :to="`/admin/career-ai/cvs/${version.id}/print`"
              target="_blank"
              aria-label="Open print view"
            />
            <UButton size="xs" variant="soft" icon="i-lucide-pencil" :to="`/admin/career-ai/cvs/${version.id}`">
              Open Studio
            </UButton>
            <UButton
              size="xs"
              color="error"
              variant="ghost"
              icon="i-lucide-trash-2"
              aria-label="Delete CV version"
              :loading="deletingId === version.id"
              :disabled="Boolean(deletingId) || generating || busy"
              @click="handleDelete(version)"
            />
          </div>
        </li>
      </ul>
    </div>
  </UiGlassCard>
</template>
