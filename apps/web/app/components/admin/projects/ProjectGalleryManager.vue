<script setup lang="ts">
import type { ProjectGalleryInputItem, ProjectMediaItemDto } from '@tara/contracts';
import { validateMediaFile } from '~/composables/useMediaUpload';

interface GalleryDraftItem {
  key: string;
  mediaAssetId: string | null;
  url: string;
  caption: string;
  pendingFile?: File;
}

const props = withDefaults(
  defineProps<{
    initialItems?: ProjectMediaItemDto[];
    disabled?: boolean;
  }>(),
  {
    initialItems: () => [],
    disabled: false,
  },
);

const { uploadFileToR2 } = useMediaUpload();

const inputRef = ref<HTMLInputElement | null>(null);
const items = ref<GalleryDraftItem[]>([]);
const errorMessage = ref<string | null>(null);
const uploading = ref(false);

function revokePendingUrls(list: GalleryDraftItem[]) {
  for (const item of list) {
    if (item.pendingFile && item.url.startsWith('blob:')) {
      URL.revokeObjectURL(item.url);
    }
  }
}

function resetFromGallery(gallery: ProjectMediaItemDto[] = []) {
  revokePendingUrls(items.value);
  errorMessage.value = null;
  items.value = [...gallery]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((item) => ({
      key: item.id || item.mediaAssetId,
      mediaAssetId: item.mediaAssetId,
      url: item.mediaAsset.publicUrl,
      caption: item.caption ?? '',
    }));
}

watch(
  () => props.initialItems,
  (next) => {
    resetFromGallery(next ?? []);
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  revokePendingUrls(items.value);
});

function triggerPick() {
  if (props.disabled || uploading.value) {
    return;
  }
  inputRef.value?.click();
}

function onFilesSelected(event: Event) {
  const target = event.target as HTMLInputElement;
  const files = Array.from(target.files ?? []);
  if (files.length === 0) {
    return;
  }

  const errors: string[] = [];
  for (const file of files) {
    const err = validateMediaFile(file);
    if (err) {
      errors.push(`${file.name}: ${err}`);
      continue;
    }
    items.value.push({
      key: `pending-${crypto.randomUUID()}`,
      mediaAssetId: null,
      url: URL.createObjectURL(file),
      caption: '',
      pendingFile: file,
    });
  }

  errorMessage.value = errors.length > 0 ? errors.join(' ') : null;
  target.value = '';
}

function moveItem(index: number, delta: -1 | 1) {
  const targetIndex = index + delta;
  if (targetIndex < 0 || targetIndex >= items.value.length) {
    return;
  }
  const copy = [...items.value];
  const [moved] = copy.splice(index, 1);
  if (!moved) {
    return;
  }
  copy.splice(targetIndex, 0, moved);
  items.value = copy;
}

function removeItem(index: number) {
  const item = items.value[index];
  if (!item) {
    return;
  }
  if (item.pendingFile && item.url.startsWith('blob:')) {
    URL.revokeObjectURL(item.url);
  }
  items.value.splice(index, 1);
}

/**
 * Upload all pending gallery files to Cloudflare R2 and return the ordered
 * `ProjectGalleryItemInput[]` ready for Create/Update Project payloads.
 */
async function commitUploads(): Promise<ProjectGalleryInputItem[]> {
  uploading.value = true;
  errorMessage.value = null;
  try {
    const output: ProjectGalleryInputItem[] = [];
    for (let i = 0; i < items.value.length; i++) {
      const item = items.value[i]!;
      if (item.pendingFile && !item.mediaAssetId) {
        const uploaded = await uploadFileToR2(item.pendingFile, 'PROJECT_GALLERY');
        if (item.url.startsWith('blob:')) {
          URL.revokeObjectURL(item.url);
        }
        item.mediaAssetId = uploaded.assetId;
        item.url = uploaded.publicUrl;
        delete item.pendingFile;
      }
      if (item.mediaAssetId) {
        const trimmedCaption = item.caption.trim();
        output.push({
          mediaAssetId: item.mediaAssetId,
          caption: trimmedCaption.length > 0 ? trimmedCaption : null,
          sortOrder: i,
        });
      }
    }
    return output;
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : 'Failed to upload gallery images.';
    throw err;
  } finally {
    uploading.value = false;
  }
}

defineExpose({
  commitUploads,
  resetFromGallery,
});
</script>

<template>
  <div class="space-y-3">
    <div class="flex items-center justify-between gap-2">
      <div>
        <p class="text-sm font-medium text-slate-700 dark:text-slate-200">
          Project Gallery ({{ items.length }})
        </p>
        <p class="text-xs text-slate-500 dark:text-slate-400">
          Add screenshots or architecture diagrams. Pending files upload on Save.
        </p>
      </div>
      <UButton
        type="button"
        size="xs"
        color="neutral"
        variant="outline"
        icon="i-lucide-images"
        :disabled="disabled || uploading"
        @click="triggerPick"
      >
        Add Images
      </UButton>
    </div>

    <input
      ref="inputRef"
      type="file"
      multiple
      accept="image/jpeg,image/png,image/webp"
      class="sr-only"
      @change="onFilesSelected"
    />

    <p v-if="errorMessage" class="text-xs text-rose-500 dark:text-rose-400">
      {{ errorMessage }}
    </p>

    <div
      v-if="items.length === 0"
      class="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-400 dark:border-white/10 dark:text-slate-500"
    >
      No gallery images yet. Click “Add Images” to select screenshots.
    </div>

    <div v-else class="grid gap-3 sm:grid-cols-2">
      <div
        v-for="(item, index) in items"
        :key="item.key"
        class="rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 dark:border-white/10 dark:bg-slate-900/50"
      >
        <div class="relative aspect-video overflow-hidden rounded-lg bg-slate-900/10">
          <img
            :src="item.url"
            :alt="item.caption || `Gallery image ${index + 1}`"
            class="h-full w-full object-cover"
          />
          <span
            class="absolute top-1.5 left-1.5 rounded bg-slate-950/70 px-1.5 py-0.5 font-mono text-[10px] text-white"
          >
            #{{ index + 1 }}
          </span>
          <span
            v-if="item.pendingFile"
            class="absolute top-1.5 right-1.5 rounded bg-sky-600/90 px-1.5 py-0.5 font-mono text-[10px] text-white"
          >
            Pending
          </span>
        </div>

        <div class="mt-2 flex items-center gap-1.5">
          <UInput
            v-model="item.caption"
            size="xs"
            placeholder="Optional caption…"
            class="flex-1"
            :disabled="disabled || uploading"
          />
          <UButton
            type="button"
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-lucide-arrow-left"
            :disabled="disabled || uploading || index === 0"
            @click="moveItem(index, -1)"
          />
          <UButton
            type="button"
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-lucide-arrow-right"
            :disabled="disabled || uploading || index === items.length - 1"
            @click="moveItem(index, 1)"
          />
          <UButton
            type="button"
            size="xs"
            color="error"
            variant="ghost"
            icon="i-lucide-trash-2"
            :disabled="disabled || uploading"
            @click="removeItem(index)"
          />
        </div>
      </div>
    </div>
  </div>
</template>
