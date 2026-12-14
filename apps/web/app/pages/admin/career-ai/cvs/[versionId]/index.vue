<script setup lang="ts">
import {
  CvTemplateIdValues,
  type CompatibilityAnalysisDto,
  type CvContent,
  type CvTemplateId,
  type SkillDto,
  type TailoredCvDto,
  type TailoredCvSummaryDto,
} from '@tara/contracts';
import type { JdDetailResponse } from '~/composables/useCareerAi';
import { formatAnalysisCost } from '~/utils/career-ai-format';
import { cvMarkdownFileName, normalizeCvContent, validateCvContent } from '~/utils/cv-editor';
import type { ExternalAiPresetId } from '~/utils/external-ai-handoff';
import { formatDateTime } from '~/utils/format';

definePageMeta({
  layout: 'admin',
  middleware: 'auth',
});

useSeoMeta({
  title: 'CV Studio — TARA Admin',
  robots: 'noindex, nofollow',
});

const route = useRoute();
const router = useRouter();
const careerAi = useCareerAi();
const portfolio = usePortfolio();
const toast = useAppToast();
const confirm = useConfirm();

const versionId = computed(() => String(route.params.versionId));

const {
  data: bundle,
  pending,
  error: loadError,
} = await useAsyncData(
  () => `admin-career-ai-cv-${versionId.value}`,
  async () => {
    const cv = await careerAi.getCv(versionId.value);
    const [versions, portfolioSkills, jdDetail, linkedAnalysis] = await Promise.all([
      careerAi.listJdCvs(cv.jobDescriptionId).catch(() => [] as TailoredCvSummaryDto[]),
      portfolio.listAdminSkills().catch(() => [] as SkillDto[]),
      careerAi.getJdDetail(cv.jobDescriptionId).catch(() => null as JdDetailResponse | null),
      cv.compatibilityAnalysisId
        ? careerAi.getAnalysis(cv.compatibilityAnalysisId).catch(() => null as CompatibilityAnalysisDto | null)
        : Promise.resolve(null as CompatibilityAnalysisDto | null),
    ]);
    const analysis =
      linkedAnalysis ??
      (jdDetail?.latestAnalysis?.id
        ? await careerAi.getAnalysis(jdDetail.latestAnalysis.id).catch(() => null as CompatibilityAnalysisDto | null)
        : null);
    return { cv, versions, portfolioSkills, jdDetail, analysis };
  },
);

const TEMPLATE_LABELS: Record<CvTemplateId, string> = {
  'classic-ats': 'Classic ATS',
  'modern-clean': 'Modern Clean',
};
const templateItems = CvTemplateIdValues.map((value) => ({ label: TEMPLATE_LABELS[value], value }));

interface EditorState {
  title: string;
  templateId: CvTemplateId;
  content: CvContent;
}

const saved = ref<TailoredCvDto | null>(null);
const editor = ref<EditorState | null>(null);
const saving = ref(false);
const deleting = ref(false);
const exporting = ref(false);
const copyModalOpen = ref(false);
const yamlImportModalOpen = ref(false);
const externalAiPreset = ref<ExternalAiPresetId>('cv-rewrite');

function toEditorState(cv: TailoredCvDto): EditorState {
  return {
    title: cv.title,
    templateId: cv.templateId,
    content: structuredClone(toRaw(cv.contentJson)),
  };
}

function syncFromBundle() {
  const cv = bundle.value?.cv;
  if (!cv) return;
  saved.value = cv;
  editor.value = toEditorState(cv);
}

watch(bundle, syncFromBundle, { immediate: true });

const previewContent = computed(() =>
  editor.value ? normalizeCvContent(editor.value.content) : null,
);

const tailoringMeta = computed(() => saved.value?.contentJson.tailoringMeta ?? null);

const jdKeywords = computed(() => {
  const structured = bundle.value?.jdDetail?.jd.structuredRequirementsJson;
  if (!structured) return [] as string[];
  const seen = new Set<string>();
  const keywords: string[] = [];
  for (const req of structured.requirements) {
    if (req.category === 'APPLICATION_PROCESS' || req.category === 'JOB_OVERVIEW') continue;
    for (const raw of req.keywords) {
      const cleaned = raw.trim();
      if (!cleaned) continue;
      const lower = cleaned.toLowerCase();
      if (seen.has(lower)) continue;
      seen.add(lower);
      keywords.push(cleaned);
    }
  }
  return keywords;
});

const liveCvSearchText = computed(() => {
  const c = previewContent.value;
  if (!c) return '';
  return [
    c.header.headline,
    c.summary,
    ...c.skills.flatMap((g) => g.items.map((i) => i.name)),
    ...c.experiences.filter((e) => e.included).flatMap((e) => [e.role, e.company, ...e.tailoredBullets]),
    ...c.projects.filter((p) => p.included).flatMap((p) => [p.title, ...p.techStack, ...p.tailoredBullets]),
    ...c.education.filter((e) => e.included).flatMap((e) => [e.degree, e.fieldOfStudy ?? '', ...e.highlights]),
    ...c.certifications.filter((cert) => cert.included).map((cert) => cert.name),
    ...c.languages.map((l) => `${l.name} ${l.level ?? ''}`),
  ]
    .join(' ')
    .toLowerCase();
});

const keywordCoverage = computed(() => {
  const haystack = liveCvSearchText.value;
  const matched: string[] = [];
  const missing: string[] = [];
  for (const kw of jdKeywords.value) {
    if (haystack.includes(kw.toLowerCase())) {
      matched.push(kw);
    } else {
      missing.push(kw);
    }
  }
  return { matched, missing };
});

const showInsightsCard = computed(() => {
  const meta = tailoringMeta.value;
  return Boolean(
    (meta && (meta.warnings.length > 0 || meta.strategyNotes.length > 0)) ||
      jdKeywords.value.length > 0,
  );
});

function serializeState(state: { title: string; templateId: string; content: CvContent }) {
  return JSON.stringify([state.title.trim(), state.templateId, normalizeCvContent(state.content)]);
}

const isDirty = computed(() => {
  if (!editor.value || !saved.value) return false;
  return (
    serializeState(editor.value) !==
    serializeState({
      title: saved.value.title,
      templateId: saved.value.templateId,
      content: saved.value.contentJson,
    })
  );
});

const versionItems = computed(() =>
  (bundle.value?.versions ?? []).map((version) => ({
    label: `v${version.versionNumber} · ${version.title}`,
    value: version.id,
  })),
);

async function save(options?: { silent?: boolean }): Promise<boolean> {
  if (!editor.value || !saved.value || saving.value) return false;
  if (!isDirty.value) return true;

  const title = editor.value.title.trim();
  if (!title) {
    toast.error('CV title cannot be empty');
    return false;
  }
  const content = normalizeCvContent(editor.value.content);
  const issue = validateCvContent(content);
  if (issue) {
    toast.error(`Fix before saving — ${issue}`);
    return false;
  }

  saving.value = true;
  try {
    const updated = await careerAi.updateCv(saved.value.id, {
      title,
      templateId: editor.value.templateId,
      contentJson: content,
    });
    saved.value = updated;
    editor.value = toEditorState(updated);
    if (bundle.value) {
      bundle.value.versions = bundle.value.versions.map((version) =>
        version.id === updated.id ? { ...version, title: updated.title, templateId: updated.templateId } : version,
      );
    }
    if (!options?.silent) toast.success('CV version saved');
    return true;
  } catch (err) {
    toast.fromError(err, 'Failed to save CV version');
    return false;
  } finally {
    saving.value = false;
  }
}

async function discardChanges() {
  if (!saved.value || !isDirty.value) return;
  const confirmed = await confirm.open({
    eyebrow: 'CV Studio',
    title: 'Discard unsaved changes?',
    description: 'Your edits since the last save will be lost.',
    tone: 'danger',
    confirmLabel: 'Discard',
  });
  if (confirmed) editor.value = toEditorState(saved.value);
}

async function handleDelete() {
  if (!saved.value || deleting.value) return;
  const target = saved.value;
  const confirmed = await confirm.open({
    eyebrow: 'CV Studio',
    title: `Delete v${target.versionNumber}?`,
    description: 'This permanently deletes this tailored CV version.',
    tone: 'danger',
    confirmLabel: 'Delete CV',
  });
  if (!confirmed) return;

  deleting.value = true;
  try {
    await careerAi.deleteCv(target.id);
    // Clear dirty state before navigating away so route guards do not double-prompt.
    editor.value = toEditorState(target);
    toast.success(`Deleted CV v${target.versionNumber}`);
    const nextVersion = (bundle.value?.versions ?? []).find((v) => v.id !== target.id);
    await router.push(
      nextVersion
        ? `/admin/career-ai/cvs/${nextVersion.id}`
        : `/admin/career-ai/jds/${target.jobDescriptionId}`,
    );
  } catch (err) {
    toast.fromError(err, 'Failed to delete CV version');
  } finally {
    deleting.value = false;
  }
}

async function fetchMarkdown(): Promise<string | null> {
  if (!saved.value) return null;
  if (!(await save({ silent: true }))) return null;
  const result = await careerAi.recordCvExport(saved.value.id, 'MARKDOWN');
  saved.value = { ...saved.value, lastExportedAt: result.lastExportedAt };
  return result.markdown ?? null;
}

async function copyMarkdown() {
  if (exporting.value) return;
  exporting.value = true;
  try {
    const markdown = await fetchMarkdown();
    if (markdown === null) return;
    await navigator.clipboard.writeText(markdown);
    toast.success('Markdown copied to clipboard');
  } catch (err) {
    toast.fromError(err, 'Failed to copy Markdown');
  } finally {
    exporting.value = false;
  }
}

async function downloadMarkdown() {
  if (exporting.value || !saved.value) return;
  exporting.value = true;
  try {
    const markdown = await fetchMarkdown();
    if (markdown === null) return;
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = cvMarkdownFileName(
      saved.value.contentJson.header.fullName,
      saved.value.versionNumber,
    );
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success('Markdown downloaded');
  } catch (err) {
    toast.fromError(err, 'Failed to download Markdown');
  } finally {
    exporting.value = false;
  }
}

async function openPrintView() {
  if (!saved.value) return;
  // Open synchronously to avoid popup blockers, then navigate once saved.
  const printWindow = window.open('about:blank', '_blank');
  const ok = await save({ silent: true });
  const url = `/admin/career-ai/cvs/${saved.value.id}/print?autoprint=1`;
  if (!ok) {
    printWindow?.close();
    return;
  }
  if (printWindow) {
    printWindow.location.href = url;
  } else {
    await router.push(url);
  }
}

async function switchVersion(targetId: string | undefined) {
  if (!targetId || targetId === versionId.value) return;
  await router.push(`/admin/career-ai/cvs/${targetId}`);
}

async function confirmLeaveIfDirty(): Promise<boolean> {
  if (!isDirty.value) return true;
  return confirm.open({
    eyebrow: 'CV Studio',
    title: 'Leave with unsaved changes?',
    description: 'Your edits to this CV version have not been saved.',
    tone: 'danger',
    confirmLabel: 'Leave without saving',
  });
}

onBeforeRouteLeave(confirmLeaveIfDirty);
// Switching versions re-uses this page with new params, which only triggers the update guard.
onBeforeRouteUpdate(confirmLeaveIfDirty);

function handleBeforeUnload(event: BeforeUnloadEvent) {
  if (isDirty.value) {
    event.preventDefault();
  }
}

onMounted(() => window.addEventListener('beforeunload', handleBeforeUnload));
onBeforeUnmount(() => window.removeEventListener('beforeunload', handleBeforeUnload));

function openExternalAiModal(preset: ExternalAiPresetId = 'cv-rewrite') {
  externalAiPreset.value = preset;
  copyModalOpen.value = true;
}

function handleApplyYaml(nextContent: CvContent) {
  if (!editor.value) return;
  editor.value.content = nextContent;
  toast.success(
    'YAML patch applied to CV editor',
    'Review the live preview and click Save to persist.',
  );
}
</script>

<template>
  <div class="space-y-5">
    <AdminPageHeader
      title="CV"
      title-accent="Studio"
      description="Edit the tailored CV version, preview both ATS templates live, then print to PDF or export Markdown. Your base portfolio is never modified."
      action-label="Back to Job Description"
      action-icon="i-lucide-arrow-left"
      :action-to="saved ? `/admin/career-ai/jds/${saved.jobDescriptionId}` : '/admin/career-ai'"
    />

    <UiLoading v-if="pending && !saved" variant="section" label="Loading CV version..." />

    <UAlert
      v-else-if="loadError || !saved || !editor || !previewContent"
      color="error"
      variant="subtle"
      title="CV Version Not Found"
      description="This CV version may have been deleted or belongs to another account."
      icon="i-lucide-alert-triangle"
    />

    <template v-else>
      <!-- Toolbar -->
      <UiGlassCard variant="crystal" padding="sm">
        <div class="flex flex-wrap items-end gap-3">
          <UFormField label="Version" class="min-w-56 flex-1">
            <USelect
              :model-value="saved.id"
              :items="versionItems"
              class="w-full"
              @update:model-value="switchVersion"
            />
          </UFormField>
          <UFormField label="Title" class="min-w-56 flex-1">
            <UInput v-model="editor.title" class="w-full" :maxlength="200" />
          </UFormField>
          <UFormField label="Template" class="min-w-44">
            <USelect v-model="editor.templateId" :items="templateItems" class="w-full" />
          </UFormField>

          <div class="flex flex-wrap items-center gap-2">
            <UButton
              color="error"
              variant="ghost"
              size="sm"
              icon="i-lucide-trash-2"
              :loading="deleting"
              :disabled="saving || exporting"
              @click="handleDelete"
            >
              Delete
            </UButton>
            <UButton
              v-if="isDirty"
              color="neutral"
              variant="ghost"
              icon="i-lucide-undo-2"
              :disabled="saving"
              @click="discardChanges"
            >
              Discard
            </UButton>
            <UButton
              color="primary"
              icon="i-lucide-save"
              :loading="saving"
              :disabled="!isDirty"
              @click="save()"
            >
              {{ isDirty ? 'Save' : 'Saved' }}
            </UButton>
          </div>
        </div>

        <div class="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-(--glass-border) pt-3">
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-(--ink-muted)">
            <span>v{{ saved.versionNumber }}</span>
            <span>·</span>
            <span>{{ saved.provider ?? 'manual' }} / {{ saved.model ?? '—' }}</span>
            <span>·</span>
            <span>Prompt {{ saved.promptVersion ?? '—' }}</span>
            <template v-if="saved.inputTokens !== null && saved.outputTokens !== null">
              <span>·</span>
              <span>{{ saved.inputTokens.toLocaleString() }} in / {{ saved.outputTokens.toLocaleString() }} out</span>
            </template>
            <span>·</span>
            <span>{{ formatAnalysisCost(saved.estimatedCostUsd) }}</span>
            <span>·</span>
            <span>Created {{ formatDateTime(saved.createdAt) }}</span>
            <template v-if="saved.lastExportedAt">
              <span>·</span>
              <span>Exported {{ formatDateTime(saved.lastExportedAt) }}</span>
            </template>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <UButton
              color="neutral"
              variant="outline"
              size="sm"
              icon="i-lucide-braces"
              :disabled="saving || exporting"
              @click="yamlImportModalOpen = true"
            >
              Paste YAML
            </UButton>
            <UButton
              color="neutral"
              variant="soft"
              size="sm"
              icon="i-lucide-bot"
              :disabled="saving || exporting"
              @click="openExternalAiModal('cv-rewrite')"
            >
              Copy for AI
            </UButton>
            <UButton
              color="neutral"
              variant="outline"
              size="sm"
              icon="i-lucide-copy"
              :loading="exporting"
              @click="copyMarkdown"
            >
              Copy Markdown
            </UButton>
            <UButton
              color="neutral"
              variant="outline"
              size="sm"
              icon="i-lucide-download"
              :loading="exporting"
              @click="downloadMarkdown"
            >
              Download .md
            </UButton>
            <UButton
              color="primary"
              variant="soft"
              size="sm"
              icon="i-lucide-printer"
              @click="openPrintView"
            >
              Print / PDF
            </UButton>
          </div>
        </div>
      </UiGlassCard>

      <!-- Tailoring Insights & Live ATS Keyword Coverage -->
      <UiGlassCard v-if="showInsightsCard" variant="crystal" padding="sm">
        <details class="group">
          <summary class="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wider text-(--ink-secondary)">
            <span class="flex items-center gap-2">
              <UIcon name="i-lucide-sparkles" class="size-4 text-(--accent-primary)" />
              Tailoring Insights &amp; ATS Keyword Coverage
            </span>
            <span class="flex items-center gap-2 font-mono font-normal normal-case text-(--ink-muted)">
              <UBadge v-if="tailoringMeta?.warnings.length" color="warning" variant="subtle" size="xs">
                {{ tailoringMeta.warnings.length }} warning(s)
              </UBadge>
              <span v-if="jdKeywords.length > 0">
                {{ keywordCoverage.matched.length }} / {{ jdKeywords.length }} JD keywords covered
              </span>
            </span>
          </summary>

          <div class="mt-3 space-y-3 border-t border-(--glass-border) pt-3">
            <UAlert
              v-if="tailoringMeta?.warnings.length"
              color="warning"
              variant="subtle"
              icon="i-lucide-alert-circle"
              title="Grounding &amp; Portfolio Notices"
            >
              <template #description>
                <ul class="mt-1 list-disc space-y-1 pl-4 text-xs">
                  <li v-for="warning in tailoringMeta.warnings" :key="warning">{{ warning }}</li>
                </ul>
              </template>
            </UAlert>

            <div v-if="tailoringMeta?.strategyNotes.length" class="space-y-1">
              <p class="text-xs font-medium text-(--ink-secondary)">AI Tailoring Notes</p>
              <ul class="list-disc space-y-1 pl-4 text-xs text-(--ink-muted)">
                <li v-for="note in tailoringMeta.strategyNotes" :key="note">{{ note }}</li>
              </ul>
            </div>

            <div v-if="jdKeywords.length > 0" class="space-y-1.5">
              <p class="text-xs font-medium text-(--ink-secondary)">
                Live JD Keyword Coverage (updates as you edit)
              </p>
              <div class="flex flex-wrap gap-1.5">
                <UBadge
                  v-for="kw in keywordCoverage.matched"
                  :key="`m-${kw}`"
                  color="success"
                  variant="subtle"
                  size="xs"
                >
                  {{ kw }}
                </UBadge>
                <UBadge
                  v-for="kw in keywordCoverage.missing"
                  :key="`x-${kw}`"
                  color="neutral"
                  variant="outline"
                  size="xs"
                >
                  {{ kw }}
                </UBadge>
              </div>
            </div>
          </div>
        </details>
      </UiGlassCard>

      <!-- Editor + Live Preview -->
      <div class="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div class="min-w-0">
          <AdminCareerAiCvContentEditor
            v-model="editor.content"
            :portfolio-skills="bundle?.portfolioSkills ?? []"
          />
        </div>

        <div class="min-w-0 xl:sticky xl:top-4 xl:self-start">
          <div class="mb-2 flex items-center justify-between text-xs text-(--ink-muted)">
            <span class="font-medium uppercase tracking-wider">Live Preview · {{ TEMPLATE_LABELS[editor.templateId] }}</span>
            <UBadge v-if="isDirty" color="warning" variant="subtle" size="sm">Unsaved</UBadge>
          </div>
          <div
            class="max-h-[calc(100vh-7rem)] overflow-y-auto overflow-x-hidden rounded-xl bg-white p-6 shadow-sm ring-1 ring-neutral-200 sm:p-8"
          >
            <CvDocument :content="previewContent" :template="editor.templateId" />
          </div>
        </div>
      </div>

      <AdminCareerAiExternalAiCopyModal
        v-model:open="copyModalOpen"
        :default-preset="externalAiPreset"
        :jd="bundle?.jdDetail?.jd ?? null"
        :analysis="bundle?.analysis ?? null"
        :cv="previewContent"
        :file-prefix="saved.title || `cv-v${saved.versionNumber}`"
      />

      <AdminCareerAiCvYamlImportModal
        v-model:open="yamlImportModalOpen"
        :current-content="previewContent"
        :portfolio-skills="bundle?.portfolioSkills ?? []"
        @apply="handleApplyYaml"
        @open-copy-prompt="openExternalAiModal('cv-yaml-roundtrip')"
      />
    </template>
  </div>
</template>
