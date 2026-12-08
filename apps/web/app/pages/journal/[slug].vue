<script setup lang="ts">
import { formatFullDate } from '~/utils/format';
import { renderSafeMarkdown } from '~/utils/markdown';

const route = useRoute();
const { getPublicJournalPostBySlug } = useJournal();

const slug = computed(() => String(route.params.slug ?? '').trim());

const { data, error } = await useAsyncData(
  () => `public-journal-post-${slug.value}`,
  () => getPublicJournalPostBySlug(slug.value),
  {
    watch: [slug],
  },
);

if (error.value || !data.value?.post) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Journal article not found',
  });
}

const post = computed(() => data.value!.post);
const nextPost = computed(() => data.value?.nextPost ?? null);
const renderedContent = computed(() => renderSafeMarkdown(post.value.content));

useSeoMeta({
  title: () => `${post.value.title} — TARA Journal`,
  description: () => post.value.excerpt,
  ogTitle: () => post.value.title,
  ogDescription: () => post.value.excerpt,
  ogImage: () => post.value.coverImage?.publicUrl ?? undefined,
});
</script>

<template>
  <UiSectionFrame max-width="narrow" spacious>
    <div class="space-y-8">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <UiCrystalButton to="/journal" variant="glass" size="sm">
          ← Back to Journal
        </UiCrystalButton>
        <span class="font-mono text-xs text-(--ink-muted)">
          /journal/{{ post.slug }}
        </span>
      </div>

      <!-- Article Header -->
      <UiGlassCard variant="crystal" padding="lg">
        <div class="space-y-4">
          <div class="flex flex-wrap items-center gap-2.5">
            <UiStatusBadge v-if="post.featured" label="Featured" tone="accent" />
            <span
              class="rounded-full border border-(--glass-border-accent)/60 bg-(--accent-primary)/10 px-3 py-0.5 font-mono text-[11px] font-medium text-(--accent-primary)"
            >
              {{ post.category }}
            </span>
            <span class="font-mono text-xs text-(--ink-muted)">
              {{ formatFullDate(post.publishedAt ?? post.createdAt) }}
            </span>
            <span class="font-mono text-xs text-(--ink-muted)">
              {{ post.readingTimeMinutes }} min read
            </span>
          </div>

          <h1 class="font-display text-3xl font-extrabold tracking-tight text-balance text-(--ink-primary) sm:text-4xl">
            {{ post.title }}
          </h1>

          <p class="text-base leading-relaxed text-(--ink-secondary)">
            {{ post.excerpt }}
          </p>
        </div>
      </UiGlassCard>

      <!-- Optional Cover Image -->
      <UiGlassCard v-if="post.coverImage?.publicUrl" variant="hud" padding="sm">
        <div class="overflow-hidden rounded-2xl border border-(--glass-border)">
          <img
            :src="post.coverImage.publicUrl"
            :alt="post.title"
            class="aspect-video w-full object-cover"
          />
        </div>
      </UiGlassCard>

      <!-- Focused Markdown Reader -->
      <UiGlassCard variant="crystal" padding="lg">
        <article class="tara-prose max-w-none" v-html="renderedContent" />
      </UiGlassCard>

      <!-- Footer Navigation & Next Post -->
      <div class="grid gap-4 sm:grid-cols-12">
        <div class="sm:col-span-4">
          <UiGlassCard variant="wire" padding="md" class="flex h-full items-center">
            <UiCrystalButton to="/journal#articles" variant="glass" size="sm" class="w-full justify-center">
              ← All Articles
            </UiCrystalButton>
          </UiGlassCard>
        </div>

        <div v-if="nextPost" class="sm:col-span-8">
          <NuxtLink :to="`/journal/${nextPost.slug}`" class="group block h-full">
            <UiGlassCard variant="hud" padding="md" interactive class="h-full">
              <div class="flex items-center justify-between gap-4">
                <div class="min-w-0 space-y-1">
                  <p class="font-mono text-[11px] uppercase tracking-[0.16em] text-(--accent-primary)">
                    Next in Journal
                  </p>
                  <p class="truncate font-display text-base font-bold text-(--ink-primary) group-hover:text-(--accent-primary)">
                    {{ nextPost.title }}
                  </p>
                </div>
                <span class="shrink-0 font-mono text-sm text-(--accent-primary) transition-transform duration-200 group-hover:translate-x-1">
                  ↗
                </span>
              </div>
            </UiGlassCard>
          </NuxtLink>
        </div>
      </div>
    </div>
  </UiSectionFrame>
</template>
