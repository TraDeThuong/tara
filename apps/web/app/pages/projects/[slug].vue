<script setup lang="ts">
import { renderSafeMarkdown } from '~/utils/markdown';

const route = useRoute();
const { getPublicProjectBySlug } = usePortfolio();

const slug = computed(() => String(route.params.slug ?? '').trim());

const { data, error } = await useAsyncData(
  () => `public-project-${slug.value}`,
  () => getPublicProjectBySlug(slug.value),
  {
    watch: [slug],
  },
);

if (error.value || !data.value?.project) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Project not found',
  });
}

const project = computed(() => data.value!.project);
const renderedDescription = computed(() => renderSafeMarkdown(project.value.description));

const sortedGallery = computed(() =>
  [...project.value.gallery].sort((a, b) => a.sortOrder - b.sortOrder),
);

const activeGalleryIndex = ref(0);
watch(
  () => project.value.id,
  () => {
    activeGalleryIndex.value = 0;
  },
);

const activeGalleryItem = computed(() => sortedGallery.value[activeGalleryIndex.value] ?? null);

useSeoMeta({
  title: () => `${project.value.title} — TARA Portfolio`,
  description: () => project.value.summary,
  ogTitle: () => project.value.title,
  ogDescription: () => project.value.summary,
  ogImage: () =>
    project.value.thumbnail?.publicUrl ??
    project.value.videoThumbnail?.publicUrl ??
    undefined,
});
</script>

<template>
  <UiSectionFrame max-width="narrow" spacious>
    <div class="space-y-8">
      <div>
        <UiCrystalButton to="/#projects" variant="glass" size="sm">
          ← Back to Portfolio
        </UiCrystalButton>
      </div>

      <!-- Header -->
      <UiGlassCard variant="crystal" padding="lg">
        <div class="space-y-5">
          <div class="flex flex-wrap items-center gap-2.5">
            <UiStatusBadge v-if="project.featured" label="Featured Project" tone="accent" />
            <span
              v-if="project.role"
              class="rounded-full border border-(--glass-border) bg-(--glass-bg) px-3 py-1 font-mono text-[11px] text-(--ink-secondary)"
            >
              {{ project.role }}
            </span>
            <span class="font-mono text-[11px] text-(--ink-muted)">
              /{{ project.slug }}
            </span>
          </div>

          <h1 class="font-display text-3xl font-extrabold tracking-tight text-(--ink-primary) sm:text-4xl">
            {{ project.title }}
          </h1>

          <p class="text-base leading-relaxed text-(--ink-secondary)">
            {{ project.summary }}
          </p>

          <PublicProjectsFactGrid :project="project" layout="wide" />

          <div v-if="project.techStack.length > 0" class="flex flex-wrap gap-2">
            <span
              v-for="tech in project.techStack"
              :key="tech"
              class="rounded-xl border border-(--glass-border) bg-(--surface-subtle)/70 px-3 py-1 font-mono text-xs text-(--ink-primary)"
            >
              {{ tech }}
            </span>
          </div>

          <div
            v-if="project.liveUrl || project.repoUrl"
            class="flex flex-wrap items-center gap-3 border-t border-(--glass-border) pt-4"
          >
            <UiCrystalButton
              v-if="project.liveUrl"
              :href="project.liveUrl"
              external
              variant="primary"
              size="md"
            >
              Open Live Demo ↗
            </UiCrystalButton>
            <UiCrystalButton
              v-if="project.repoUrl"
              :href="project.repoUrl"
              external
              variant="glass"
              size="md"
            >
              View Source Repo ↗
            </UiCrystalButton>
          </div>

          <PublicProjectsDemoAccess v-if="project.demoAccessNote" :note="project.demoAccessNote" />
        </div>
      </UiGlassCard>

      <!-- Cover Thumbnail (when no video replaces visual top or as primary hero visual) -->
      <UiGlassCard v-if="project.thumbnail?.publicUrl" variant="hud" padding="sm">
        <div class="overflow-hidden rounded-2xl border border-(--glass-border)">
          <img
            :src="project.thumbnail.publicUrl"
            :alt="project.title"
            class="aspect-video w-full object-cover"
          />
        </div>
      </UiGlassCard>

      <!-- Conditional Video Demo Player -->
      <PublicProjectVideoPlayer
        v-if="project.videoUrl"
        :title="project.title"
        :video-url="project.videoUrl"
        :video-thumbnail="project.videoThumbnail"
      />

      <!-- Personal contributions -->
      <UiGlassCard v-if="project.contributions.length > 0" variant="crystal" padding="lg">
        <div class="space-y-4">
          <p class="font-mono text-xs uppercase tracking-[0.18em] text-(--accent-primary)">
            My Contributions
          </p>
          <PublicProjectsContributions :items="project.contributions" />
        </div>
      </UiGlassCard>

      <!-- Markdown Case Study Write-up -->
      <UiGlassCard variant="crystal" padding="lg">
        <div class="space-y-4">
          <p class="font-mono text-xs uppercase tracking-[0.18em] text-(--accent-primary)">
            Case Study // Architecture &amp; Implementation
          </p>
          <div class="tara-prose" v-html="renderedDescription" />
        </div>
      </UiGlassCard>

      <!-- Ordered Gallery Viewer -->
      <UiGlassCard v-if="sortedGallery.length > 0" variant="hud" padding="lg">
        <div class="space-y-4">
          <div class="flex items-center justify-between">
            <p class="font-mono text-xs uppercase tracking-[0.18em] text-(--accent-primary)">
              Visual Gallery ({{ activeGalleryIndex + 1 }} / {{ sortedGallery.length }})
            </p>
          </div>

          <div
            v-if="activeGalleryItem"
            class="overflow-hidden rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/60"
          >
            <img
              :src="activeGalleryItem.mediaAsset.publicUrl"
              :alt="activeGalleryItem.caption || project.title"
              class="aspect-video w-full object-contain"
            />
            <p
              v-if="activeGalleryItem.caption"
              class="border-t border-(--glass-border) px-4 py-2.5 text-xs text-(--ink-secondary)"
            >
              {{ activeGalleryItem.caption }}
            </p>
          </div>

          <div
            v-if="sortedGallery.length > 1"
            class="grid grid-cols-3 gap-3 sm:grid-cols-5"
          >
            <button
              v-for="(item, idx) in sortedGallery"
              :key="item.id"
              type="button"
              class="cursor-pointer overflow-hidden rounded-xl border transition-all"
              :class="
                idx === activeGalleryIndex
                  ? 'border-(--accent-primary) ring-2 ring-(--accent-primary)/30'
                  : 'border-(--glass-border) opacity-70 hover:opacity-100'
              "
              @click="activeGalleryIndex = idx"
            >
              <img
                :src="item.mediaAsset.publicUrl"
                :alt="item.caption || `${project.title} screenshot ${idx + 1}`"
                class="aspect-video w-full object-cover"
              />
            </button>
          </div>
        </div>
      </UiGlassCard>
    </div>
  </UiSectionFrame>
</template>
