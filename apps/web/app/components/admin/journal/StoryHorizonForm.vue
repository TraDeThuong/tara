<script setup lang="ts">
import {
  UpdateJournalProfileBodySchema,
  type JournalHorizonNode,
  type JournalPostDetailDto,
  type JournalProfileDto,
  type JournalValueItem,
  type UpdateJournalProfileBody,
} from '@tara/contracts';
import { ApiClientError } from '~/types/api';
import { parseLineList } from '~/utils/format';

const props = defineProps<{
  profile: JournalProfileDto | null;
  posts: JournalPostDetailDto[];
  loading?: boolean;
}>();

const emit = defineEmits<{
  saved: [profile: JournalProfileDto];
}>();

const toast = useAppToast();
const journal = useJournal();

const NONE_POST_VALUE = '__NONE__';

function defaultValues(): JournalValueItem[] {
  return [
    {
      code: '01 / CLARITY',
      title: 'Architecture Before Hype',
      description: 'Clear system boundaries and reliable primitives over premature complexity.',
      postId: null,
    },
  ];
}

function defaultHorizons(): JournalHorizonNode[] {
  return [
    {
      phase: 'NOW',
      title: 'Core Full-Stack Craft',
      summary: 'Deepening production TypeScript, PostgreSQL, and SSR engineering.',
      focusAreas: ['System Design', 'PostgreSQL', 'TypeScript'],
    },
    {
      phase: 'NEXT · 1–2 YRS',
      title: 'Grounded AI Engineering',
      summary: 'Shipping evidence-mapped LLM workflows with measurable quality gates.',
      focusAreas: ['LLM Pipelines', 'Evaluation Gates'],
    },
  ];
}

const state = reactive<UpdateJournalProfileBody>({
  headline: '',
  subheadline: null,
  storyMarkdown: '',
  values: defaultValues(),
  futureMarkdown: '',
  horizons: defaultHorizons(),
  isPublished: true,
});

const saving = ref(false);
const errorMessage = ref<string | null>(null);

function syncFromProfile(profile: JournalProfileDto | null) {
  state.headline = profile?.headline ?? '';
  state.subheadline = profile?.subheadline ?? null;
  state.storyMarkdown = profile?.storyMarkdown ?? '';
  state.values =
    profile && profile.values.length > 0
      ? profile.values.map((item) => ({
          code: item.code,
          title: item.title,
          description: item.description,
          postId: item.postId ?? null,
        }))
      : defaultValues();
  state.futureMarkdown = profile?.futureMarkdown ?? '';
  state.horizons =
    profile && profile.horizons.length >= 2
      ? profile.horizons.map((node) => ({
          ...node,
          focusAreas: [...node.focusAreas],
        }))
      : defaultHorizons();
  state.isPublished = profile?.isPublished ?? true;
}

watch(
  () => props.profile,
  (next) => {
    syncFromProfile(next);
  },
  { immediate: true },
);

const subheadlineInput = computed({
  get: () => state.subheadline ?? '',
  set: (val: string) => {
    state.subheadline = val.trim() ? val : null;
  },
});

const postById = computed(() => new Map(props.posts.map((post) => [post.id, post])));

const linkedPostOptions = computed(() => {
  const sorted = [...props.posts].sort((a, b) => {
    if (a.kind !== b.kind) {
      return a.kind === 'PRINCIPLE' ? -1 : 1;
    }
    return 0;
  });
  return [
    { label: 'No linked proof article (static card)', value: NONE_POST_VALUE },
    ...sorted.map((post) => ({
      label: `[${post.kind === 'PRINCIPLE' ? 'Principle' : 'Article'}] ${post.title}${post.status === 'DRAFT' ? ' (Draft)' : ''}`,
      value: post.id,
    })),
  ];
});

function getLinkedPostSelectValue(postId: string | null | undefined): string {
  return postId && postById.value.has(postId) ? postId : NONE_POST_VALUE;
}

function setLinkedPostSelectValue(index: number, value: string) {
  const item = state.values[index];
  if (!item) return;
  item.postId = value === NONE_POST_VALUE ? null : value;
}

function addValueItem() {
  if (state.values.length >= 6) return;
  const nextNum = String(state.values.length + 1).padStart(2, '0');
  state.values.push({
    code: `${nextNum} / PRINCIPLE`,
    title: '',
    description: '',
    postId: null,
  });
}

function removeValueItem(index: number) {
  if (state.values.length <= 1) return;
  state.values.splice(index, 1);
}

function moveValueItem(index: number, delta: -1 | 1) {
  const target = index + delta;
  if (target < 0 || target >= state.values.length) return;
  const current = state.values[index];
  const swapped = state.values[target];
  if (!current || !swapped) return;
  state.values[index] = swapped;
  state.values[target] = current;
}

function addHorizonNode() {
  if (state.horizons.length >= 5) return;
  state.horizons.push({
    phase: `STAGE 0${state.horizons.length + 1}`,
    title: '',
    summary: '',
    focusAreas: ['Key Focus'],
  });
}

function removeHorizonNode(index: number) {
  if (state.horizons.length <= 2) return;
  state.horizons.splice(index, 1);
}

function moveHorizonNode(index: number, delta: -1 | 1) {
  const target = index + delta;
  if (target < 0 || target >= state.horizons.length) return;
  const current = state.horizons[index];
  const swapped = state.horizons[target];
  if (!current || !swapped) return;
  state.horizons[index] = swapped;
  state.horizons[target] = current;
}

function getFocusAreasText(node: JournalHorizonNode): string {
  return node.focusAreas.join('\n');
}

function setFocusAreasText(index: number, raw: string) {
  const node = state.horizons[index];
  if (!node) return;
  node.focusAreas = parseLineList(raw).slice(0, 6);
}

async function handleSubmit() {
  if (saving.value) return;
  saving.value = true;
  errorMessage.value = null;

  const payload: UpdateJournalProfileBody = {
    headline: state.headline.trim(),
    subheadline: state.subheadline?.trim() || null,
    storyMarkdown: state.storyMarkdown.trim(),
    values: state.values.map((item) => ({
      code: item.code.trim(),
      title: item.title.trim(),
      description: item.description.trim(),
      postId: item.postId ?? null,
    })),
    futureMarkdown: state.futureMarkdown.trim(),
    horizons: state.horizons.map((node) => ({
      phase: node.phase.trim(),
      title: node.title.trim(),
      summary: node.summary.trim(),
      focusAreas: node.focusAreas.map((area) => area.trim()).filter(Boolean),
    })),
    isPublished: state.isPublished,
  };

  try {
    const saved = await journal.updateAdminJournalProfile(payload);
    toast.success('Journal showcase saved', 'Public /journal cache has been updated.');
    emit('saved', saved);
  } catch (err) {
    errorMessage.value =
      err instanceof ApiClientError ? err.message : 'Unable to save Journal showcase.';
    toast.fromError(err, 'Save failed', 'Could not update Personal Story & Horizon.');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <UiGlassCard variant="crystal" padding="lg">
    <UiLoading v-if="loading && !profile" variant="section" label="Loading Journal showcase..." />

    <UForm
      v-else
      :schema="UpdateJournalProfileBodySchema"
      :state="state"
      class="space-y-8"
      @submit="handleSubmit"
    >
      <UAlert
        v-if="errorMessage"
        color="error"
        variant="soft"
        icon="i-lucide-alert-circle"
        :description="errorMessage"
      />

      <!-- Section 1: Visibility & Personal Story -->
      <section class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-4 border-b border-(--glass-border) pb-4">
          <div>
            <p class="font-mono text-xs uppercase tracking-[0.16em] text-(--accent-primary)">
              01 · Identity &amp; Personal Story
            </p>
            <p class="mt-1 text-xs text-(--ink-muted)">
              Controls the fixed top showcase on <span class="font-mono">/journal</span>.
            </p>
          </div>

          <div class="flex items-center gap-3">
            <USwitch v-model="state.isPublished" label="Published on /journal" />
            <UButton
              v-if="state.isPublished"
              to="/journal"
              target="_blank"
              size="xs"
              variant="outline"
              color="neutral"
              icon="i-lucide-external-link"
            >
              Preview /journal
            </UButton>
          </div>
        </div>

        <div class="grid gap-4 md:grid-cols-2">
          <UFormField name="headline" label="Showcase Headline" required>
            <UInput
              v-model="state.headline"
              placeholder="Behind the Systems I Build"
              class="w-full"
            />
          </UFormField>

          <UFormField name="subheadline" label="Subheadline (optional)">
            <UInput
              v-model="subheadlineInput"
              placeholder="A candid look at how I think about software craft..."
              class="w-full"
            />
          </UFormField>
        </div>

        <UFormField
          name="storyMarkdown"
          label="Personal Narrative (Markdown)"
          hint="Share who you are, how you got into engineering, and what motivates your work."
          required
        >
          <AdminProjectsMarkdownEditor
            v-model="state.storyMarkdown"
            :rows="8"
            placeholder="Write your personal introduction in English Markdown..."
          />
        </UFormField>
      </section>

      <USeparator />

      <!-- Section 2: Core Principles / Bento Cards -->
      <section class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p class="font-mono text-xs uppercase tracking-[0.16em] text-(--accent-primary)">
              02 · Operating Principles ({{ state.values.length }} / 6)
            </p>
            <p class="mt-1 text-xs text-(--ink-muted)">
              Rendered as interactive Bento glass cards beside your personal story.
            </p>
          </div>

          <UButton
            type="button"
            size="xs"
            variant="soft"
            color="primary"
            icon="i-lucide-plus"
            :disabled="state.values.length >= 6"
            @click="addValueItem"
          >
            Add Principle
          </UButton>
        </div>

        <div class="grid gap-4 md:grid-cols-2">
          <div
            v-for="(item, idx) in state.values"
            :key="`val-${idx}`"
            class="space-y-3 rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/45 p-4"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="font-mono text-xs font-semibold text-(--ink-muted)">
                Card #{{ idx + 1 }}
              </span>
              <div class="flex items-center gap-1">
                <UButton
                  type="button"
                  size="xs"
                  variant="ghost"
                  color="neutral"
                  icon="i-lucide-arrow-up"
                  :disabled="idx === 0"
                  aria-label="Move card up"
                  @click="moveValueItem(idx, -1)"
                />
                <UButton
                  type="button"
                  size="xs"
                  variant="ghost"
                  color="neutral"
                  icon="i-lucide-arrow-down"
                  :disabled="idx === state.values.length - 1"
                  aria-label="Move card down"
                  @click="moveValueItem(idx, 1)"
                />
                <UButton
                  type="button"
                  size="xs"
                  variant="ghost"
                  color="error"
                  icon="i-lucide-trash-2"
                  :disabled="state.values.length <= 1"
                  aria-label="Remove principle card"
                  @click="removeValueItem(idx)"
                />
              </div>
            </div>

            <div class="grid gap-3 sm:grid-cols-3">
              <UFormField :name="`values.${idx}.code`" label="Code" required>
                <UInput v-model="item.code" placeholder="01 / CLARITY" class="w-full font-mono text-xs" />
              </UFormField>
              <UFormField :name="`values.${idx}.title`" label="Title" required class="sm:col-span-2">
                <UInput v-model="item.title" placeholder="Architecture Before Hype" class="w-full" />
              </UFormField>
            </div>

            <UFormField :name="`values.${idx}.description`" label="Description" required>
              <UTextarea v-model="item.description" :rows="3" class="w-full" />
            </UFormField>

            <UFormField
              :name="`values.${idx}.postId`"
              label="Linked Proof Article (optional)"
              hint="Clicking this principle card on /journal opens the linked proof post."
            >
              <USelect
                :model-value="getLinkedPostSelectValue(item.postId)"
                :items="linkedPostOptions"
                class="w-full"
                @update:model-value="setLinkedPostSelectValue(idx, String($event ?? NONE_POST_VALUE))"
              />

              <template v-if="item.postId && postById.get(item.postId)">
                <p
                  v-if="postById.get(item.postId)!.status === 'DRAFT'"
                  class="mt-1.5 text-[11px] text-amber-500"
                >
                  Linked post is Draft — this card stays static on /journal until published.
                </p>
                <div
                  v-else
                  class="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-(--ink-muted)"
                >
                  <span>
                    {{ postById.get(item.postId)!.projectEvidenceCount }} projects ·
                    {{ postById.get(item.postId)!.experienceEvidenceCount }} roles attached
                  </span>
                  <NuxtLink
                    :to="`/journal/${postById.get(item.postId)!.slug}`"
                    target="_blank"
                    class="font-mono text-(--accent-primary) hover:underline"
                  >
                    Preview ↗
                  </NuxtLink>
                </div>
              </template>
            </UFormField>
          </div>
        </div>
      </section>

      <USeparator />

      <!-- Section 3: Future Direction & Interactive Trajectory Map -->
      <section class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p class="font-mono text-xs uppercase tracking-[0.16em] text-(--accent-primary)">
              03 · Future Direction &amp; Interactive Trajectory ({{ state.horizons.length }} / 5)
            </p>
            <p class="mt-1 text-xs text-(--ink-muted)">
              Prose narrative paired with the interactive SVG Horizon Trajectory HUD below it.
            </p>
          </div>

          <UButton
            type="button"
            size="xs"
            variant="soft"
            color="primary"
            icon="i-lucide-plus"
            :disabled="state.horizons.length >= 5"
            @click="addHorizonNode"
          >
            Add Stage
          </UButton>
        </div>

        <UFormField
          name="futureMarkdown"
          label="Future Direction Prose (Markdown)"
          hint="Appears directly above the interactive trajectory diagram."
          required
        >
          <AdminProjectsMarkdownEditor
            v-model="state.futureMarkdown"
            :rows="6"
            placeholder="Describe where you want to grow over the next 1–5 years..."
          />
        </UFormField>

        <div class="space-y-4">
          <div
            v-for="(node, idx) in state.horizons"
            :key="`horizon-${idx}`"
            class="space-y-3 rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/45 p-4"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="font-mono text-xs font-semibold text-(--accent-primary)">
                Trajectory Node #{{ idx + 1 }}
              </span>
              <div class="flex items-center gap-1">
                <UButton
                  type="button"
                  size="xs"
                  variant="ghost"
                  color="neutral"
                  icon="i-lucide-arrow-left"
                  :disabled="idx === 0"
                  aria-label="Move stage earlier"
                  @click="moveHorizonNode(idx, -1)"
                />
                <UButton
                  type="button"
                  size="xs"
                  variant="ghost"
                  color="neutral"
                  icon="i-lucide-arrow-right"
                  :disabled="idx === state.horizons.length - 1"
                  aria-label="Move stage later"
                  @click="moveHorizonNode(idx, 1)"
                />
                <UButton
                  type="button"
                  size="xs"
                  variant="ghost"
                  color="error"
                  icon="i-lucide-trash-2"
                  :disabled="state.horizons.length <= 2"
                  aria-label="Remove trajectory stage"
                  @click="removeHorizonNode(idx)"
                />
              </div>
            </div>

            <div class="grid gap-3 sm:grid-cols-3">
              <UFormField :name="`horizons.${idx}.phase`" label="Phase Label" required>
                <UInput v-model="node.phase" placeholder="NOW / NEXT · 1–2 YRS" class="w-full font-mono text-xs" />
              </UFormField>
              <UFormField :name="`horizons.${idx}.title`" label="Stage Title" required class="sm:col-span-2">
                <UInput v-model="node.title" placeholder="Grounded LLM & AI Engineering" class="w-full" />
              </UFormField>
            </div>

            <div class="grid gap-3 md:grid-cols-12">
              <UFormField :name="`horizons.${idx}.summary`" label="Summary" required class="md:col-span-7">
                <UTextarea v-model="node.summary" :rows="3" class="w-full" />
              </UFormField>

              <UFormField
                :name="`horizons.${idx}.focusAreas`"
                label="Focus Chips (1–6 lines)"
                hint="One focus area per line"
                required
                class="md:col-span-5"
              >
                <UTextarea
                  :model-value="getFocusAreasText(node)"
                  :rows="3"
                  class="w-full font-mono text-xs"
                  @update:model-value="setFocusAreasText(idx, String($event ?? ''))"
                />
              </UFormField>
            </div>
          </div>
        </div>
      </section>

      <!-- Save Footer -->
      <div class="flex flex-wrap items-center justify-end gap-3 border-t border-(--glass-border) pt-5">
        <UButton
          type="button"
          variant="ghost"
          color="neutral"
          :disabled="saving"
          @click="syncFromProfile(props.profile)"
        >
          Reset Changes
        </UButton>
        <UButton
          type="submit"
          color="primary"
          icon="i-lucide-save"
          :loading="saving"
          class="wow-cta-primary rounded-xl! px-5! font-semibold"
        >
          Save Showcase
        </UButton>
      </div>
    </UForm>
  </UiGlassCard>
</template>
