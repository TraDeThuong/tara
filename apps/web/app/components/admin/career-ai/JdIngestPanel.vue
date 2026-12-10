<script setup lang="ts">
import {
  EmploymentTypeValues,
  JD_MAX_CHARS,
  type EmploymentType,
  type JobDescriptionDto,
} from '@tara/contracts';
import { ApiClientError } from '~/types/api';

type IngestMode = 'PASTE' | 'PDF' | 'URL';

const emit = defineEmits<{
  created: [jd: JobDescriptionDto];
}>();

const careerAi = useCareerAi();
const toast = useAppToast();

const activeMode = ref<IngestMode>('PASTE');
const submitting = ref(false);
const isDraggingPdf = ref(false);
const showMetadata = ref(true);
const extractionError = ref<{ code: string; message: string } | null>(null);

const title = ref('');
const company = ref('');
const location = ref('');
const employmentType = ref<EmploymentType | undefined>(undefined);
const rawText = ref('');
const sourceUrl = ref('');
const selectedPdfFile = ref<File | null>(null);
const pdfInputRef = ref<HTMLInputElement | null>(null);

const employmentItems = [
  { label: 'Auto / Unspecified', value: undefined },
  ...EmploymentTypeValues.map((value) => ({
    label: value.replace(/_/g, ' '),
    value,
  })),
];

const modeTabs: Array<{ id: IngestMode; label: string; badge: string; icon: string }> = [
  { id: 'PASTE', label: 'Paste Text', badge: 'RAW', icon: 'i-lucide-clipboard-paste' },
  { id: 'PDF', label: 'Upload PDF', badge: 'OCR-FREE', icon: 'i-lucide-file-up' },
  { id: 'URL', label: 'Fetch URL', badge: 'SCRAPE', icon: 'i-lucide-globe' },
];

const charProgress = computed(() =>
  Math.min(100, Math.round((rawText.value.length / JD_MAX_CHARS) * 100)),
);

const filledMetadataCount = computed(() => {
  let count = 0;
  if (title.value.trim()) count++;
  if (company.value.trim()) count++;
  if (location.value.trim()) count++;
  if (employmentType.value) count++;
  return count;
});

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function resetForm() {
  title.value = '';
  company.value = '';
  location.value = '';
  employmentType.value = undefined;
  rawText.value = '';
  sourceUrl.value = '';
  selectedPdfFile.value = null;
  extractionError.value = null;
  if (pdfInputRef.value) {
    pdfInputRef.value.value = '';
  }
}

function handlePdfChange(event: Event) {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0] ?? null;
  selectedPdfFile.value = file;
  extractionError.value = null;
}

function handlePdfDrop(event: DragEvent) {
  isDraggingPdf.value = false;
  const file = event.dataTransfer?.files?.[0] ?? null;
  if (!file) return;
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    extractionError.value = {
      code: 'INVALID_FILE_TYPE',
      message: 'Only .pdf documents are supported for binary extraction.',
    };
    return;
  }
  selectedPdfFile.value = file;
  extractionError.value = null;
}

function clearPdfFile() {
  selectedPdfFile.value = null;
  if (pdfInputRef.value) {
    pdfInputRef.value.value = '';
  }
}

function switchToPasteFallback() {
  activeMode.value = 'PASTE';
  extractionError.value = null;
}

function buildOptionalMetadata() {
  return {
    ...(title.value.trim() ? { title: title.value.trim() } : {}),
    ...(company.value.trim() ? { company: company.value.trim() } : {}),
    ...(location.value.trim() ? { location: location.value.trim() } : {}),
    ...(employmentType.value ? { employmentType: employmentType.value } : {}),
  };
}

async function handleSubmit() {
  if (submitting.value) return;
  extractionError.value = null;

  const metadata = buildOptionalMetadata();

  if (activeMode.value === 'PASTE') {
    if (!rawText.value.trim()) {
      extractionError.value = {
        code: 'VALIDATION_ERROR',
        message: 'Please paste the job description text.',
      };
      return;
    }
    submitting.value = true;
    try {
      const created = await careerAi.createPasteJd({
        sourceType: 'PASTE',
        rawText: rawText.value,
        ...metadata,
        ...(sourceUrl.value.trim() ? { sourceUrl: sourceUrl.value.trim() } : {}),
      });
      toast.success('Job description saved');
      resetForm();
      emit('created', created);
    } catch (err) {
      if (err instanceof ApiClientError) {
        extractionError.value = { code: err.code, message: err.message };
      }
      toast.fromError(err, 'Failed to save job description');
    } finally {
      submitting.value = false;
    }
    return;
  }

  if (activeMode.value === 'PDF') {
    if (!selectedPdfFile.value) {
      extractionError.value = {
        code: 'VALIDATION_ERROR',
        message: 'Please select a PDF file (up to 5MB).',
      };
      return;
    }
    submitting.value = true;
    try {
      const created = await careerAi.uploadPdfJd(selectedPdfFile.value, metadata);
      toast.success('PDF extracted — review text before analysis');
      resetForm();
      emit('created', created);
    } catch (err) {
      if (err instanceof ApiClientError) {
        extractionError.value = { code: err.code, message: err.message };
      } else {
        toast.fromError(err, 'Failed to extract PDF');
      }
    } finally {
      submitting.value = false;
    }
    return;
  }

  if (!sourceUrl.value.trim()) {
    extractionError.value = {
      code: 'VALIDATION_ERROR',
      message: 'Please enter a valid http:// or https:// job URL.',
    };
    return;
  }
  submitting.value = true;
  try {
    const created = await careerAi.fetchUrlJd({
      url: sourceUrl.value.trim(),
      ...metadata,
    });
    toast.success('Job URL fetched — review extracted text');
    resetForm();
    emit('created', created);
  } catch (err) {
    if (err instanceof ApiClientError) {
      extractionError.value = { code: err.code, message: err.message };
    } else {
      toast.fromError(err, 'Failed to fetch job URL');
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <UiGlassCard variant="crystal" padding="md" class="relative overflow-hidden">
    <!-- Ambient Tech Glow & Top Scanner Line -->
    <div
      class="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-(--accent-primary)/70 to-transparent"
    />
    <div
      class="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-(--accent-primary)/[0.07] blur-3xl"
    />

    <div class="relative space-y-5">
      <!-- Header & Segmented Pipeline Mode Switcher -->
      <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div class="flex items-start gap-3.5">
          <div
            class="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-(--glass-border-accent) bg-(--accent-primary)/12 text-(--accent-primary) shadow-[0_0_20px_-4px_var(--accent-primary)]"
          >
            <UIcon name="i-lucide-sparkles" class="h-5 w-5" />
            <span
              class="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5"
            >
              <span
                class="absolute inline-flex h-full w-full animate-ping rounded-full bg-(--accent-primary) opacity-60"
              />
              <span
                class="relative inline-flex h-2.5 w-2.5 rounded-full bg-(--accent-primary)"
              />
            </span>
          </div>

          <div class="space-y-0.5">
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="font-display text-sm font-bold tracking-wider text-(--ink-primary) uppercase">
                Ingest Job Description
              </h2>
              <span
                class="rounded-md border border-(--glass-border) bg-(--surface-subtle)/80 px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-wider text-(--accent-primary)"
              >
                AI PIPELINE
              </span>
            </div>
            <p class="text-xs text-(--ink-muted)">
              Feed raw text, binary PDF, or live posting URL into the Career AI normalizer.
            </p>
          </div>
        </div>

        <!-- Mode Switcher Dock -->
        <div
          class="grid grid-cols-3 gap-1 rounded-xl border border-(--glass-border) bg-(--surface-subtle)/80 p-1 backdrop-blur-md sm:inline-flex"
        >
          <button
            v-for="tab in modeTabs"
            :key="tab.id"
            type="button"
            class="group/tab relative inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-200"
            :class="
              activeMode === tab.id
                ? 'bg-(--accent-primary) text-white shadow-[0_4px_14px_-2px_var(--accent-primary)]'
                : 'text-(--ink-secondary) hover:bg-(--surface-subtle) hover:text-(--ink-primary)'
            "
            @click="
              activeMode = tab.id;
              extractionError = null;
            "
          >
            <UIcon
              :name="tab.icon"
              class="h-3.5 w-3.5 transition-transform duration-200 group-hover/tab:scale-110"
            />
            <span>{{ tab.label }}</span>
            <span
              class="hidden rounded px-1 py-0.2 font-mono text-[9px] tracking-wider xl:inline-block"
              :class="
                activeMode === tab.id
                  ? 'bg-white/20 text-white'
                  : 'bg-(--surface-subtle) text-(--ink-muted)'
              "
            >
              {{ tab.badge }}
            </span>
          </button>
        </div>
      </div>

      <!-- Error Diagnostic Banner -->
      <UAlert
        v-if="extractionError"
        color="error"
        variant="subtle"
        :title="extractionError.code"
        :description="extractionError.message"
        icon="i-lucide-alert-triangle"
        class="rounded-xl border border-rose-500/25"
      >
        <template v-if="activeMode !== 'PASTE'" #actions>
          <UButton
            size="xs"
            color="neutral"
            variant="soft"
            icon="i-lucide-clipboard-paste"
            @click="switchToPasteFallback"
          >
            Switch to Paste
          </UButton>
        </template>
      </UAlert>

      <form class="space-y-4" @submit.prevent="handleSubmit">
        <!-- Collapsible Metadata Override Matrix -->
        <div
          class="rounded-xl border border-(--glass-border) bg-(--surface-subtle)/35 p-3.5 transition-colors"
        >
          <button
            type="button"
            class="flex w-full cursor-pointer items-center justify-between text-left"
            @click="showMetadata = !showMetadata"
          >
            <div class="flex items-center gap-2">
              <UIcon name="i-lucide-sliders-horizontal" class="h-3.5 w-3.5 text-(--accent-primary)" />
              <span class="font-mono text-[11px] font-semibold tracking-wider text-(--ink-secondary) uppercase">
                Metadata Overrides
              </span>
              <span
                class="rounded-full border border-(--glass-border) bg-(--surface-subtle) px-2 py-0.5 font-mono text-[10px] text-(--ink-muted)"
              >
                {{ filledMetadataCount > 0 ? `${filledMetadataCount} set` : 'Auto-detect' }}
              </span>
            </div>

            <UIcon
              name="i-lucide-chevron-down"
              class="h-4 w-4 text-(--ink-muted) transition-transform duration-200"
              :class="{ 'rotate-180': showMetadata }"
            />
          </button>

          <div v-show="showMetadata" class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <UFormField label="Role Title">
              <UInput
                v-model="title"
                icon="i-lucide-briefcase"
                placeholder="e.g. Backend Engineer"
                class="w-full"
              />
            </UFormField>
            <UFormField label="Company">
              <UInput
                v-model="company"
                icon="i-lucide-building-2"
                placeholder="e.g. Acme Tech"
                class="w-full"
              />
            </UFormField>
            <UFormField label="Location">
              <UInput
                v-model="location"
                icon="i-lucide-map-pin"
                placeholder="e.g. Remote / HCMC"
                class="w-full"
              />
            </UFormField>
            <UFormField label="Employment Type">
              <USelect
                v-model="employmentType"
                :items="employmentItems"
                placeholder="Auto / Unspecified"
                class="w-full"
              />
            </UFormField>
          </div>
        </div>

        <!-- MODE 1: PASTE TEXT -->
        <div v-if="activeMode === 'PASTE'" class="space-y-3.5">
          <UFormField label="Reference Source URL (optional)">
            <UInput
              v-model="sourceUrl"
              type="url"
              icon="i-lucide-link"
              placeholder="https://company.com/careers/role"
              class="w-full"
            />
          </UFormField>

          <div class="space-y-1.5">
            <div class="flex items-center justify-between text-xs">
              <label class="font-medium text-(--ink-primary)">
                Job Description Payload
              </label>
              <div class="flex items-center gap-2 font-mono text-[11px]">
                <span class="text-(--ink-muted)">
                  {{ rawText.length.toLocaleString() }} / {{ JD_MAX_CHARS.toLocaleString() }}
                </span>
                <span
                  class="rounded px-1.5 py-0.5 text-[10px]"
                  :class="
                    charProgress > 90
                      ? 'bg-amber-500/15 text-amber-500'
                      : 'bg-(--surface-subtle) text-(--ink-muted)'
                  "
                >
                  {{ charProgress }}%
                </span>
              </div>
            </div>

            <div class="relative overflow-hidden rounded-xl border border-(--glass-border) bg-(--surface-subtle)/40">
              <UTextarea
                v-model="rawText"
                :rows="7"
                :maxlength="JD_MAX_CHARS"
                placeholder="> Paste full job requirements, responsibilities, and qualifications here..."
                variant="none"
                class="w-full font-mono text-xs leading-relaxed"
              />
              <!-- Bottom Telemetry Progress Line -->
              <div class="h-[2px] w-full bg-(--surface-subtle)">
                <div
                  class="h-full bg-(--accent-primary) transition-all duration-300"
                  :style="{ width: `${charProgress}%` }"
                />
              </div>
            </div>
          </div>
        </div>

        <!-- MODE 2: PDF DROPZONE -->
        <div v-else-if="activeMode === 'PDF'">
          <div
            class="group/drop relative flex cursor-pointer flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl border border-dashed px-6 py-8 text-center transition-all duration-300"
            :class="
              isDraggingPdf
                ? 'scale-[1.01] border-(--accent-primary) bg-(--accent-primary)/10 shadow-[0_0_30px_-8px_var(--accent-primary)]'
                : selectedPdfFile
                  ? 'border-(--accent-primary)/60 bg-(--surface-subtle)/60'
                  : 'border-(--glass-border-accent) bg-(--surface-subtle)/35 hover:border-(--accent-primary)/60 hover:bg-(--surface-subtle)/60'
            "
            @dragover.prevent="isDraggingPdf = true"
            @dragleave.prevent="isDraggingPdf = false"
            @drop.prevent="handlePdfDrop"
            @click="pdfInputRef?.click()"
          >
            <input
              ref="pdfInputRef"
              type="file"
              accept="application/pdf,.pdf"
              class="hidden"
              @change="handlePdfChange"
            />

            <template v-if="!selectedPdfFile">
              <div
                class="flex h-12 w-12 items-center justify-center rounded-2xl border border-(--glass-border-accent) bg-(--accent-primary)/12 text-(--accent-primary) transition-transform duration-300 group-hover/drop:-translate-y-1 group-hover/drop:scale-105"
              >
                <UIcon name="i-lucide-file-up" class="h-6 w-6" />
              </div>

              <div class="space-y-1">
                <p class="text-sm font-semibold text-(--ink-primary)">
                  Drop your PDF document here, or
                  <span class="text-(--accent-primary) underline underline-offset-4">browse files</span>
                </p>
                <p class="mx-auto max-w-md text-xs text-(--ink-muted)">
                  Supports text-based <span class="font-mono text-(--ink-secondary)">.pdf</span> up to 5MB. Scanned image PDFs without embedded text require Paste fallback.
                </p>
              </div>
            </template>

            <template v-else>
              <div
                class="flex w-full max-w-md items-center justify-between gap-3 rounded-xl border border-(--glass-border-accent) bg-(--surface-subtle)/90 p-3 text-left shadow-sm"
                @click.stop
              >
                <div class="flex min-w-0 items-center gap-3">
                  <div
                    class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-(--accent-primary)/15 text-(--accent-primary)"
                  >
                    <UIcon name="i-lucide-file-check-2" class="h-5 w-5" />
                  </div>
                  <div class="min-w-0">
                    <p class="truncate text-xs font-semibold text-(--ink-primary)">
                      {{ selectedPdfFile.name }}
                    </p>
                    <p class="font-mono text-[11px] text-(--ink-muted)">
                      {{ formatBytes(selectedPdfFile.size) }} • Ready for extraction
                    </p>
                  </div>
                </div>

                <UButton
                  type="button"
                  size="xs"
                  variant="ghost"
                  color="error"
                  icon="i-lucide-x"
                  aria-label="Remove selected PDF"
                  @click="clearPdfFile"
                />
              </div>
            </template>
          </div>
        </div>

        <!-- MODE 3: URL SCRAPER -->
        <div
          v-else
          class="space-y-3 rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/35 p-4"
        >
          <UFormField label="Public Job Posting Endpoint">
            <UInput
              v-model="sourceUrl"
              type="url"
              size="md"
              icon="i-lucide-globe"
              placeholder="https://careers.example.com/jobs/senior-engineer"
              class="w-full font-mono text-xs"
            />
          </UFormField>

          <div class="flex flex-wrap items-center gap-2 pt-0.5 font-mono text-[10px] text-(--ink-muted)">
            <span class="inline-flex items-center gap-1 rounded-md border border-(--glass-border) bg-(--surface-subtle)/80 px-2 py-1">
              <UIcon name="i-lucide-shield-check" class="h-3 w-3 text-(--accent-primary)" />
              SSRF GUARDED
            </span>
            <span class="inline-flex items-center gap-1 rounded-md border border-(--glass-border) bg-(--surface-subtle)/80 px-2 py-1">
              <UIcon name="i-lucide-timer" class="h-3 w-3 text-(--accent-primary)" />
              8S TIMEOUT
            </span>
            <span class="inline-flex items-center gap-1 rounded-md border border-(--glass-border) bg-(--surface-subtle)/80 px-2 py-1">
              <UIcon name="i-lucide-hard-drive" class="h-3 w-3 text-(--accent-primary)" />
              MAX 2MB HTML
            </span>
            <span class="text-[11px] font-sans text-(--ink-muted)">
              JS-heavy SPAs will trigger Paste fallback.
            </span>
          </div>
        </div>

        <!-- Bottom Action Bar -->
        <div
          class="flex flex-col-reverse items-stretch justify-between gap-3 border-t border-(--glass-border) pt-3.5 sm:flex-row sm:items-center"
        >
          <div class="flex items-center gap-2 font-mono text-[11px] text-(--ink-muted)">
            <span
              class="h-1.5 w-1.5 rounded-full"
              :class="submitting ? 'animate-ping bg-(--accent-primary)' : 'bg-(--accent-primary)/70'"
            />
            <span>
              {{
                submitting
                  ? 'Executing AI extraction & normalization...'
                  : `Target pipeline: ${activeMode}`
              }}
            </span>
          </div>

          <div class="flex items-center justify-end gap-2">
            <UButton
              type="button"
              variant="ghost"
              color="neutral"
              size="sm"
              icon="i-lucide-rotate-ccw"
              :disabled="submitting"
              @click="resetForm"
            >
              Reset
            </UButton>
            <UButton
              type="submit"
              color="primary"
              variant="solid"
              size="md"
              :loading="submitting"
              :icon="
                activeMode === 'PASTE'
                  ? 'i-lucide-sparkles'
                  : activeMode === 'PDF'
                    ? 'i-lucide-file-scan'
                    : 'i-lucide-radar'
              "
              class="shadow-[0_4px_20px_-4px_var(--accent-primary)] transition-transform duration-200 hover:scale-[1.02]"
            >
              {{
                activeMode === 'PASTE'
                  ? 'Ingest & Normalize'
                  : activeMode === 'PDF'
                    ? 'Extract PDF Payload'
                    : 'Fetch & Parse URL'
              }}
            </UButton>
          </div>
        </div>
      </form>
    </div>
  </UiGlassCard>
</template>