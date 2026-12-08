<script setup lang="ts">
import {
  ContentStatusValues,
  CreateEducationBodySchema,
  type CreateEducationBody,
  type EducationDto,
  type EducationImportItem,
} from '@tara/contracts';
import { parseLineList, toDateInputValue, toIsoDateOrNull } from '~/utils/format';
import { educationImportConfig } from '~/utils/portfolio-import';

const props = defineProps<{
  /** Entry being edited; `null` means create mode. */
  item: EducationDto | null;
  defaultSortOrder: number;
  saving: boolean;
  error: string | null;
  /** Structured-import values applied on top of the create-mode defaults. */
  draft?: Partial<EducationImportItem> | null;
}>();

const open = defineModel<boolean>('open', { required: true });

const emit = defineEmits<{
  submit: [body: CreateEducationBody];
}>();

const state = reactive<CreateEducationBody>({
  institution: '',
  degree: '',
  fieldOfStudy: null,
  startDate: '',
  endDate: null,
  isCurrent: false,
  highlights: [],
  logoId: null,
  status: 'DRAFT',
  sortOrder: 0,
});

const highlightsInput = ref('');

const currentLogoUrl = ref<string | null>(null);
const logoFieldRef = ref<{
  commitUpload: () => Promise<string | null>;
  resetPending: () => void;
} | null>(null);
const uploadingLogo = ref(false);
const uploadError = ref<string | null>(null);

const statusItems = ContentStatusValues.map((value) => ({ label: value, value }));

// Re-seed the form every time the modal opens.
watch(open, (isOpen) => {
  if (!isOpen) return;
  const item = props.item;
  state.institution = item?.institution ?? '';
  state.degree = item?.degree ?? '';
  state.fieldOfStudy = item?.fieldOfStudy ?? null;
  state.startDate = item?.startDate ?? '';
  state.endDate = item && !item.isCurrent ? item.endDate : null;
  state.isCurrent = item?.isCurrent ?? false;
  state.highlights = item ? [...item.highlights] : [];
  state.logoId = item?.logoId ?? null;
  currentLogoUrl.value = item?.logo?.publicUrl ?? null;
  uploadError.value = null;
  logoFieldRef.value?.resetPending();
  state.status = item?.status ?? 'DRAFT';
  state.sortOrder = item?.sortOrder ?? props.defaultSortOrder;
  highlightsInput.value = item?.highlights.join('\n') ?? '';
  importOpen.value = false;
  if (!item && props.draft) applyImport(props.draft);
});

// Structured import (DEC-049): paste YAML/JSON to replace the matching fields.
const importOpen = ref(false);
const importCurrent = computed(() => (props.item ? educationImportConfig.fromSource(state) : null));

function applyImport(imported: Partial<EducationImportItem>) {
  const { startDate, endDate, highlights, ...rest } = imported;
  Object.assign(state, rest);
  if (startDate !== undefined) state.startDate = toIsoDateOrNull(startDate) ?? '';
  if (endDate !== undefined) state.endDate = toIsoDateOrNull(endDate);
  if (highlights !== undefined) {
    state.highlights = [...highlights];
    highlightsInput.value = highlights.join('\n');
  }
  if (state.isCurrent) state.endDate = null;
  importOpen.value = false;
}

watch(
  () => state.isCurrent,
  (isCurrent) => {
    if (isCurrent) state.endDate = null;
  },
);

const fieldOfStudyInput = computed({
  get: () => state.fieldOfStudy ?? '',
  set: (val: string) => {
    state.fieldOfStudy = val.trim() ? val : null;
  },
});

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

function syncHighlights() {
  state.highlights = parseLineList(highlightsInput.value);
}

async function handleSubmit() {
  if (props.saving || uploadingLogo.value) return;
  syncHighlights();
  uploadError.value = null;
  uploadingLogo.value = true;
  try {
    // Upload-on-save: the logo goes to Cloudflare R2 only when the form is submitted.
    const finalLogoId = logoFieldRef.value
      ? await logoFieldRef.value.commitUpload()
      : (state.logoId ?? null);
    state.logoId = finalLogoId;

    emit('submit', {
      institution: state.institution.trim(),
      degree: state.degree.trim(),
      fieldOfStudy: state.fieldOfStudy?.trim() || null,
      startDate: state.startDate,
      endDate: state.isCurrent ? null : (state.endDate ?? null),
      isCurrent: state.isCurrent,
      highlights: state.highlights,
      logoId: finalLogoId,
      status: state.status,
      sortOrder: Number(state.sortOrder) || 0,
    });
  } catch (err) {
    uploadError.value = err instanceof Error ? err.message : 'Unable to upload institution logo.';
  } finally {
    uploadingLogo.value = false;
  }
}
</script>

<template>
  <UModal v-model:open="open" :title="item ? `Edit: ${item.degree}` : 'Add Education'" class="sm:max-w-2xl">
    <template #actions>
      <AdminImportToggle v-model="importOpen" />
    </template>

    <template #body>
      <AdminImportPanel
        v-if="importOpen"
        :config="educationImportConfig"
        :current="importCurrent"
        @apply="applyImport"
        @cancel="importOpen = false"
      />
      <UForm
        v-show="!importOpen"
        :schema="CreateEducationBodySchema"
        :state="state"
        class="space-y-4"
        @submit="handleSubmit"
      >
        <UAlert
          v-if="error"
          color="error"
          variant="soft"
          icon="i-lucide-alert-circle"
          :description="error"
        />

        <div class="grid gap-4 sm:grid-cols-[9rem_1fr]">
          <div class="space-y-2">
            <AdminImageUploadField
              ref="logoFieldRef"
              v-model="state.logoId"
              :initial-url="currentLogoUrl"
              purpose="EDUCATION_LOGO"
              label="Logo"
              hint="Square PNG/WebP works best."
              aspect-class="aspect-square w-full"
              fit="contain"
              :disabled="saving || uploadingLogo"
            />
          </div>

          <div class="space-y-4">
            <UAlert
              v-if="uploadError"
              color="error"
              variant="soft"
              icon="i-lucide-image-off"
              :description="uploadError"
            />

            <UFormField name="institution" label="Institution" required>
              <UInput
                v-model="state.institution"
                placeholder="e.g. Ho Chi Minh City University of Technology"
                class="w-full"
              />
            </UFormField>

            <UFormField name="degree" label="Degree" required>
              <UInput v-model="state.degree" placeholder="e.g. B.Sc. in Computer Science" class="w-full" />
            </UFormField>

            <UFormField name="fieldOfStudy" label="Field of Study">
              <UInput v-model="fieldOfStudyInput" placeholder="e.g. Software Engineering" class="w-full" />
            </UFormField>
          </div>
        </div>

        <div class="grid gap-4 sm:grid-cols-3">
          <UFormField name="startDate" label="Start Date" required>
            <UInput v-model="startDateInput" type="date" class="w-full" />
          </UFormField>

          <UFormField name="endDate" label="End Date">
            <UInput v-model="endDateInput" type="date" :disabled="state.isCurrent" class="w-full" />
          </UFormField>

          <UFormField name="isCurrent" label="Currently Studying">
            <div class="flex h-9 items-center gap-2.5">
              <USwitch v-model="state.isCurrent" />
              <span class="text-xs text-(--ink-secondary)">In progress</span>
            </div>
          </UFormField>
        </div>

        <UFormField
          name="highlights"
          label="Highlights (one per line)"
          hint="Achievements: GPA, honors, thesis, awards"
        >
          <UTextarea
            v-model="highlightsInput"
            :rows="3"
            placeholder="GPA 3.8/4.0&#10;Thesis on distributed caching"
            class="w-full"
            @update:model-value="syncHighlights"
          />
        </UFormField>

        <div class="grid gap-4 sm:grid-cols-2">
          <UFormField name="status" label="Status" required>
            <USelect v-model="state.status" :items="statusItems" class="w-full" />
          </UFormField>

          <UFormField name="sortOrder" label="Sort Order">
            <UInput v-model.number="state.sortOrder" type="number" min="0" class="w-full" />
          </UFormField>
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <UButton type="button" variant="ghost" color="neutral" @click="open = false">Cancel</UButton>
          <UButton type="submit" color="primary" :loading="saving || uploadingLogo">
            {{ item ? 'Save Changes' : 'Create Education' }}
          </UButton>
        </div>
      </UForm>
    </template>
  </UModal>
</template>
