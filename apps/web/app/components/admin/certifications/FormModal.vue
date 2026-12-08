<script setup lang="ts">
import {
  ContentStatusValues,
  CreateCertificationBodySchema,
  type CertificationDto,
  type CertificationImportItem,
  type CreateCertificationBody,
} from '@tara/contracts';
import { formatMonthYear, toDateInputValue, toIsoDateOrNull } from '~/utils/format';
import { certificationImportConfig } from '~/utils/portfolio-import';

const props = defineProps<{
  /** Entry being edited; `null` means create mode. */
  item: CertificationDto | null;
  defaultSortOrder: number;
  saving: boolean;
  error: string | null;
  /** Structured-import values applied on top of the create-mode defaults. */
  draft?: Partial<CertificationImportItem> | null;
}>();

const open = defineModel<boolean>('open', { required: true });

const emit = defineEmits<{
  submit: [body: CreateCertificationBody];
}>();

const state = reactive<CreateCertificationBody>({
  name: '',
  issuer: '',
  issueDate: '',
  expiryDate: null,
  credentialId: null,
  credentialUrl: null,
  imageId: null,
  status: 'DRAFT',
  sortOrder: 0,
});

const currentImageUrl = ref<string | null>(null);
const imageFieldRef = ref<{
  commitUpload: () => Promise<string | null>;
  resetPending: () => void;
} | null>(null);
const imagePreviewUrl = ref<string | null>(null);
const uploadingImage = ref(false);
const uploadError = ref<string | null>(null);

const statusItems = ContentStatusValues.map((value) => ({
  label: value === 'PUBLISHED' ? 'Published' : 'Draft',
  value,
}));

// Re-seed the form every time the modal opens.
watch(open, (isOpen) => {
  if (!isOpen) return;
  const item = props.item;
  state.name = item?.name ?? '';
  state.issuer = item?.issuer ?? '';
  state.issueDate = item?.issueDate ?? '';
  state.expiryDate = item?.expiryDate ?? null;
  state.credentialId = item?.credentialId ?? null;
  state.credentialUrl = item?.credentialUrl ?? null;
  state.imageId = item?.imageId ?? null;
  state.status = item?.status ?? 'DRAFT';
  state.sortOrder = item?.sortOrder ?? props.defaultSortOrder;
  currentImageUrl.value = item?.image?.publicUrl ?? null;
  imagePreviewUrl.value = item?.image?.publicUrl ?? null;
  uploadError.value = null;
  imageFieldRef.value?.resetPending();
  importOpen.value = false;
  if (!item && props.draft) applyImport(props.draft);
});

// Structured import (DEC-049): paste YAML/JSON to replace the matching fields.
const importOpen = ref(false);
const importCurrent = computed(() =>
  props.item ? certificationImportConfig.fromSource(state) : null,
);

function applyImport(imported: Partial<CertificationImportItem>) {
  const { issueDate, expiryDate, ...rest } = imported;
  Object.assign(state, rest);
  if (issueDate !== undefined) state.issueDate = toIsoDateOrNull(issueDate) ?? '';
  if (expiryDate !== undefined) state.expiryDate = toIsoDateOrNull(expiryDate);
  importOpen.value = false;
}

const issueDateInput = computed({
  get: () => toDateInputValue(state.issueDate),
  set: (val: string) => {
    state.issueDate = toIsoDateOrNull(val) ?? '';
  },
});

const expiryDateInput = computed({
  get: () => toDateInputValue(state.expiryDate),
  set: (val: string) => {
    state.expiryDate = toIsoDateOrNull(val);
  },
});

const credentialIdInput = computed({
  get: () => state.credentialId ?? '',
  set: (val: string) => {
    state.credentialId = val.trim() ? val : null;
  },
});

const credentialUrlInput = computed({
  get: () => state.credentialUrl ?? '',
  set: (val: string) => {
    state.credentialUrl = val.trim() ? val.trim() : null;
  },
});

const statusBadgeColor = computed<'success' | 'warning'>(() =>
  state.status === 'PUBLISHED' ? 'success' : 'warning',
);

const previewValidity = computed<{
  label: string;
  color: 'error' | 'success' | 'primary';
  icon: string;
}>(() => {
  if (!state.expiryDate) {
    return { label: 'No Expiry', color: 'primary', icon: 'i-lucide-infinity' };
  }
  const time = Date.parse(state.expiryDate);
  if (!Number.isNaN(time) && time < Date.now()) {
    return { label: 'Expired', color: 'error', icon: 'i-lucide-clock-alert' };
  }
  return { label: 'Valid', color: 'success', icon: 'i-lucide-badge-check' };
});

async function handleSubmit() {
  if (props.saving || uploadingImage.value) return;
  uploadError.value = null;
  uploadingImage.value = true;
  try {
    const finalImageId = imageFieldRef.value
      ? await imageFieldRef.value.commitUpload()
      : (state.imageId ?? null);
    state.imageId = finalImageId;

    emit('submit', {
      name: state.name.trim(),
      issuer: state.issuer.trim(),
      issueDate: state.issueDate,
      expiryDate: state.expiryDate ?? null,
      credentialId: state.credentialId?.trim() || null,
      credentialUrl: state.credentialUrl?.trim() || null,
      imageId: finalImageId,
      status: state.status,
      sortOrder: Number(state.sortOrder) || 0,
    });
  } catch (err) {
    uploadError.value =
      err instanceof Error ? err.message : 'Unable to upload certificate image.';
  } finally {
    uploadingImage.value = false;
  }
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
        <!-- Studio Header -->
        <div
          class="flex items-center justify-between border-b border-default bg-elevated/60 px-6 py-4 backdrop-blur-md"
        >
          <div class="flex items-center gap-3">
            <div
              class="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/25"
            >
              <UIcon
                :name="item ? 'i-lucide-sparkles' : 'i-lucide-award'"
                class="size-5"
              />
            </div>
            <div>
              <div class="flex items-center gap-2">
                <h2 class="text-base font-semibold tracking-tight text-highlighted">
                  {{ item ? 'Edit Certification' : 'New Certification' }}
                </h2>
                <UBadge size="xs" variant="subtle" :color="item ? 'primary' : 'neutral'">
                  {{ item ? `ORD #${item.sortOrder}` : 'Credential Studio' }}
                </UBadge>
              </div>
              <p class="text-xs text-muted">
                Document issuer details, verification URLs, and certificate proof media.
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
            :config="certificationImportConfig"
            :current="importCurrent"
            @apply="applyImport"
            @cancel="importOpen = false"
          />
        </div>

        <!-- Split Workspace: Form Editor (Left) + Live Credential Preview (Right) -->
        <div v-show="!importOpen" class="grid flex-1 overflow-y-auto lg:grid-cols-12">
          <!-- LEFT COLUMN: Structured Form -->
          <UForm
            id="certification-form"
            :schema="CreateCertificationBodySchema"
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

            <!-- Section 1: Credential Identity -->
            <section class="space-y-4">
              <div class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                <UIcon name="i-lucide-award" class="size-3.5 text-primary" />
                <span>01. Credential Identity</span>
              </div>

              <UFormField name="name" label="Certification Name" required>
                <UInput
                  v-model="state.name"
                  icon="i-lucide-badge-check"
                  placeholder="e.g. AWS Certified Solutions Architect — Associate"
                  class="w-full"
                />
              </UFormField>

              <UFormField name="issuer" label="Issuing Organization" required>
                <UInput
                  v-model="state.issuer"
                  icon="i-lucide-building-2"
                  placeholder="e.g. Amazon Web Services"
                  class="w-full"
                />
              </UFormField>
            </section>

            <USeparator />

            <!-- Section 2: Validity Window -->
            <section class="space-y-4">
              <div class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                <UIcon name="i-lucide-calendar-range" class="size-3.5 text-primary" />
                <span>02. Validity Window</span>
              </div>

              <div class="grid gap-4 sm:grid-cols-2">
                <UFormField name="issueDate" label="Issue Date" required>
                  <UInput v-model="issueDateInput" type="date" class="w-full" />
                </UFormField>

                <UFormField
                  name="expiryDate"
                  label="Expiry Date (optional)"
                  hint="Leave empty for credentials that never expire"
                >
                  <UInput v-model="expiryDateInput" type="date" class="w-full" />
                </UFormField>
              </div>
            </section>

            <USeparator />

            <!-- Section 3: Verification & Proof Media -->
            <section class="space-y-4">
              <div class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                <UIcon name="i-lucide-shield-check" class="size-3.5 text-primary" />
                <span>03. Verification &amp; Proof Media</span>
              </div>

              <div class="grid gap-4 sm:grid-cols-2">
                <UFormField name="credentialId" label="Credential ID">
                  <UInput
                    v-model="credentialIdInput"
                    icon="i-lucide-hash"
                    placeholder="AWS-SAA-12345"
                    class="w-full"
                  />
                </UFormField>

                <UFormField name="credentialUrl" label="Verification URL">
                  <UInput
                    v-model="credentialUrlInput"
                    icon="i-lucide-external-link"
                    placeholder="https://www.credly.com/badges/..."
                    class="w-full"
                  />
                </UFormField>
              </div>

              <!-- Certificate Proof Image (CERTIFICATION_IMAGE) -->
              <div class="space-y-2">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-medium text-highlighted">
                    Certificate Proof Image <span class="text-muted">(optional)</span>
                  </span>
                  <span class="font-mono text-[10px] tracking-wider text-muted uppercase">
                    CERTIFICATION_IMAGE
                  </span>
                </div>

                <UAlert
                  v-if="uploadError"
                  color="error"
                  variant="soft"
                  :description="uploadError"
                />

                <AdminImageUploadField
                  ref="imageFieldRef"
                  v-model="state.imageId"
                  :initial-url="currentImageUrl"
                  purpose="CERTIFICATION_IMAGE"
                  label="Certificate Proof Image (optional)"
                  aspect-class="aspect-[16/10] w-full"
                  :disabled="saving || uploadingImage"
                  @update:preview-url="imagePreviewUrl = $event"
                />
              </div>
            </section>

            <USeparator />

            <!-- Section 4: Publishing Controls -->
            <section class="space-y-4">
              <div class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                <UIcon name="i-lucide-sliders-horizontal" class="size-3.5 text-primary" />
                <span>04. Publishing Controls</span>
              </div>

              <div class="grid gap-4 sm:grid-cols-2">
                <UFormField name="status" label="Visibility Status" required>
                  <USelect v-model="state.status" :items="statusItems" class="w-full" />
                </UFormField>

                <UFormField name="sortOrder" label="Sort Order">
                  <UInput v-model.number="state.sortOrder" type="number" min="0" class="w-full" />
                </UFormField>
              </div>
            </section>
          </UForm>

          <!-- RIGHT COLUMN: Sticky Live Credential Preview -->
          <aside class="hidden bg-elevated/35 p-6 lg:col-span-5 lg:block">
            <div class="sticky top-6 space-y-4">
              <div class="flex items-center justify-between">
                <span class="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted">
                  LIVE CREDENTIAL PREVIEW
                </span>
                <UBadge :color="statusBadgeColor" variant="soft" size="xs">
                  {{ state.status }}
                </UBadge>
              </div>

              <div class="overflow-hidden rounded-2xl border border-default bg-default shadow-sm">
                <!-- Preview Proof Image Slot -->
                <div class="relative aspect-[16/10] border-b border-default bg-elevated/60">
                  <img
                    v-if="currentImageUrl"
                    :src="currentImageUrl"
                    :alt="`${state.name || 'Certification'} preview`"
                    class="h-full w-full object-cover"
                  />
                  <div
                    v-else
                    class="flex h-full w-full flex-col items-center justify-center px-4 text-center"
                  >
                    <UIcon name="i-lucide-image-plus" class="size-6 text-primary/70" />
                    <p class="mt-1.5 font-mono text-[11px] font-medium text-toned">
                      R2 Media Vault (Step 3.5)
                    </p>
                    <p class="mt-0.5 text-[10px] text-muted">
                      Certificate proof photo slot
                    </p>
                  </div>

                  <div class="absolute top-2.5 left-2.5">
                    <UBadge
                      :color="previewValidity.color"
                      variant="solid"
                      size="xs"
                      :icon="previewValidity.icon"
                    >
                      {{ previewValidity.label }}
                    </UBadge>
                  </div>
                </div>

                <!-- Preview Details -->
                <div class="space-y-3 p-4">
                  <div class="space-y-1">
                    <h3 class="text-base font-bold leading-snug text-highlighted">
                      {{ state.name.trim() || 'Certification Title' }}
                    </h3>
                    <p class="text-sm font-medium text-primary">
                      {{ state.issuer.trim() || 'Issuing Organization' }}
                    </p>
                  </div>

                  <div class="flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted">
                    <span class="inline-flex items-center gap-1 rounded-md bg-elevated px-2 py-1">
                      <UIcon name="i-lucide-calendar" class="size-3 text-primary" />
                      {{
                        state.issueDate
                          ? `Issued ${formatMonthYear(state.issueDate)}`
                          : 'Issue Date'
                      }}
                    </span>
                    <span
                      v-if="state.expiryDate"
                      class="inline-flex items-center gap-1 rounded-md bg-elevated px-2 py-1"
                    >
                      Expires {{ formatMonthYear(state.expiryDate) }}
                    </span>
                  </div>

                  <div
                    v-if="state.credentialId"
                    class="inline-flex max-w-full items-center gap-1.5 rounded-md border border-default bg-elevated/60 px-2.5 py-1 font-mono text-[11px] text-toned"
                  >
                    <UIcon name="i-lucide-hash" class="size-3 shrink-0 text-muted" />
                    <span class="truncate">{{ state.credentialId }}</span>
                  </div>

                  <div class="flex items-center justify-between border-t border-default pt-3 text-xs">
                    <span
                      class="inline-flex items-center gap-1 font-mono text-[11px]"
                      :class="imagePreviewUrl || state.imageId ? 'text-primary' : 'text-muted opacity-60'"
                    >
                      <UIcon name="i-lucide-image" class="size-3.5" />
                      {{ imagePreviewUrl || state.imageId ? 'Photo Attached' : 'No Photo' }}
                    </span>

                    <span
                      class="inline-flex items-center gap-1 font-mono text-[11px]"
                      :class="state.credentialUrl ? 'text-primary' : 'text-muted opacity-50'"
                    >
                      Verify Credential ↗
                    </span>
                  </div>
                </div>
              </div>

              <!-- Recruiter Transparency Pro-Tip -->
              <div class="rounded-xl border border-default bg-elevated/50 p-3.5 text-xs text-muted">
                <div class="flex items-start gap-2.5">
                  <UIcon name="i-lucide-lightbulb" class="mt-0.5 size-4 shrink-0 text-primary" />
                  <p class="leading-relaxed">
                    Combining a public <span class="font-medium text-toned">Verification URL</span> with
                    an uploaded <span class="font-medium text-toned">certificate screenshot</span> lets
                    recruiters confirm authenticity instantly on your public portfolio.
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
            Sort priority: <strong class="text-toned">#{{ Number(state.sortOrder) || 0 }}</strong>
          </span>

          <div class="ml-auto flex items-center gap-2.5">
            <UButton type="button" variant="ghost" color="neutral" @click="open = false">
              Cancel
            </UButton>
            <UButton
              type="submit"
              form="certification-form"
              color="primary"
              :icon="item ? 'i-lucide-check' : 'i-lucide-plus'"
              :loading="saving"
            >
              {{ item ? 'Save Changes' : 'Create Certification' }}
            </UButton>
          </div>
        </div>
      </div>
    </template>
  </UModal>
</template>
