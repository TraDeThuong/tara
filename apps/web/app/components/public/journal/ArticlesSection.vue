<script setup lang="ts">
import type { JournalPostSummaryDto } from '@tara/contracts';
import { formatFullDate } from '~/utils/format';

const props = defineProps<{
  posts: JournalPostSummaryDto[];
}>();

const selectedCategory = ref<string>('ALL');

const categories = computed(() => {
  const counts = new Map<string, number>();
  for (const post of props.posts) {
    counts.set(post.category, (counts.get(post.category) ?? 0) + 1);
  }
  return Array.from(counts.entries()).map(([name, count]) => ({ name, count }));
});

const filteredPosts = computed(() => {
  if (selectedCategory.value === 'ALL') {
    return props.posts;
  }
  return props.posts.filter((post) => post.category === selectedCategory.value);
});

const featuredSpotlight = computed(() => {
  if (selectedCategory.value !== 'ALL') {
    return null;
  }
  return filteredPosts.value.find((post) => post.featured) ?? null;
});

const gridPosts = computed(() => {
  const spotlight = featuredSpotlight.value;
  if (!spotlight) {
    return filteredPosts.value;
  }
  return filteredPosts.value.filter((post) => post.id !== spotlight.id);
});
</script>

<template>
  <UiSectionFrame id="articles" spacious>
    <UiSectionHeader
      eyebrow="Written Notes"
      title="Journal &amp; Engineering Notes"
      subtitle="Reflections on architecture trade-offs, teamwork, and lessons learned while building products."
      style-variant="hud-split"
    />

    <UiEmptyState
      v-if="posts.length === 0"
      title="No published articles yet"
      description="New journal essays and engineering reflections will appear here once published."
    />

    <div v-else class="space-y-8">
      <!-- Category Filter Pills -->
      <div v-if="categories.length > 1" class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          class="cursor-pointer rounded-full border px-4 py-1.5 font-mono text-xs transition-all"
          :class="
            selectedCategory === 'ALL'
              ? 'border-(--glass-border-accent) bg-(--glass-bg-strong) text-(--accent-primary) shadow-[0_6px_18px_-6px_var(--accent-glow)]'
              : 'border-(--glass-border) bg-(--glass-bg)/60 text-(--ink-secondary) hover:text-(--ink-primary)'
          "
          @click="selectedCategory = 'ALL'"
        >
          All ({{ posts.length }})
        </button>

        <button
          v-for="cat in categories"
          :key="cat.name"
          type="button"
          class="cursor-pointer rounded-full border px-4 py-1.5 font-mono text-xs transition-all"
          :class="
            selectedCategory === cat.name
              ? 'border-(--glass-border-accent) bg-(--glass-bg-strong) text-(--accent-primary) shadow-[0_6px_18px_-6px_var(--accent-glow)]'
              : 'border-(--glass-border) bg-(--glass-bg)/60 text-(--ink-secondary) hover:text-(--ink-primary)'
          "
          @click="selectedCategory = cat.name"
        >
          {{ cat.name }} ({{ cat.count }})
        </button>
      </div>

      <!-- Featured Spotlight Card -->
      <NuxtLink
        v-if="featuredSpotlight"
        :to="`/journal/${featuredSpotlight.slug}`"
        class="group block focus:outline-none"
      >
        <UiGlassCard variant="prism" padding="lg" interactive>
          <div class="grid items-center gap-6 lg:grid-cols-12">
            <div class="lg:col-span-5">
              <div
                v-if="featuredSpotlight.coverImage?.publicUrl"
                class="overflow-hidden rounded-2xl border border-(--glass-border)"
              >
                <img
                  :src="featuredSpotlight.coverImage.publicUrl"
                  :alt="featuredSpotlight.title"
                  class="aspect-video w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              </div>
              <div
                v-else
                class="relative flex aspect-video w-full flex-col justify-between overflow-hidden rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/70 p-5"
              >
                <span
                  aria-hidden="true"
                  class="pointer-events-none absolute -top-10 -right-10 h-36 w-36 rounded-full border border-(--glass-border-accent)/40 bg-(--accent-glow)/25 blur-xl"
                />
                <span class="font-mono text-[11px] uppercase tracking-[0.2em] text-(--accent-primary)">
                  Featured Essay
                </span>
                <p class="font-display text-lg font-bold text-(--ink-primary)">
                  {{ featuredSpotlight.category }}
                </p>
              </div>
            </div>

            <div class="space-y-4 lg:col-span-7">
              <div class="flex flex-wrap items-center gap-2.5">
                <UiStatusBadge label="Featured" tone="accent" />
                <span
                  class="rounded-full border border-(--glass-border) bg-(--surface-subtle)/70 px-3 py-0.5 font-mono text-[11px] text-(--ink-secondary)"
                >
                  {{ featuredSpotlight.category }}
                </span>
                <span class="font-mono text-xs text-(--ink-muted)">
                  {{ formatFullDate(featuredSpotlight.publishedAt ?? featuredSpotlight.createdAt) }}
                </span>
                <span class="font-mono text-xs text-(--ink-muted)">
                  {{ featuredSpotlight.readingTimeMinutes }} min read
                </span>
              </div>

              <h3
                class="font-display text-2xl font-bold tracking-tight text-(--ink-primary) transition-colors group-hover:text-(--accent-primary)"
              >
                {{ featuredSpotlight.title }}
              </h3>

              <p class="text-sm leading-relaxed text-(--ink-secondary) sm:text-base">
                {{ featuredSpotlight.excerpt }}
              </p>

              <div class="pt-1">
                <span class="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-(--accent-primary)">
                  Read article
                  <span aria-hidden="true" class="transition-transform duration-200 group-hover:translate-x-1">↗</span>
                </span>
              </div>
            </div>
          </div>
        </UiGlassCard>
      </NuxtLink>

      <!-- Responsive Article Grid -->
      <div v-if="gridPosts.length > 0" class="grid gap-6 md:grid-cols-2">
        <NuxtLink
          v-for="post in gridPosts"
          :key="post.id"
          :to="`/journal/${post.slug}`"
          class="group block h-full focus:outline-none"
        >
          <UiGlassCard variant="crystal" padding="md" interactive class="h-full">
            <div class="flex h-full flex-col justify-between gap-4">
              <div class="space-y-3">
                <div
                  v-if="post.coverImage?.publicUrl"
                  class="overflow-hidden rounded-xl border border-(--glass-border)"
                >
                  <img
                    :src="post.coverImage.publicUrl"
                    :alt="post.title"
                    class="aspect-video w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>

                <div class="flex flex-wrap items-center gap-2">
                  <span
                    class="rounded-full border border-(--glass-border-accent)/60 bg-(--accent-primary)/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-(--accent-primary)"
                  >
                    {{ post.category }}
                  </span>
                  <span class="font-mono text-[11px] text-(--ink-muted)">
                    {{ formatFullDate(post.publishedAt ?? post.createdAt) }}
                  </span>
                  <span class="font-mono text-[11px] text-(--ink-muted)">
                    {{ post.readingTimeMinutes }} min read
                  </span>
                </div>

                <h3
                  class="font-display text-lg font-bold tracking-tight text-(--ink-primary) transition-colors group-hover:text-(--accent-primary) sm:text-xl"
                >
                  {{ post.title }}
                </h3>

                <p class="line-clamp-3 text-sm leading-relaxed text-(--ink-secondary)">
                  {{ post.excerpt }}
                </p>
              </div>

              <div class="flex items-center justify-between border-t border-(--glass-border)/70 pt-3">
                <span class="font-mono text-[11px] text-(--ink-muted) truncate">
                  /journal/{{ post.slug }}
                </span>
                <span class="font-mono text-xs font-semibold text-(--accent-primary)">
                  Read ↗
                </span>
              </div>
            </div>
          </UiGlassCard>
        </NuxtLink>
      </div>
    </div>
  </UiSectionFrame>
</template>
