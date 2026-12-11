<script setup lang="ts">
import {
  CvTemplateIdValues,
  type CvContent,
  type CvTemplateId,
  type TailoredCvDto,
  type TailoredCvSummaryDto,
} from '@tara/contracts';
import { formatAnalysisCost } from '~/utils/career-ai-format';
import { cvMarkdownFileName, normalizeCvContent, validateCvContent } from '~/utils/cv-editor';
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
    const versions = await careerAi
      .listJdCvs(cv.jobDescriptionId)
      .catch(() => [] as TailoredCvSummaryDto[]);
    return { cv, versions };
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
const exporting = ref(false);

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

      <!-- Editor + Live Preview -->
      <div class="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div class="min-w-0">
          <AdminCareerAiCvContentEditor v-model="editor.content" />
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
    </template>
  </div>
</template>
