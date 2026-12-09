<script setup lang="ts">
import {
  ContentStatusValues,
  CreateProjectBodySchema,
  ProjectContextValues,
  type CreateProjectBody,
  type ProjectDto,
  type ProjectImportItem,
} from '@tara/contracts';
import gsap from 'gsap';
import {
  parseLineList,
  slugify,
  toDateInputValue,
  toIsoDateOrNull,
} from '~/utils/format';
import { projectImportConfig } from '~/utils/portfolio-import';
import {
  PROJECT_CONTEXT_ICONS,
  PROJECT_CONTEXT_LABELS,
  isTeamProject,
  projectPeriodLabel,
  projectTeamLabel,
} from '~/utils/project-meta';

const props = withDefaults(
  defineProps<{
    initialProject?: ProjectDto | null;
    saving?: boolean;
    submitError?: string | null;
    submitLabel?: string;
    /** Structured-import values applied on top of the create-mode defaults. */
    draft?: Partial<ProjectImportItem> | null;
  }>(),
  {
    initialProject: null,
    saving: false,
    submitError: null,
    submitLabel: 'Save Project',
    draft: null,
  },
);

const emit = defineEmits<{
  submit: [payload: CreateProjectBody];
  cancel: [];
}>();

// GSAP element refs
const rootRef = ref<HTMLElement | null>(null);
const previewCardRef = ref<HTMLElement | null>(null);
const spotlightRef = ref<HTMLElement | null>(null);
const slugIconRef = ref<HTMLElement | null>(null);
const submitBtnRef = ref<HTMLElement | null>(null);

const techDraft = ref('');
const slugTouched = ref(false);
/** Contributions are edited as one bullet per line. */
const contributionsInput = ref('');

const formState = reactive<CreateProjectBody>({
  title: '',
  slug: '',
  summary: '',
  description: '',
  role: null,
  context: 'PERSONAL',
  organization: null,
  teamSize: null,
  contributions: [],
  startDate: '',
  endDate: null,
  isCurrent: false,
  techStack: [],
  repoUrl: null,
  liveUrl: null,
  demoAccessNote: null,
  videoUrl: null,
  thumbnailId: null,
  videoThumbnailId: null,
  featured: false,
  status: 'DRAFT',
  sortOrder: 0,
});

const thumbnailFieldRef = ref<{
  commitUpload: () => Promise<string | null>;
  resetPending: () => void;
} | null>(null);
const videoThumbnailFieldRef = ref<{
  commitUpload: () => Promise<string | null>;
  resetPending: () => void;
} | null>(null);
const galleryManagerRef = ref<{
  commitUploads: () => Promise<import('@tara/contracts').ProjectGalleryInputItem[]>;
  resetFromGallery: (gallery?: import('@tara/contracts').ProjectMediaItemDto[]) => void;
} | null>(null);
const thumbnailPreviewUrl = ref<string | null>(null);
const uploadingMedia = ref(false);
const mediaUploadError = ref<string | null>(null);

const statusItems = ContentStatusValues.map((value) => ({
  label: value,
  value,
}));

const contextItems = ProjectContextValues.map((value) => ({
  label: PROJECT_CONTEXT_LABELS[value],
  value,
  icon: PROJECT_CONTEXT_ICONS[value],
}));

// Compute project profile readiness score (Completion Meter)
const completionScore = computed(() => {
  let score = 0;
  if (formState.title.trim()) score += 15;
  if (formState.slug.trim()) score += 10;
  if (formState.summary.trim()) score += 15;
  if (formState.description.trim()) score += 15;
  if (formState.startDate) score += 10;
  if (formState.role?.trim()) score += 5;
  if (formState.contributions.length > 0) score += 10;
  if (formState.techStack.length > 0) score += 10;
  if (formState.repoUrl || formState.liveUrl || formState.videoUrl) score += 10;
  return score;
});

function hydrate(project: ProjectDto | null | undefined) {
  if (!project) {
    formState.title = '';
    formState.slug = '';
    formState.summary = '';
    formState.description = '';
    formState.role = null;
    formState.context = 'PERSONAL';
    formState.organization = null;
    formState.teamSize = null;
    formState.contributions = [];
    formState.startDate = '';
    formState.endDate = null;
    formState.isCurrent = false;
    formState.techStack = [];
    formState.repoUrl = null;
    formState.liveUrl = null;
    formState.demoAccessNote = null;
    formState.videoUrl = null;
    contributionsInput.value = '';
    formState.thumbnailId = null;
    formState.videoThumbnailId = null;
    formState.featured = false;
    formState.status = 'DRAFT';
    formState.sortOrder = 0;
    techDraft.value = '';
    slugTouched.value = false;
    thumbnailPreviewUrl.value = null;
    mediaUploadError.value = null;
    thumbnailFieldRef.value?.resetPending();
    videoThumbnailFieldRef.value?.resetPending();
    galleryManagerRef.value?.resetFromGallery([]);
    return;
  }

  formState.title = project.title;
  formState.slug = project.slug;
  formState.summary = project.summary;
  formState.description = project.description;
  formState.role = project.role;
  formState.context = project.context;
  formState.organization = project.organization;
  formState.teamSize = project.teamSize;
  formState.contributions = [...project.contributions];
  formState.startDate = project.startDate ?? '';
  formState.endDate = project.isCurrent ? null : project.endDate;
  formState.isCurrent = project.isCurrent;
  formState.techStack = [...project.techStack];
  formState.repoUrl = project.repoUrl;
  formState.liveUrl = project.liveUrl;
  formState.demoAccessNote = project.demoAccessNote;
  formState.videoUrl = project.videoUrl;
  contributionsInput.value = project.contributions.join('\n');
  formState.thumbnailId = project.thumbnailId;
  formState.videoThumbnailId = project.videoThumbnailId;
  formState.featured = project.featured;
  formState.status = project.status;
  formState.sortOrder = project.sortOrder;
  techDraft.value = '';
  slugTouched.value = true;
  thumbnailPreviewUrl.value = project.thumbnail?.publicUrl ?? null;
  mediaUploadError.value = null;
  thumbnailFieldRef.value?.resetPending();
  videoThumbnailFieldRef.value?.resetPending();
  galleryManagerRef.value?.resetFromGallery(project.gallery);
}

// Structured import (DEC-049): paste YAML/JSON to replace the matching fields.
const importOpen = ref(false);
const importCurrent = computed(() =>
  props.initialProject ? projectImportConfig.fromSource(formState) : null,
);

function applyImport(imported: Partial<ProjectImportItem>) {
  const { startDate, endDate, contributions, ...rest } = imported;
  Object.assign(formState, rest);
  if (startDate !== undefined) formState.startDate = toIsoDateOrNull(startDate) ?? '';
  if (endDate !== undefined) formState.endDate = toIsoDateOrNull(endDate);
  if (contributions !== undefined) {
    formState.contributions = [...contributions];
    contributionsInput.value = contributions.join('\n');
  }
  if (formState.isCurrent) formState.endDate = null;
  // Keep an imported slug instead of re-deriving it from the imported title.
  if (imported.slug !== undefined) slugTouched.value = true;
  techDraft.value = '';
  importOpen.value = false;
}

watch(
  () => props.initialProject,
  (project) => {
    hydrate(project);
    importOpen.value = false;
    if (!project && props.draft) applyImport(props.draft);
  },
  { immediate: true },
);

watch(
  () => formState.title,
  (title) => {
    if (!slugTouched.value && !props.initialProject) {
      formState.slug = slugify(title);
    }
  },
);

// Spin icon when regenerating slug
function regenerateSlug() {
  formState.slug = slugify(formState.title);
  slugTouched.value = true;
  if (slugIconRef.value) {
    gsap.fromTo(
      slugIconRef.value,
      { rotation: 0 },
      { rotation: 360, duration: 0.55, ease: 'back.out(1.7)' },
    );
  }
}

// Manage Tech Stack as interactive tags
function addTechTag(raw?: string) {
  const source = raw ?? techDraft.value;
  const items = source
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (!items.length) return;

  for (const item of items) {
    if (!formState.techStack.includes(item)) {
      formState.techStack.push(item);
    }
  }
  techDraft.value = '';

  nextTick(() => {
    const badges = rootRef.value?.querySelectorAll('.tech-pill-item');
    const last = badges?.[badges.length - 1];
    if (last) {
      gsap.fromTo(
        last,
        { scale: 0.4, opacity: 0, y: 8 },
        { scale: 1, opacity: 1, y: 0, duration: 0.4, ease: 'back.out(2)' },
      );
    }
  });
}

function handleTechKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' || e.key === ',') {
    e.preventDefault();
    addTechTag();
  } else if (e.key === 'Backspace' && !techDraft.value && formState.techStack.length) {
    removeTechTag(formState.techStack.length - 1);
  }
}

function removeTechTag(index: number) {
  formState.techStack.splice(index, 1);
}

// Subtle shake on submit error
watch(
  () => props.submitError,
  (err) => {
    if (err && rootRef.value) {
      gsap.fromTo(
        '.error-banner-anim',
        { x: -10, opacity: 0 },
        { x: 0, opacity: 1, duration: 0.45, ease: 'elastic.out(1, 0.4)' },
      );
    }
  },
);

// Subtle bounce when toggling Featured
watch(
  () => formState.featured,
  (val) => {
    if (val && previewCardRef.value) {
      gsap.fromTo(
        previewCardRef.value,
        { scale: 0.98 },
        { scale: 1, duration: 0.5, ease: 'elastic.out(1, 0.5)' },
      );
    }
  },
);

watch(
  () => formState.isCurrent,
  (isCurrent) => {
    if (isCurrent) formState.endDate = null;
  },
);

const startDateInput = computed({
  get: () => toDateInputValue(formState.startDate),
  set: (val: string) => {
    formState.startDate = toIsoDateOrNull(val) ?? '';
  },
});

const endDateInput = computed({
  get: () => toDateInputValue(formState.endDate),
  set: (val: string) => {
    formState.endDate = formState.isCurrent ? null : toIsoDateOrNull(val);
  },
});

const organizationInput = computed({
  get: () => formState.organization ?? '',
  set: (val: string) => {
    formState.organization = val.trim() ? val : null;
  },
});

/** Empty input or 1 stores `null`/1 — both mean a solo project. */
const teamSizeInput = computed({
  get: () => formState.teamSize ?? undefined,
  set: (val: number | string | undefined | null) => {
    const n = typeof val === 'number' ? val : Number.parseInt(String(val ?? ''), 10);
    formState.teamSize = Number.isFinite(n) && n >= 1 ? n : null;
  },
});

const demoAccessNoteInput = computed({
  get: () => formState.demoAccessNote ?? '',
  set: (val: string) => {
    formState.demoAccessNote = val.trim() ? val : null;
  },
});

function syncContributions() {
  formState.contributions = parseLineList(contributionsInput.value);
}

const previewPeriod = computed(() =>
  projectPeriodLabel({
    startDate: formState.startDate || null,
    endDate: formState.endDate ?? null,
    isCurrent: formState.isCurrent,
  }),
);

const roleInput = computed({
  get: () => formState.role ?? '',
  set: (val: string) => {
    formState.role = val.trim() ? val : null;
  },
});

const repoUrlInput = computed({
  get: () => formState.repoUrl ?? '',
  set: (val: string) => {
    formState.repoUrl = val.trim() ? val.trim() : null;
  },
});

const liveUrlInput = computed({
  get: () => formState.liveUrl ?? '',
  set: (val: string) => {
    formState.liveUrl = val.trim() ? val.trim() : null;
  },
});

const videoUrlInput = computed({
  get: () => formState.videoUrl ?? '',
  set: (val: string) => {
    formState.videoUrl = val.trim() ? val.trim() : null;
  },
});

async function handleSubmit() {
  if (uploadingMedia.value || props.saving) {
    return;
  }
  if (techDraft.value.trim()) {
    addTechTag();
  }
  syncContributions();

  mediaUploadError.value = null;
  uploadingMedia.value = true;
  try {
    const [thumbnailId, videoThumbnailId, gallery] = await Promise.all([
      thumbnailFieldRef.value
        ? thumbnailFieldRef.value.commitUpload()
        : Promise.resolve(formState.thumbnailId ?? null),
      videoThumbnailFieldRef.value
        ? videoThumbnailFieldRef.value.commitUpload()
        : Promise.resolve(formState.videoThumbnailId ?? null),
      galleryManagerRef.value
        ? galleryManagerRef.value.commitUploads()
        : Promise.resolve(undefined),
    ]);

    formState.thumbnailId = thumbnailId;
    formState.videoThumbnailId = videoThumbnailId;

    emit('submit', {
      title: formState.title.trim(),
      slug: formState.slug.trim(),
      summary: formState.summary.trim(),
      description: formState.description.trim(),
      role: formState.role?.trim() || null,
      context: formState.context,
      organization: formState.organization?.trim() || null,
      teamSize: formState.teamSize ?? null,
      contributions: formState.contributions,
      startDate: formState.startDate,
      endDate: formState.isCurrent ? null : (formState.endDate ?? null),
      isCurrent: formState.isCurrent,
      techStack: formState.techStack,
      repoUrl: formState.repoUrl?.trim() || null,
      liveUrl: formState.liveUrl?.trim() || null,
      demoAccessNote: formState.demoAccessNote?.trim() || null,
      videoUrl: formState.videoUrl?.trim() || null,
      thumbnailId,
      videoThumbnailId,
      gallery,
      featured: formState.featured,
      status: formState.status,
      sortOrder: Number(formState.sortOrder) || 0,
    });
  } catch (err) {
    mediaUploadError.value =
      err instanceof Error ? err.message : 'Unable to upload project media.';
  } finally {
    uploadingMedia.value = false;
  }
}

// GSAP Context & Interactive Physics
let ctx: gsap.Context | null = null;

onMounted(() => {
  ctx = gsap.context(() => {
    // 1. Staggered Bento Entrance
    gsap.from('.bento-module', {
      y: 26,
      opacity: 0,
      scale: 0.985,
      duration: 0.7,
      stagger: 0.08,
      ease: 'power3.out',
      clearProps: 'transform',
    });

    // 2. Ambient Glow Pulse
    gsap.to('.ambient-orb', {
      scale: 1.15,
      opacity: 0.45,
      duration: 4,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
    });

    // 3. 3D Holographic Tilt & Cursor Spotlight on Live Preview Card
    const card = previewCardRef.value;
    const spot = spotlightRef.value;
    if (card && spot) {
      const rotX = gsap.quickTo(card, 'rotationX', { duration: 0.4, ease: 'power3.out' });
      const rotY = gsap.quickTo(card, 'rotationY', { duration: 0.4, ease: 'power3.out' });
      const spotX = gsap.quickTo(spot, 'x', { duration: 0.25, ease: 'power2.out' });
      const spotY = gsap.quickTo(spot, 'y', { duration: 0.25, ease: 'power2.out' });

      card.addEventListener('mousemove', (e: MouseEvent) => {
        const rect = card.getBoundingClientRect();
        const relX = e.clientX - rect.left;
        const relY = e.clientY - rect.top;
        const normX = (relX / rect.width - 0.5) * 2;
        const normY = (relY / rect.height - 0.5) * 2;

        rotX(-normY * 6);
        rotY(normX * 6);
        spotX(relX - 140);
        spotY(relY - 140);
        gsap.to(spot, { opacity: 1, duration: 0.3 });
      });

      card.addEventListener('mouseleave', () => {
        rotX(0);
        rotY(0);
        gsap.to(spot, { opacity: 0, duration: 0.4 });
      });
    }

    // 4. Magnetic Pull for the Save Project button
    const btn = submitBtnRef.value;
    if (btn) {
      const btnX = gsap.quickTo(btn, 'x', { duration: 0.3, ease: 'power2.out' });
      const btnY = gsap.quickTo(btn, 'y', { duration: 0.3, ease: 'power2.out' });

      btn.addEventListener('mousemove', (e: MouseEvent) => {
        const rect = btn.getBoundingClientRect();
        const x = (e.clientX - rect.left - rect.width / 2) * 0.22;
        const y = (e.clientY - rect.top - rect.height / 2) * 0.28;
        btnX(x);
        btnY(y);
      });

      btn.addEventListener('mouseleave', () => {
        btnX(0);
        btnY(0);
      });
    }
  }, rootRef.value || undefined);
});

onUnmounted(() => {
  ctx?.revert();
});
</script>

<template>
  <div ref="rootRef" class="relative isolate">
    <!-- Ambient Cyber Glow Background -->
    <div
      class="ambient-orb pointer-events-none absolute -top-16 -left-16 -z-10 h-72 w-72 rounded-full bg-primary-500/20 opacity-30 blur-3xl"
    />
    <div
      class="ambient-orb pointer-events-none absolute right-10 bottom-10 -z-10 h-80 w-80 rounded-full bg-cyan-500/15 opacity-25 blur-3xl"
    />

    <UForm
      :schema="CreateProjectBodySchema"
      :state="formState"
      class="space-y-6"
      @submit="handleSubmit"
    >
      <!-- Top Studio Telemetry Bar -->
      <div
        class="bento-module flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/60 px-5 py-3.5 backdrop-blur-xl"
      >
        <div class="flex items-center gap-3">
          <span class="relative flex h-2.5 w-2.5">
            <span
              class="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"
            />
            <span class="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
          </span>
          <div>
            <p class="font-mono text-[11px] tracking-widest text-(--ink-muted) uppercase">
              PROJECT STUDIO // {{ initialProject ? 'EDIT MODE' : 'NEW BLUEPRINT' }}
            </p>
            <p class="text-sm font-semibold text-(--ink-primary)">
              {{ formState.title || 'Untitled Architecture' }}
            </p>
          </div>
        </div>

        <!-- Completion Meter -->
        <div class="flex items-center gap-3">
          <AdminImportToggle v-model="importOpen" />
          <div class="text-right">
            <span class="font-mono text-[11px] text-(--ink-muted)">READINESS</span>
            <p class="font-mono text-xs font-bold text-primary-400">{{ completionScore }}%</p>
          </div>
          <div class="h-2 w-28 overflow-hidden rounded-full bg-(--glass-border)">
            <div
              class="h-full rounded-full bg-gradient-to-r from-primary-500 via-cyan-400 to-emerald-400 transition-all duration-500 ease-out"
              :style="{ width: `${completionScore}%` }"
            />
          </div>
        </div>
      </div>

      <!-- Structured import panel -->
      <div
        v-if="importOpen"
        class="rounded-2xl border border-(--glass-border-accent) bg-(--glass-bg-strong) p-5 backdrop-blur-xl"
      >
        <AdminImportPanel
          :config="projectImportConfig"
          :current="importCurrent"
          @apply="applyImport"
          @cancel="importOpen = false"
        />
      </div>

      <!-- Error Alert -->
      <UAlert
        v-if="submitError"
        color="error"
        variant="soft"
        icon="i-lucide-alert-octagon"
        title="Unable to save project"
        :description="submitError"
        class="error-banner-anim rounded-2xl border border-red-500/30"
      />

      <!-- Main Asymmetric Bento Layout -->
      <div class="grid items-start gap-6 xl:grid-cols-12">
        <!-- LEFT COLUMN: Editor Modules (8 cols) -->
        <div class="space-y-6 xl:col-span-8">
          <!-- Module 01: Core Identity -->
          <section
            class="bento-module group relative overflow-hidden rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/50 p-5 backdrop-blur-md transition-colors hover:border-primary-500/40 sm:p-6"
          >
            <div class="mb-5 flex items-center justify-between">
              <div class="flex items-center gap-2.5">
                <div
                  class="flex h-8 w-8 items-center justify-center rounded-lg border border-primary-500/30 bg-primary-500/10 text-primary-400"
                >
                  <UIcon name="i-lucide-sparkles" class="h-4 w-4" />
                </div>
                <div>
                  <h3 class="text-sm font-semibold tracking-tight text-(--ink-primary)">
                    01. Core Identity
                  </h3>
                  <p class="text-xs text-(--ink-muted)">Title, permalink slug &amp; pitch</p>
                </div>
              </div>
              <span class="font-mono text-[10px] tracking-widest text-(--ink-muted) uppercase">
                REQUIRED
              </span>
            </div>

            <div class="space-y-4">
              <div class="grid gap-4 md:grid-cols-2">
                <UFormField name="title" label="Project Title" required>
                  <UInput
                    v-model="formState.title"
                    placeholder="e.g. TARA AI Career Platform"
                    icon="i-lucide-layers"
                    size="lg"
                    class="w-full"
                  />
                </UFormField>

                <UFormField name="slug" label="URL Slug (kebab-case)" required>
                  <div class="flex items-center gap-2">
                    <UInput
                      v-model="formState.slug"
                      placeholder="tara-ai-career-platform"
                      icon="i-lucide-link"
                      size="lg"
                      class="w-full font-mono text-sm"
                      @input="slugTouched = true"
                    />
                    <UButton
                      type="button"
                      variant="soft"
                      color="primary"
                      size="lg"
                      title="Regenerate slug from title"
                      @click="regenerateSlug"
                    >
                      <span ref="slugIconRef" class="inline-flex">
                        <UIcon name="i-lucide-refresh-cw" class="h-4 w-4" />
                      </span>
                    </UButton>
                  </div>
                </UFormField>
              </div>

              <UFormField name="summary" label="Short Summary" required>
                <UTextarea
                  v-model="formState.summary"
                  :rows="2"
                  autoresize
                  placeholder="Concise 1-2 sentence hook shown on showcase cards and SEO meta..."
                  class="w-full"
                />
              </UFormField>
            </div>
          </section>

          <!-- Module 02: Context, Team & Timeline -->
          <section
            class="bento-module rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/50 p-5 backdrop-blur-md transition-colors hover:border-amber-500/40 sm:p-6"
          >
            <div class="mb-5 flex items-center justify-between gap-3">
              <div class="flex items-center gap-2.5">
                <div
                  class="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-400"
                >
                  <UIcon name="i-lucide-calendar-range" class="h-4 w-4" />
                </div>
                <div>
                  <h3 class="text-sm font-semibold tracking-tight text-(--ink-primary)">
                    02. Context, Team &amp; Timeline
                  </h3>
                  <p class="text-xs text-(--ink-muted)">
                    Who it was for, solo or team, your part in it, and when
                  </p>
                </div>
              </div>

              <div
                class="flex items-center gap-2.5 rounded-full border border-(--glass-border) bg-(--surface-base)/60 px-3 py-1"
              >
                <USwitch v-model="formState.isCurrent" size="xs" />
                <span class="text-xs font-medium text-(--ink-secondary)">In Progress</span>
              </div>
            </div>

            <div class="space-y-4">
              <div class="grid gap-4 md:grid-cols-2">
                <UFormField name="context" label="Project Type" required>
                  <USelect v-model="formState.context" :items="contextItems" class="w-full" />
                </UFormField>

                <UFormField
                  name="organization"
                  label="Organization"
                  hint="School & course, company or client"
                >
                  <UInput
                    v-model="organizationInput"
                    placeholder="e.g. HCMUS – Capstone Project"
                    icon="i-lucide-building-2"
                    class="w-full"
                  />
                </UFormField>
              </div>

              <div class="grid gap-4 md:grid-cols-3">
                <UFormField name="startDate" label="Start Date" required>
                  <UInput v-model="startDateInput" type="date" class="w-full" />
                </UFormField>

                <UFormField name="endDate" label="End Date">
                  <UInput
                    v-model="endDateInput"
                    type="date"
                    :disabled="formState.isCurrent"
                    class="w-full"
                  />
                </UFormField>

                <UFormField
                  name="teamSize"
                  label="Team Size"
                  :hint="isTeamProject(formState.teamSize) ? 'Team project' : 'Empty or 1 = solo'"
                >
                  <UInput
                    v-model="teamSizeInput"
                    type="number"
                    min="1"
                    max="500"
                    placeholder="1"
                    icon="i-lucide-users"
                    class="w-full"
                  />
                </UFormField>
              </div>

              <UFormField
                name="role"
                :label="isTeamProject(formState.teamSize) ? 'Your Main Role in the Team' : 'Your Role'"
              >
                <UInput
                  v-model="roleInput"
                  placeholder="e.g. Team Lead & Backend Developer"
                  icon="i-lucide-user-check"
                  class="w-full"
                />
              </UFormField>

              <UFormField
                name="contributions"
                label="Your Contributions"
                :hint="`${formState.contributions.length} bullet${formState.contributions.length === 1 ? '' : 's'}`"
                help="What you personally built or owned — one per line. Keep team-wide work in the case study."
              >
                <UTextarea
                  v-model="contributionsInput"
                  :rows="4"
                  autoresize
                  placeholder="Designed the PostgreSQL schema and migrations&#10;Built JWT authentication and role-based access&#10;Set up CI/CD to deploy on every merge"
                  class="w-full"
                  @update:model-value="syncContributions"
                />
              </UFormField>
            </div>
          </section>

          <!-- Module 03: Interactive Tech Stack Pills -->
          <section
            class="bento-module rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/50 p-5 backdrop-blur-md transition-colors hover:border-cyan-500/40 sm:p-6"
          >
            <div class="mb-5 flex items-center gap-2.5">
              <div
                class="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-400"
              >
                <UIcon name="i-lucide-cpu" class="h-4 w-4" />
              </div>
              <div>
                <h3 class="text-sm font-semibold tracking-tight text-(--ink-primary)">
                  03. Engineering Stack
                </h3>
                <p class="text-xs text-(--ink-muted)">
                  Type a technology and press <kbd class="rounded bg-(--glass-border) px-1">Enter</kbd> or <kbd class="rounded bg-(--glass-border) px-1">,</kbd>
                </p>
              </div>
            </div>

            <div class="space-y-4">
              <UFormField name="techStack" label="Tech Stack">
                <div
                  class="min-h-[46px] rounded-xl border border-(--glass-border) bg-(--surface-base)/60 p-2 transition-all focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/20"
                >
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span
                      v-for="(tech, idx) in formState.techStack"
                      :key="tech"
                      class="tech-pill-item inline-flex items-center gap-1.5 rounded-lg border border-primary-500/30 bg-primary-500/12 px-2.5 py-1 font-mono text-xs font-medium text-primary-300 shadow-xs transition-transform hover:scale-105"
                    >
                      <span>{{ tech }}</span>
                      <button
                        type="button"
                        class="rounded-full p-0.5 text-primary-300/70 transition-colors hover:bg-primary-500/25 hover:text-white"
                        @click="removeTechTag(idx)"
                      >
                        <UIcon name="i-lucide-x" class="h-3 w-3" />
                      </button>
                    </span>

                    <input
                      v-model="techDraft"
                      type="text"
                      placeholder="Nuxt 4, Express 5, PostgreSQL, GSAP..."
                      class="min-w-[180px] flex-1 bg-transparent px-2 py-1 text-sm text-(--ink-primary) placeholder:text-(--ink-muted) focus:outline-none"
                      @keydown="handleTechKeydown"
                      @blur="addTechTag()"
                    />
                  </div>
                </div>
              </UFormField>
            </div>
          </section>

          <!-- Module 04: Deep Case Study Markdown -->
          <section
            class="bento-module rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/50 p-5 backdrop-blur-md transition-colors hover:border-violet-500/40 sm:p-6"
          >
            <div class="mb-4 flex items-center justify-between">
              <div class="flex items-center gap-2.5">
                <div
                  class="flex h-8 w-8 items-center justify-center rounded-lg border border-violet-500/30 bg-violet-500/10 text-violet-400"
                >
                  <UIcon name="i-lucide-file-code-2" class="h-4 w-4" />
                </div>
                <div>
                  <h3 class="text-sm font-semibold tracking-tight text-(--ink-primary)">
                    04. Detailed Case Study
                  </h3>
                  <p class="text-xs text-(--ink-muted)">Full Markdown architecture breakdown</p>
                </div>
              </div>
              <span class="font-mono text-[11px] text-(--ink-muted)">
                {{ formState.description.length }} chars
              </span>
            </div>

            <UFormField name="description" required>
              <AdminProjectsMarkdownEditor
                v-model="formState.description"
                placeholder="## Problem&#10;...&#10;&#10;## Architecture&#10;..."
              />
            </UFormField>
          </section>

          <!-- Module 05: Deployment & External Links -->
          <section
            class="bento-module rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/50 p-5 backdrop-blur-md transition-colors hover:border-emerald-500/40 sm:p-6"
          >
            <div class="mb-4 flex items-center gap-2.5">
              <div
                class="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
              >
                <UIcon name="i-lucide-globe" class="h-4 w-4" />
              </div>
              <div>
                <h3 class="text-sm font-semibold tracking-tight text-(--ink-primary)">
                  05. Endpoints &amp; Media Links
                </h3>
                <p class="text-xs text-(--ink-muted)">
                  Source repository, live deployment, demo access &amp; demo reel
                </p>
              </div>
            </div>

            <div class="grid gap-4 md:grid-cols-3">
              <UFormField name="repoUrl" label="Repository URL">
                <UInput
                  v-model="repoUrlInput"
                  placeholder="https://github.com/..."
                  icon="i-lucide-git-branch"
                  class="w-full"
                />
              </UFormField>

              <UFormField name="liveUrl" label="Live Demo URL">
                <UInput
                  v-model="liveUrlInput"
                  placeholder="https://..."
                  icon="i-lucide-external-link"
                  class="w-full"
                />
              </UFormField>

              <UFormField name="videoUrl" label="Demo Video">
                <UInput
                  v-model="videoUrlInput"
                  placeholder="https://youtube.com/..."
                  icon="i-lucide-play-circle"
                  class="w-full"
                />
              </UFormField>
            </div>

            <UFormField
              name="demoAccessNote"
              label="Demo Access"
              class="mt-4"
              help="Shown publicly as plain text. Use a dedicated demo account only — never real credentials."
            >
              <UTextarea
                v-model="demoAccessNoteInput"
                :rows="3"
                autoresize
                placeholder="Admin: demo-admin@example.com / Demo@123&#10;User: demo-user@example.com / Demo@123&#10;Data resets daily."
                class="w-full font-mono text-sm"
              />
            </UFormField>
          </section>

          <!-- Module 06: Visual Media & Gallery (Cloudflare R2) -->
          <section
            class="bento-module rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/50 p-5 backdrop-blur-md transition-colors hover:border-sky-500/40 sm:p-6"
          >
            <div class="mb-4 flex items-center gap-2.5">
              <div
                class="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-400"
              >
                <UIcon name="i-lucide-image" class="h-4 w-4" />
              </div>
              <div>
                <h3 class="text-sm font-semibold tracking-tight text-(--ink-primary)">
                  06. Visual Media &amp; Gallery
                </h3>
                <p class="text-xs text-(--ink-muted)">
                  Cover thumbnail, video poster, and ordered gallery screenshots (R2 Upload-on-Save)
                </p>
              </div>
            </div>

            <UAlert
              v-if="mediaUploadError"
              color="error"
              variant="soft"
              class="mb-4"
              :description="mediaUploadError"
            />

            <div class="grid gap-5 md:grid-cols-2">
              <AdminImageUploadField
                ref="thumbnailFieldRef"
                v-model="formState.thumbnailId"
                :initial-url="props.initialProject?.thumbnail?.publicUrl ?? null"
                purpose="PROJECT_THUMBNAIL"
                label="Project Thumbnail"
                :disabled="saving || uploadingMedia"
                @update:preview-url="thumbnailPreviewUrl = $event"
              />

              <AdminImageUploadField
                ref="videoThumbnailFieldRef"
                v-model="formState.videoThumbnailId"
                :initial-url="props.initialProject?.videoThumbnail?.publicUrl ?? null"
                purpose="VIDEO_THUMBNAIL"
                label="Video Cover Poster"
                hint="Optional cover shown before clicking to play the YouTube/Vimeo embed."
                :disabled="saving || uploadingMedia"
              />
            </div>

            <div class="mt-6 border-t border-(--glass-border) pt-5">
              <AdminProjectsProjectGalleryManager
                ref="galleryManagerRef"
                :initial-items="props.initialProject?.gallery ?? []"
                :disabled="saving || uploadingMedia"
              />
            </div>
          </section>
        </div>

        <!-- RIGHT COLUMN: Sticky Holographic Preview & Publishing Controls (4 cols) -->
        <div class="space-y-6 xl:sticky xl:top-6 xl:col-span-4">
          <!-- 3D Tilt Live Showcase Preview Card -->
          <div class="bento-module" style="perspective: 1100px">
            <div class="mb-2.5 flex items-center justify-between px-1">
              <span class="font-mono text-[11px] tracking-widest text-(--ink-muted) uppercase">
                LIVE CARD HOLOGRAM
              </span>
              <span class="font-mono text-[10px] text-primary-400">HOVER TO TILT 3D</span>
            </div>

            <div
              ref="previewCardRef"
              class="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-(--surface-subtle)/90 via-(--surface-base)/95 to-(--surface-subtle)/80 p-5 shadow-2xl backdrop-blur-xl transition-colors duration-300"
              :class="
                formState.featured
                  ? 'border-amber-400/60 shadow-amber-500/10'
                  : 'border-(--glass-border)'
              "
              style="transform-style: preserve-3d"
            >
              <!-- Cursor Spotlight -->
              <div
                ref="spotlightRef"
                class="pointer-events-none absolute top-0 left-0 h-72 w-72 rounded-full bg-radial from-primary-400/25 via-cyan-400/10 to-transparent opacity-0 blur-xl"
              />

              <!-- Card Header Badges -->
              <div class="relative z-10 mb-4 flex items-center justify-between gap-2">
                <span
                  class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase"
                  :class="
                    formState.status === 'PUBLISHED'
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-zinc-500/40 bg-zinc-500/15 text-zinc-300'
                  "
                >
                  <span
                    class="h-1.5 w-1.5 rounded-full"
                    :class="formState.status === 'PUBLISHED' ? 'bg-emerald-400' : 'bg-zinc-400'"
                  />
                  {{ formState.status }}
                </span>

                <span
                  v-if="formState.featured"
                  class="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-400/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-amber-300"
                >
                  <UIcon name="i-lucide-star" class="h-3 w-3 fill-amber-300" />
                  FEATURED
                </span>
              </div>

              <!-- Visual Thumbnail Preview -->
              <div
                class="relative z-10 mb-4 flex h-36 flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed border-(--glass-border) bg-(--surface-base)/70 text-center"
              >
                <img
                  v-if="thumbnailPreviewUrl"
                  :src="thumbnailPreviewUrl"
                  alt="Project thumbnail preview"
                  class="h-full w-full object-cover"
                />
                <template v-else>
                  <div
                    class="absolute inset-0 bg-[radial-gradient(#ffffff12_1px,transparent_1px)] [background-size:14px_14px]"
                  />
                  <UIcon name="i-lucide-image-plus" class="mb-1.5 h-6 w-6 text-primary-400/80" />
                  <p class="font-mono text-[11px] font-medium text-(--ink-secondary)">
                    No Thumbnail Selected
                  </p>
                  <p class="mt-0.5 text-[10px] text-(--ink-muted)">
                    Upload in Module 06 below
                  </p>
                </template>
              </div>

              <!-- Live Title, Role & Slug -->
              <div class="relative z-10 space-y-1.5">
                <p class="font-mono text-[11px] text-primary-400">
                  /projects/{{ formState.slug || 'your-slug' }}
                </p>
                <h4 class="line-clamp-1 text-lg font-bold tracking-tight text-(--ink-primary)">
                  {{ formState.title || 'Project Title Preview' }}
                </h4>
                <p v-if="formState.role" class="text-xs font-medium text-cyan-400">
                  {{ formState.role }}
                </p>
                <p class="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] text-(--ink-muted)">
                  <span>{{ PROJECT_CONTEXT_LABELS[formState.context] }}</span>
                  <span aria-hidden="true">·</span>
                  <span>{{ projectTeamLabel(formState.teamSize) }}</span>
                  <template v-if="previewPeriod">
                    <span aria-hidden="true">·</span>
                    <span>{{ previewPeriod }}</span>
                  </template>
                </p>
                <p class="line-clamp-3 pt-1 text-xs leading-relaxed text-(--ink-secondary)">
                  {{
                    formState.summary ||
                    'Your concise 1-2 sentence summary will render right here on portfolio cards.'
                  }}
                </p>
              </div>

              <!-- Live Tech Pills Preview -->
              <div class="relative z-10 mt-4 flex flex-wrap gap-1.5">
                <span
                  v-for="tech in formState.techStack.slice(0, 6)"
                  :key="tech"
                  class="rounded-md border border-(--glass-border) bg-(--surface-subtle) px-2 py-0.5 font-mono text-[10px] text-(--ink-secondary)"
                >
                  {{ tech }}
                </span>
                <span
                  v-if="formState.techStack.length > 6"
                  class="rounded-md bg-primary-500/15 px-2 py-0.5 font-mono text-[10px] text-primary-300"
                >
                  +{{ formState.techStack.length - 6 }}
                </span>
                <span
                  v-if="!formState.techStack.length"
                  class="font-mono text-[10px] italic text-(--ink-muted)"
                >
                  No stack tags added yet...
                </span>
              </div>

              <!-- Live Link Indicators -->
              <div
                class="relative z-10 mt-4 flex items-center gap-3 border-t border-(--glass-border) pt-3 text-xs text-(--ink-muted)"
              >
                <span
                  class="inline-flex items-center gap-1"
                  :class="formState.repoUrl ? 'text-(--ink-primary)' : 'opacity-40'"
                >
                  <UIcon name="i-lucide-github" class="h-3.5 w-3.5" /> Repo
                </span>
                <span
                  class="inline-flex items-center gap-1"
                  :class="formState.liveUrl ? 'text-emerald-400' : 'opacity-40'"
                >
                  <UIcon name="i-lucide-arrow-up-right" class="h-3.5 w-3.5" /> Live
                </span>
                <span
                  class="inline-flex items-center gap-1"
                  :class="formState.videoUrl ? 'text-rose-400' : 'opacity-40'"
                >
                  <UIcon name="i-lucide-play" class="h-3.5 w-3.5" /> Video
                </span>
                <span class="ml-auto font-mono text-[10px]">
                  #{{ Number(formState.sortOrder) || 0 }}
                </span>
              </div>
            </div>
          </div>

          <!-- Publishing & Visibility Control Box -->
          <section
            class="bento-module space-y-4 rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/60 p-5 backdrop-blur-md"
          >
            <div class="flex items-center gap-2">
              <UIcon name="i-lucide-sliders-horizontal" class="h-4 w-4 text-primary-400" />
              <h3 class="text-sm font-semibold text-(--ink-primary)">Publishing Controls</h3>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <UFormField name="status" label="Status" required>
                <USelect v-model="formState.status" :items="statusItems" class="w-full" />
              </UFormField>

              <UFormField name="sortOrder" label="Sort Order">
                <UInput v-model.number="formState.sortOrder" type="number" min="0" class="w-full" />
              </UFormField>
            </div>

            <UFormField name="featured">
              <div
                class="flex items-center justify-between rounded-xl border border-(--glass-border) bg-(--surface-base)/50 px-3.5 py-2.5"
              >
                <div>
                  <p class="text-xs font-medium text-(--ink-primary)">Featured Highlight</p>
                  <p class="text-[11px] text-(--ink-muted)">Pin to top hero showcase</p>
                </div>
                <USwitch v-model="formState.featured" />
              </div>
            </UFormField>
          </section>
        </div>
      </div>

      <!-- Floating Glass Action Dock -->
      <div
        class="bento-module sticky bottom-4 z-30 flex items-center justify-between gap-4 rounded-2xl border border-(--glass-border) bg-(--surface-base)/80 px-5 py-3.5 shadow-2xl backdrop-blur-xl"
      >
        <p class="hidden text-xs text-(--ink-muted) sm:block">
          Validated by <code class="font-mono text-primary-400">CreateProjectBodySchema</code>
        </p>

        <div class="ml-auto flex items-center gap-3">
          <UButton
            type="button"
            variant="ghost"
            color="neutral"
            size="lg"
            @click="emit('cancel')"
          >
            Cancel
          </UButton>

          <div ref="submitBtnRef" class="inline-block">
            <UButton
              type="submit"
              color="primary"
              size="lg"
              :loading="saving"
              icon="i-lucide-rocket"
              class="shadow-lg shadow-primary-500/25 transition-shadow hover:shadow-primary-500/40"
            >
              {{ submitLabel }}
            </UButton>
          </div>
        </div>
      </div>
    </UForm>
  </div>
</template>