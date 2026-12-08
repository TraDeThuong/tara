<script setup lang="ts">
import {
  ContentStatusValues,
  CreateWorkExperienceBodySchema,
  type CreateWorkExperienceBody,
  type WorkExperienceDto,
  type WorkExperienceImportItem,
} from '@tara/contracts';
import { parseCommaList, parseLineList, toDateInputValue, toIsoDateOrNull } from '~/utils/format';
import { workExperienceImportConfig } from '~/utils/portfolio-import';

const props = defineProps<{
  /** Entry being edited; `null` means create mode. */
  item: WorkExperienceDto | null;
  defaultSortOrder: number;
  saving: boolean;
  error: string | null;
  /** Structured-import values applied on top of the create-mode defaults. */
  draft?: Partial<WorkExperienceImportItem> | null;
}>();

const open = defineModel<boolean>('open', { required: true });

const emit = defineEmits<{
  submit: [body: CreateWorkExperienceBody];
}>();

const WORK_MODE_PRESETS = ['Remote', 'Hybrid', 'On-site'] as const;

const state = reactive<CreateWorkExperienceBody>({
  company: '',
  role: '',
  location: null,
  workMode: null,
  startDate: '',
  endDate: null,
  isCurrent: false,
  summary: '',
  achievements: [],
  techStack: [],
  status: 'DRAFT',
  sortOrder: 0,
});

const achievementsInput = ref('');
const techStackInput = ref('');

const statusItems = ContentStatusValues.map((value) => ({
  label: value.charAt(0) + value.slice(1).toLowerCase(),
  value,
}));

// Re-seed the form every time the modal opens.
watch(open, (isOpen) => {
  if (!isOpen) return;
  const item = props.item;
  state.company = item?.company ?? '';
  state.role = item?.role ?? '';
  state.location = item?.location ?? null;
  state.workMode = item?.workMode ?? null;
  state.startDate = item?.startDate ?? '';
  state.endDate = item && !item.isCurrent ? item.endDate : null;
  state.isCurrent = item?.isCurrent ?? false;
  state.summary = item?.summary ?? '';
  state.achievements = item ? [...item.achievements] : [];
  state.techStack = item ? [...item.techStack] : [];
  state.status = item?.status ?? 'DRAFT';
  state.sortOrder = item?.sortOrder ?? props.defaultSortOrder;
  achievementsInput.value = item?.achievements.join('\n') ?? '';
  techStackInput.value = '';
  importOpen.value = false;
  if (!item && props.draft) applyImport(props.draft);
});

// Structured import (DEC-049): paste YAML/JSON to replace the matching fields.
const importOpen = ref(false);
const importCurrent = computed(() =>
  props.item ? workExperienceImportConfig.fromSource(state) : null,
);

function applyImport(imported: Partial<WorkExperienceImportItem>) {
  const { startDate, endDate, achievements, ...rest } = imported;
  Object.assign(state, rest);
  if (startDate !== undefined) state.startDate = toIsoDateOrNull(startDate) ?? '';
  if (endDate !== undefined) state.endDate = toIsoDateOrNull(endDate);
  if (achievements !== undefined) {
    state.achievements = [...achievements];
    achievementsInput.value = achievements.join('\n');
  }
  if (state.isCurrent) state.endDate = null;
  techStackInput.value = '';
  importOpen.value = false;
}

watch(
  () => state.isCurrent,
  (isCurrent) => {
    if (isCurrent) state.endDate = null;
  },
);

const startDateInput = computed({
  get: () => toDateInputValue(state.startDate),
  set: (val: string) => {
    state.startDate = toIsoDateOrNull(val) ?? '';
  },
});

const endDateInput = computed({
  get: () => toDateInputValue(state.endDate),
  set: (val: string) => {
    state.endDate = state.isCurrent ? null : toIsoDateOrNull(val);
  },
});

const locationInput = computed({
  get: () => state.location ?? '',
  set: (val: string) => {
    state.location = val.trim() ? val : null;
  },
});

const workModeInput = computed({
  get: () => state.workMode ?? '',
  set: (val: string) => {
    state.workMode = val.trim() ? val : null;
  },
});

function syncAchievements() {
  state.achievements = parseLineList(achievementsInput.value);
}

/** Add one or multiple comma-separated tags cleanly without duplicates */
function commitTechTags() {
  const parsed = parseCommaList(techStackInput.value);
  if (!parsed.length) return;
  const existingLower = new Set(state.techStack.map((t) => t.toLowerCase()));
  for (const tag of parsed) {
    if (!existingLower.has(tag.toLowerCase())) {
      state.techStack.push(tag);
      existingLower.add(tag.toLowerCase());
    }
  }
  techStackInput.value = '';
}

function handleTechKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' || e.key === ',') {
    e.preventDefault();
    commitTechTags();
  } else if (e.key === 'Backspace' && !techStackInput.value && state.techStack.length > 0) {
    state.techStack.pop();
  }
}

function removeTechTag(index: number) {
  state.techStack.splice(index, 1);
}

function toggleWorkModePreset(preset: string) {
  state.workMode = state.workMode === preset ? null : preset;
}

/** Live formatted date range & duration for the Studio Preview Card */
const formattedPeriod = computed(() => {
  const fmt = (iso: string | null | undefined) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  };

  const start = fmt(state.startDate) || 'Start Date';
  const end = state.isCurrent ? 'Present' : fmt(state.endDate) || 'End Date';
  return `${start} — ${end}`;
});

const statusBadgeColor = computed(() => {
  switch (state.status) {
    case 'PUBLISHED':
      return 'success';
    default:
      return 'warning';
  }
});

function handleSubmit() {
  if (props.saving) return;
  syncAchievements();
  commitTechTags();
  emit('submit', {
    company: state.company.trim(),
    role: state.role.trim(),
    location: state.location?.trim() || null,
    workMode: state.workMode?.trim() || null,
    startDate: state.startDate,
    endDate: state.isCurrent ? null : (state.endDate ?? null),
    isCurrent: state.isCurrent,
    summary: state.summary.trim(),
    achievements: state.achievements,
    techStack: state.techStack,
    status: state.status,
    sortOrder: Number(state.sortOrder) || 0,
  });
}
</script>

<template>
  <UModal
    v-model:open="open"
    :ui="{
      content: 'sm:max-w-5xl overflow-hidden ring-1 ring-default shadow-2xl',
      body: 'p-0 sm:p-0',
      header: 'hidden',
    }"
  >
    <template #body>
      <div class="flex max-h-[90vh] flex-col bg-default">
        <!-- Custom Editorial Studio Header -->
        <div
          class="flex items-center justify-between border-b border-default bg-elevated/60 px-6 py-4 backdrop-blur-md"
        >
          <div class="flex items-center gap-3">
            <div
              class="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/25"
            >
              <UIcon
                :name="item ? 'i-lucide-sparkles' : 'i-lucide-briefcase-business'"
                class="size-5"
              />
            </div>
            <div>
              <div class="flex items-center gap-2">
                <h2 class="text-base font-semibold tracking-tight text-highlighted">
                  {{ item ? 'Refine Career Milestone' : 'New Career Milestone' }}
                </h2>
                <UBadge size="xs" variant="subtle" :color="item ? 'primary' : 'neutral'">
                  {{ item ? `ID #${item.sortOrder}` : 'Draft Studio' }}
                </UBadge>
              </div>
              <p class="text-xs text-muted">
                Craft your role narrative and inspect the live portfolio card in real time.
              </p>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <AdminImportToggle v-model="importOpen" />
            <UButton
              icon="i-lucide-x"
              color="neutral"
              variant="ghost"
              size="sm"
              aria-label="Close modal"
              @click="open = false"
            />
          </div>
        </div>

        <div v-if="importOpen" class="flex-1 overflow-y-auto p-6">
          <AdminImportPanel
            :config="workExperienceImportConfig"
            :current="importCurrent"
            @apply="applyImport"
            @cancel="importOpen = false"
          />
        </div>

        <!-- Split Workspace: Form Editor (Left) + Live Card Preview (Right) -->
        <div v-show="!importOpen" class="grid flex-1 overflow-y-auto lg:grid-cols-12">
          <!-- LEFT COLUMN: Structured Form -->
          <UForm
            id="work-experience-form"
            :schema="CreateWorkExperienceBodySchema"
            :state="state"
            class="space-y-6 p-6 lg:col-span-7 lg:border-r lg:border-default"
            @submit="handleSubmit"
          >
            <UAlert
              v-if="error"
              color="error"
              variant="soft"
              icon="i-lucide-alert-circle"
              :description="error"
            />

            <!-- Section 1: Core Identity -->
            <section class="space-y-4">
              <div class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                <UIcon name="i-lucide-building-2" class="size-3.5 text-primary" />
                <span>01. Organization & Role</span>
              </div>

              <div class="grid gap-4 sm:grid-cols-2">
                <UFormField name="company" label="Company" required>
                  <UInput
                    v-model="state.company"
                    icon="i-lucide-landmark"
                    placeholder="e.g. Acme Tech"
                    class="w-full"
                  />
                </UFormField>

                <UFormField name="role" label="Role / Title" required>
                  <UInput
                    v-model="state.role"
                    icon="i-lucide-badge-check"
                    placeholder="e.g. Senior Backend Engineer"
                    class="w-full"
                  />
                </UFormField>
              </div>

              <div class="grid gap-4 sm:grid-cols-2">
                <UFormField name="location" label="Location">
                  <UInput
                    v-model="locationInput"
                    icon="i-lucide-map-pin"
                    placeholder="e.g. Ho Chi Minh City"
                    class="w-full"
                  />
                </UFormField>

                <UFormField name="workMode" label="Work Mode">
                  <div class="space-y-2">
                    <UInput
                      v-model="workModeInput"
                      icon="i-lucide-laptop"
                      placeholder="Custom or pick below..."
                      class="w-full"
                    />
                    <div class="flex flex-wrap gap-1.5">
                      <UButton
                        v-for="preset in WORK_MODE_PRESETS"
                        :key="preset"
                        type="button"
                        size="xs"
                        :variant="state.workMode === preset ? 'soft' : 'outline'"
                        :color="state.workMode === preset ? 'primary' : 'neutral'"
                        @click="toggleWorkModePreset(preset)"
                      >
                        {{ preset }}
                      </UButton>
                    </div>
                  </div>
                </UFormField>
              </div>
            </section>

            <USeparator />

            <!-- Section 2: Timeline -->
            <section class="space-y-4">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                  <UIcon name="i-lucide-calendar-range" class="size-3.5 text-primary" />
                  <span>02. Tenure & Timeline</span>
                </div>

                <div
                  class="flex items-center gap-2.5 rounded-full border border-default bg-elevated/70 px-3 py-1"
                >
                  <USwitch v-model="state.isCurrent" size="xs" />
                  <span class="text-xs font-medium text-toned">Active Role</span>
                </div>
              </div>

              <div class="grid gap-4 sm:grid-cols-2">
                <UFormField name="startDate" label="Start Date" required>
                  <UInput v-model="startDateInput" type="date" class="w-full" />
                </UFormField>

                <UFormField name="endDate" label="End Date">
                  <UInput
                    v-model="endDateInput"
                    type="date"
                    :disabled="state.isCurrent"
                    class="w-full"
                  />
                </UFormField>
              </div>
            </section>

            <USeparator />

            <!-- Section 3: Impact & Stack -->
            <section class="space-y-4">
              <div class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                <UIcon name="i-lucide-trophy" class="size-3.5 text-primary" />
                <span>03. Scope, Impact & Stack</span>
              </div>

              <UFormField name="summary" label="Role Summary" required>
                <UTextarea
                  v-model="state.summary"
                  :rows="3"
                  autoresize
                  placeholder="High-level mission, team ownership, and core architectural scope..."
                  class="w-full"
                />
              </UFormField>

              <UFormField
                name="achievements"
                label="Key Achievements"
                :hint="`${state.achievements.length} bullet${state.achievements.length === 1 ? '' : 's'}`"
              >
                <UTextarea
                  v-model="achievementsInput"
                  :rows="4"
                  autoresize
                  placeholder="One impact statement per line:&#10;Reduced API p95 latency by 42%&#10;Led zero-downtime migration to PostgreSQL"
                  class="w-full"
                  @update:model-value="syncAchievements"
                />
              </UFormField>

              <UFormField
                name="techStack"
                label="Tech Stack"
                hint="Press Enter or comma to add tag"
              >
                <div
                  class="space-y-2.5 rounded-lg border border-default bg-elevated/40 p-2.5 transition focus-within:border-primary"
                >
                  <div v-if="state.techStack.length" class="flex flex-wrap gap-1.5">
                    <UBadge
                      v-for="(tech, idx) in state.techStack"
                      :key="`${tech}-${idx}`"
                      variant="soft"
                      color="primary"
                      size="sm"
                      class="gap-1 pr-1"
                    >
                      <span>{{ tech }}</span>
                      <button
                        type="button"
                        class="inline-flex size-4 items-center justify-center rounded-full opacity-70 transition hover:bg-primary/20 hover:opacity-100"
                        @click="removeTechTag(idx)"
                      >
                        <UIcon name="i-lucide-x" class="size-3" />
                      </button>
                    </UBadge>
                  </div>

                  <UInput
                    v-model="techStackInput"
                    variant="none"
                    size="sm"
                    placeholder="Type TypeScript, Node.js, Docker..."
                    class="w-full"
                    @keydown="handleTechKeydown"
                    @blur="commitTechTags"
                  />
                </div>
              </UFormField>
            </section>

            <USeparator />

            <!-- Section 4: Publishing Controls -->
            <section class="space-y-4">
              <div class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                <UIcon name="i-lucide-sliders-horizontal" class="size-3.5 text-primary" />
                <span>04. Visibility & Ordering</span>
              </div>

              <div class="grid gap-4 sm:grid-cols-2">
                <UFormField name="status" label="Publication Status" required>
                  <USelect v-model="state.status" :items="statusItems" class="w-full" />
                </UFormField>

                <UFormField name="sortOrder" label="Display Priority (Sort Order)">
                  <UInput
                    v-model.number="state.sortOrder"
                    type="number"
                    min="0"
                    icon="i-lucide-arrow-up-down"
                    class="w-full"
                  />
                </UFormField>
              </div>
            </section>
          </UForm>

          <!-- RIGHT COLUMN: Live Interactive Portfolio Preview -->
          <aside class="flex flex-col justify-between bg-muted/40 p-6 lg:col-span-5">
            <div class="space-y-4 lg:sticky lg:top-6">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                  <span class="relative flex size-2">
                    <span
                      class="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75"
                    />
                    <span class="relative inline-flex size-2 rounded-full bg-primary" />
                  </span>
                  <span>Live Portfolio Preview</span>
                </div>

                <UBadge :color="statusBadgeColor" variant="subtle" size="xs">
                  {{ state.status }}
                </UBadge>
              </div>

              <!-- Preview Card -->
              <div
                class="group relative overflow-hidden rounded-2xl border border-default bg-default p-5 shadow-lg transition-all"
              >
                <!-- Subtle top accent bar using semantic primary -->
                <div class="absolute inset-x-0 top-0 h-1 bg-primary/80" />

                <div class="space-y-4">
                  <!-- Header Info -->
                  <div class="flex items-start justify-between gap-3">
                    <div class="space-y-1">
                      <div class="flex flex-wrap items-center gap-2">
                        <h3 class="text-base font-bold leading-snug text-highlighted">
                          {{ state.role.trim() || 'Role / Job Title' }}
                        </h3>
                        <UBadge
                          v-if="state.isCurrent"
                          color="success"
                          variant="soft"
                          size="xs"
                        >
                          Current
                        </UBadge>
                      </div>

                      <div class="flex flex-wrap items-center gap-1.5 text-sm font-medium text-primary">
                        <UIcon name="i-lucide-building-2" class="size-3.5 shrink-0" />
                        <span>{{ state.company.trim() || 'Company Name' }}</span>
                      </div>
                    </div>

                    <div
                      class="flex size-10 shrink-0 items-center justify-center rounded-xl border border-default bg-elevated text-sm font-bold text-toned"
                    >
                      {{ (state.company.trim()[0] || 'W').toUpperCase() }}
                    </div>
                  </div>

                  <!-- Meta Pills -->
                  <div class="flex flex-wrap items-center gap-2 text-xs text-(--ink-secondary)">
                    <span
                      class="inline-flex items-center gap-1 rounded-md bg-elevated px-2 py-1 font-medium"
                    >
                      <UIcon name="i-lucide-calendar" class="size-3 text-primary" />
                      {{ formattedPeriod }}
                    </span>

                    <span
                      v-if="state.location"
                      class="inline-flex items-center gap-1 rounded-md bg-elevated px-2 py-1"
                    >
                      <UIcon name="i-lucide-map-pin" class="size-3" />
                      {{ state.location }}
                    </span>

                    <span
                      v-if="state.workMode"
                      class="inline-flex items-center gap-1 rounded-md bg-elevated px-2 py-1"
                    >
                      <UIcon name="i-lucide-globe" class="size-3" />
                      {{ state.workMode }}
                    </span>
                  </div>

                  <!-- Summary -->
                  <p class="text-xs leading-relaxed text-toned">
                    {{
                      state.summary.trim() ||
                      'Your role overview will appear here as you type. Highlight ownership, architecture, and business impact.'
                    }}
                  </p>

                  <!-- Achievements List -->
                  <div v-if="state.achievements.length" class="space-y-2 border-t border-default pt-3">
                    <p class="text-[11px] font-semibold uppercase tracking-wider text-muted">
                      Key Highlights
                    </p>
                    <ul class="space-y-1.5">
                      <li
                        v-for="(ach, i) in state.achievements"
                        :key="i"
                        class="flex items-start gap-2 text-xs text-toned"
                      >
                        <UIcon
                          name="i-lucide-check-circle-2"
                          class="mt-0.5 size-3.5 shrink-0 text-primary"
                        />
                        <span>{{ ach }}</span>
                      </li>
                    </ul>
                  </div>

                  <!-- Tech Stack Chips -->
                  <div v-if="state.techStack.length" class="flex flex-wrap gap-1.5 pt-1">
                    <UBadge
                      v-for="(tech, i) in state.techStack"
                      :key="`preview-${tech}-${i}`"
                      variant="outline"
                      color="neutral"
                      size="xs"
                    >
                      {{ tech }}
                    </UBadge>
                  </div>
                </div>
              </div>

              <!-- Helpful Pro-Tip Box -->
              <div class="rounded-xl border border-default bg-elevated/50 p-3.5 text-xs text-muted">
                <div class="flex items-start gap-2.5">
                  <UIcon name="i-lucide-lightbulb" class="mt-0.5 size-4 shrink-0 text-primary" />
                  <p class="leading-relaxed">
                    Start achievements with strong action verbs and measurable metrics (e.g.,
                    <span class="font-medium text-toned">"Cut build time by 38%"</span>) for maximum
                    recruiter impact.
                  </p>
                </div>
              </div>
            </div>
          </aside>
        </div>

        <!-- Sticky Action Footer -->
        <div
          v-show="!importOpen"
          class="flex items-center justify-between border-t border-default bg-elevated/80 px-6 py-3.5 backdrop-blur-md"
        >
          <span class="hidden text-xs text-muted sm:inline">
            Sort priority: <strong class="text-toned">#{{ state.sortOrder }}</strong>
          </span>

          <div class="ml-auto flex items-center gap-2.5">
            <UButton type="button" variant="ghost" color="neutral" @click="open = false">
              Cancel
            </UButton>
            <UButton
              type="submit"
              form="work-experience-form"
              color="primary"
              :icon="item ? 'i-lucide-check' : 'i-lucide-plus'"
              :loading="saving"
            >
              {{ item ? 'Save Changes' : 'Publish Experience' }}
            </UButton>
          </div>
        </div>
      </div>
    </template>
  </UModal>
</template>