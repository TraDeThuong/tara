<script setup lang="ts">
import type { MediaPurpose } from '@tara/contracts';
import { validateMediaFile } from '~/composables/useMediaUpload';

const props = withDefaults(
  defineProps<{
    modelValue: string | null | undefined;
    initialUrl?: string | null;
    purpose: MediaPurpose;
    label?: string;
    hint?: string;
    aspectClass?: string;
    /** `contain` keeps logos uncropped; `cover` fills the frame (photos). */
    fit?: 'cover' | 'contain';
    disabled?: boolean;
  }>(),
  {
    initialUrl: null,
    label: 'Image',
    hint: 'JPEG, PNG, or WebP up to 5 MB. Uploaded only when you save.',
    aspectClass: 'aspect-video w-full',
    fit: 'cover',
    disabled: false,
  },
);

const emit = defineEmits<{
  'update:modelValue': [value: string | null];
  'update:previewUrl': [value: string | null];
}>();

const { uploadFileToR2 } = useMediaUpload();

const inputRef = ref<HTMLInputElement | null>(null);
const pendingFile = ref<File | null>(null);
const localPreviewUrl = ref<string | null>(null);
const clearedExisting = ref(false);
const errorMessage = ref<string | null>(null);
const uploading = ref(false);

const displayUrl = computed(() => {
  if (localPreviewUrl.value) {
    return localPreviewUrl.value;
  }
  if (clearedExisting.value || !props.modelValue) {
    return null;
  }
  return props.initialUrl ?? null;
});

function revokeLocalPreview() {
  if (localPreviewUrl.value) {
    URL.revokeObjectURL(localPreviewUrl.value);
    localPreviewUrl.value = null;
  }
}

function resetPending() {
  revokeLocalPreview();
  pendingFile.value = null;
  clearedExisting.value = false;
  errorMessage.value = null;
  if (inputRef.value) {
    inputRef.value.value = '';
  }
}

watch(
  () => [props.modelValue, props.initialUrl],
  ([nextId]) => {
    if (nextId) {
      clearedExisting.value = false;
    }
  },
);

watch(displayUrl, (url) => {
  emit('update:previewUrl', url);
});

onBeforeUnmount(() => {
  revokeLocalPreview();
});

function triggerPick() {
  if (props.disabled || uploading.value) {
    return;
  }
  inputRef.value?.click();
}

function onFileChange(event: Event) {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) {
    return;
  }

  const validationError = validateMediaFile(file);
  if (validationError) {
    errorMessage.value = validationError;
    target.value = '';
    return;
  }

  errorMessage.value = null;
  revokeLocalPreview();
  pendingFile.value = file;
  localPreviewUrl.value = URL.createObjectURL(file);
  clearedExisting.value = false;
}

function removeImage() {
  if (props.disabled || uploading.value) {
    return;
  }
  revokeLocalPreview();
  pendingFile.value = null;
  clearedExisting.value = true;
  errorMessage.value = null;
  if (inputRef.value) {
    inputRef.value.value = '';
  }
  emit('update:modelValue', null);
}

/**
 * Upload any pending local file to Cloudflare R2 and return the final MediaAsset ID.
 * Returns `props.modelValue` unchanged if no new file was picked.
 */
async function commitUpload(): Promise<string | null> {
  if (!pendingFile.value) {
    return clearedExisting.value ? null : (props.modelValue ?? null);
  }

  uploading.value = true;
  errorMessage.value = null;
  try {
    const result = await uploadFileToR2(pendingFile.value, props.purpose);
    emit('update:modelValue', result.assetId);
    revokeLocalPreview();
    pendingFile.value = null;
    clearedExisting.value = false;
    return result.assetId;
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : 'Failed to upload image.';
    throw err;
  } finally {
    uploading.value = false;
  }
}

defineExpose({
  commitUpload,
  resetPending,
  hasPendingFile: computed(() => pendingFile.value !== null),
});
</script>

<template>
  <div class="space-y-2">
    <div class="flex items-center justify-between gap-2">
      <span class="text-sm font-medium text-slate-700 dark:text-slate-200">
        {{ label }}
      </span>
      <span
        v-if="pendingFile"
        class="inline-flex items-center gap-1 rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 font-mono text-[11px] text-sky-600 dark:text-sky-300"
      >
        Pending save
      </span>
    </div>

    <input
      ref="inputRef"
      type="file"
      accept="image/jpeg,image/png,image/webp"
      class="sr-only"
      @change="onFileChange"
    />

    <div
      class="group relative overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/70 transition-colors dark:border-white/10 dark:bg-slate-900/50"
      :class="aspectClass"
    >
      <img
        v-if="displayUrl"
        :src="displayUrl"
        :alt="label"
        class="h-full w-full"
        :class="fit === 'contain' ? 'object-contain p-3' : 'object-cover'"
      />
      <div
        v-else
        class="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center text-slate-400 dark:text-slate-500"
      >
        <UIcon name="i-lucide-image-plus" class="size-7" />
        <span class="text-xs">No image selected</span>
      </div>

      <div
        v-if="uploading"
        class="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/60 text-white backdrop-blur-xs"
      >
        <UIcon name="i-lucide-loader-circle" class="size-6 animate-spin" />
        <span class="text-xs font-medium">Uploading to R2…</span>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <UButton
        type="button"
        size="xs"
        color="neutral"
        variant="outline"
        icon="i-lucide-upload"
        :disabled="disabled || uploading"
        @click="triggerPick"
      >
        {{ displayUrl ? 'Replace Image' : 'Choose Image' }}
      </UButton>
      <UButton
        v-if="displayUrl"
        type="button"
        size="xs"
        color="error"
        variant="ghost"
        icon="i-lucide-trash-2"
        :disabled="disabled || uploading"
        @click="removeImage"
      >
        Remove
      </UButton>
    </div>

    <p v-if="errorMessage" class="text-xs text-rose-500 dark:text-rose-400">
      {{ errorMessage }}
    </p>
    <p v-else-if="hint" class="text-xs text-slate-500 dark:text-slate-400">
      {{ hint }}
    </p>
  </div>
</template>
