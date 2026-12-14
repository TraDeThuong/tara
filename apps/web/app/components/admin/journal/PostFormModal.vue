<script setup lang="ts">
import {
  ContentStatusValues,
  CreateJournalPostBodySchema,
  JournalPostKindValues,
  type CreateJournalPostBody,
  type JournalPostDetailDto,
  type JournalPostKind,
  type ProjectDto,
  type WorkExperienceDto,
} from '@tara/contracts';
import { slugify } from '~/utils/format';

const props = withDefaults(
  defineProps<{
    item: JournalPostDetailDto | null;
    saving: boolean;
    error: string | null;
    projects: ProjectDto[];
    experiences: WorkExperienceDto[];
    defaultKind?: JournalPostKind;
  }>(),
  {
    defaultKind: 'ARTICLE',
  },
);

const open = defineModel<boolean>('open', { required: true });

const emit = defineEmits<{
  submit: [body: CreateJournalPostBody];
}>();

const CATEGORY_PRESETS = ['Engineering', 'Principles', 'Career', 'Learning', 'Life'];

const state = reactive<CreateJournalPostBody>({
  kind: 'ARTICLE',
  title: '',
  slug: '',
  excerpt: '',
  content: '',
  category: 'Engineering',
  coverImageId: null,
  featured: false,
  status: 'DRAFT',
  projectEvidences: [],
  experienceEvidences: [],
});

const slugTouched = ref(false);
const currentCoverUrl = ref<string | null>(null);
const uploadError = ref<string | null>(null);
const uploadingImage = ref(false);

const coverFieldRef = ref<{
  commitUpload: () => Promise<string | null>;
  resetPending: () => void;
} | null>(null);

const statusItems = ContentStatusValues.map((value) => ({
  label: value === 'PUBLISHED' ? 'Published' : 'Draft',
  value,
}));

const kindItems = JournalPostKindValues.map((value) => ({
  label:
    value === 'PRINCIPLE'
      ? 'Principle Proof (hidden from Articles feed)'
      : 'Article / Essay (shown in Articles feed)',
  value,
}));

watch(open, (isOpen) => {
  if (!isOpen) return;
  const item = props.item;
  const initialKind: JournalPostKind = item?.kind ?? props.defaultKind ?? 'ARTICLE';
  state.kind = initialKind;
  state.title = item?.title ?? '';
  state.slug = item?.slug ?? '';
  state.excerpt = item?.excerpt ?? '';
  state.content = item?.content ?? '';
  state.category = item?.category ?? (initialKind === 'PRINCIPLE' ? 'Principles' : 'Engineering');
  state.coverImageId = item?.coverImageId ?? null;
  state.featured = item?.featured ?? false;
  state.status = item?.status ?? 'DRAFT';
  state.projectEvidences = item
    ? item.projectEvidences.map((ev) => ({
        id: ev.projectId,
        note: ev.note ?? '',
      }))
    : [];
  state.experienceEvidences = item
    ? item.experienceEvidences.map((ev) => ({
        id: ev.workExperienceId,
        note: ev.note ?? '',
      }))
    : [];
  slugTouched.value = Boolean(item);
  currentCoverUrl.value = item?.coverImage?.publicUrl ?? null;
  uploadError.value = null;
  coverFieldRef.value?.resetPending();
});

watch(
  () => state.kind,
  (nextKind) => {
    if (props.item) return;
    if (nextKind === 'PRINCIPLE' && state.category === 'Engineering') {
      state.category = 'Principles';
    } else if (nextKind === 'ARTICLE' && state.category === 'Principles') {
      state.category = 'Engineering';
    }
  },
);

watch(
  () => state.title,
  (nextTitle) => {
    if (!props.item && !slugTouched.value) {
      state.slug = slugify(nextTitle);
    }
  },
);

function regenerateSlug() {
  slugTouched.value = false;
  state.slug = slugify(state.title);
}

async function handleSubmit() {
  if (props.saving || uploadingImage.value) return;
  uploadError.value = null;
  uploadingImage.value = true;
  try {
    const finalCoverId = coverFieldRef.value
      ? await coverFieldRef.value.commitUpload()
      : (state.coverImageId ?? null);
    state.coverImageId = finalCoverId;

    emit('submit', {
      kind: state.kind,
      title: state.title.trim(),
      slug: state.slug.trim(),
      excerpt: state.excerpt.trim(),
      content: state.content.trim(),
      category: state.category.trim(),
      coverImageId: finalCoverId,
      featured: state.featured,
      status: state.status,
      projectEvidences: state.projectEvidences.map((ev) => ({
        id: ev.id,
        note: ev.note?.trim() ? ev.note.trim() : null,
      })),
      experienceEvidences: state.experienceEvidences.map((ev) => ({
        id: ev.id,
        note: ev.note?.trim() ? ev.note.trim() : null,
      })),
    });
  } catch (err) {
    uploadError.value =
      err instanceof Error ? err.message : 'Unable to upload journal cover image.';
  } finally {
    uploadingImage.value = false;
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    :ui="{
      content: 'sm:max-w-4xl overflow-hidden ring-1 ring-default shadow-2xl',
      body: 'p-0 sm:p-0',
      header: 'hidden',
    }"
  >
    <template #body>
      <div class="flex max-h-[90vh] flex-col bg-default">
        <div
          class="flex items-center justify-between border-b border-default bg-elevated/60 px-6 py-4 backdrop-blur-md"
        >
          <div class="flex items-center gap-3">
            <div
              class="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/25"
            >
              <UIcon :name="item ? 'i-lucide-file-pen-line' : 'i-lucide-book-plus'" class="size-5" />
            </div>
            <div>
              <h2 class="text-base font-semibold tracking-tight text-highlighted">
                {{
                  item
                    ? 'Edit Journal Entry'
                    : state.kind === 'PRINCIPLE'
                      ? 'New Principle Proof'
                      : 'New Journal Article'
                }}
              </h2>
              <p class="text-xs text-muted">
                Write streamlined English Markdown backed by verified projects and work experiences.
              </p>
            </div>
          </div>

          <UButton
            icon="i-lucide-x"
            color="neutral"
            variant="ghost"
            size="sm"
            aria-label="Close modal"
            @click="open = false"
          />
        </div>

        <UForm
          id="journal-post-form"
          :schema="CreateJournalPostBodySchema"
          :state="state"
          class="flex-1 space-y-5 overflow-y-auto p-6"
          @submit="handleSubmit"
        >
          <UAlert
            v-if="error || uploadError"
            color="error"
            variant="soft"
            icon="i-lucide-alert-circle"
            :description="error || uploadError || ''"
          />

          <UFormField
            name="kind"
            label="Entry Type"
            hint="Principle Proofs back your Operating Principles cards without appearing in the public Articles feed."
            required
          >
            <USelect v-model="state.kind" :items="kindItems" class="w-full" />
          </UFormField>

          <div class="grid gap-4 md:grid-cols-2">
            <UFormField name="title" label="Article Title" required>
              <UInput
                v-model="state.title"
                placeholder="Why I Built TARA as a Modular Monolith"
                class="w-full"
              />
            </UFormField>

            <UFormField name="slug" label="URL Slug" required>
              <div class="flex items-center gap-2">
                <UInput
                  v-model="state.slug"
                  placeholder="why-i-built-tara-as-a-modular-monolith"
                  class="w-full font-mono text-xs"
                  @update:model-value="slugTouched = true"
                />
                <UButton
                  type="button"
                  size="xs"
                  variant="outline"
                  color="neutral"
                  icon="i-lucide-wand-sparkles"
                  title="Regenerate slug from title"
                  @click="regenerateSlug"
                />
              </div>
            </UFormField>
          </div>

          <div class="grid gap-4 md:grid-cols-3">
            <UFormField name="category" label="Category" required>
              <div class="space-y-2">
                <UInput v-model="state.category" placeholder="Engineering" class="w-full" />
                <div class="flex flex-wrap gap-1.5">
                  <button
                    v-for="preset in CATEGORY_PRESETS"
                    :key="preset"
                    type="button"
                    class="cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[11px] transition-colors"
                    :class="
                      state.category === preset
                        ? 'border-(--glass-border-accent) bg-(--accent-primary)/15 text-(--accent-primary)'
                        : 'border-(--glass-border) text-(--ink-muted) hover:text-(--ink-primary)'
                    "
                    @click="state.category = preset"
                  >
                    {{ preset }}
                  </button>
                </div>
              </div>
            </UFormField>

            <UFormField name="status" label="Visibility Status" required>
              <USelect v-model="state.status" :items="statusItems" class="w-full" />
            </UFormField>

            <UFormField name="featured" label="Spotlight">
              <div class="flex h-9 items-center">
                <USwitch v-model="state.featured" label="Feature at top of articles" />
              </div>
            </UFormField>
          </div>

          <UFormField
            name="excerpt"
            label="Excerpt"
            hint="Short 1–2 sentence summary shown on /journal cards."
            required
          >
            <UTextarea v-model="state.excerpt" :rows="2" class="w-full" />
          </UFormField>

          <AdminImageUploadField
            ref="coverFieldRef"
            v-model="state.coverImageId"
            :initial-url="currentCoverUrl"
            purpose="JOURNAL_COVER"
            label="Cover Image (optional)"
            hint="Optional JPEG, PNG, or WebP banner up to 5 MB. Uploaded to R2 only when saved."
            aspect-class="aspect-video w-full max-w-md"
          />

          <AdminJournalEvidencePicker
            v-model:project-evidences="state.projectEvidences"
            v-model:experience-evidences="state.experienceEvidences"
            :projects="projects"
            :experiences="experiences"
          />

          <UFormField name="content" label="Article Body (Markdown)" required>
            <AdminProjectsMarkdownEditor
              v-model="state.content"
              :rows="12"
              placeholder="Write your article in English Markdown..."
            />
          </UFormField>
        </UForm>

        <div
          class="flex items-center justify-end gap-2.5 border-t border-default bg-elevated/60 px-6 py-3.5"
        >
          <UButton
            type="button"
            variant="ghost"
            color="neutral"
            :disabled="saving || uploadingImage"
            @click="open = false"
          >
            Cancel
          </UButton>
          <UButton
            type="submit"
            form="journal-post-form"
            color="primary"
            icon="i-lucide-save"
            :loading="saving || uploadingImage"
          >
            {{ item ? 'Save Changes' : state.kind === 'PRINCIPLE' ? 'Create Principle Proof' : 'Create Article' }}
          </UButton>
        </div>
      </div>
    </template>
  </UModal>
</template>
