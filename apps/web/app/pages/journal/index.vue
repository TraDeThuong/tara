<script setup lang="ts">
const { getPublicJournal } = useJournal();

const {
  data: journal,
  error,
  status,
  refresh,
} = await useAsyncData('public-journal', () => getPublicJournal());

useSeoMeta({
  title: () =>
    journal.value?.journalProfile
      ? `${journal.value.journalProfile.headline} — TARA Journal`
      : 'Personal Journal — TARA',
  description: () =>
    journal.value?.journalProfile?.subheadline ||
    'Personal engineering story, working principles, future direction, and written notes.',
  ogTitle: () =>
    journal.value?.journalProfile
      ? `${journal.value.journalProfile.headline} — TARA Journal`
      : 'Personal Journal — TARA',
  ogDescription: () =>
    journal.value?.journalProfile?.subheadline ||
    'Personal engineering story, working principles, future direction, and written notes.',
});
</script>

<template>
  <div>
    <UiSectionFrame v-if="status === 'pending' && !journal" spacious>
      <UiGlassCard variant="crystal" padding="lg">
        <UiLoading
          variant="section"
          eyebrow="Loading Journal"
          description="Fetching personal story, trajectory horizon, and published articles..."
        />
      </UiGlassCard>
    </UiSectionFrame>

    <UiSectionFrame v-else-if="error && !journal" spacious>
      <UiGlassCard variant="hud" padding="lg">
        <div class="mx-auto max-w-lg space-y-4 text-center">
          <UiStatusBadge label="JOURNAL UNAVAILABLE" tone="warning" />
          <h1 class="font-display text-2xl font-bold text-(--ink-primary)">
            Unable to load journal
          </h1>
          <p class="text-sm text-(--ink-secondary)">
            {{ error.message || 'Could not reach the journal API.' }}
          </p>
          <div class="flex flex-wrap justify-center gap-3 pt-1">
            <UiCrystalButton variant="primary" size="md" @click="refresh()">
              Retry
            </UiCrystalButton>
            <UiCrystalButton to="/" variant="glass" size="md">
              Back to Portfolio
            </UiCrystalButton>
          </div>
        </div>
      </UiGlassCard>
    </UiSectionFrame>

    <UiSectionFrame
      v-else-if="journal && !journal.journalProfile && journal.posts.length === 0"
      spacious
    >
      <UiEmptyState
        title="Journal coming soon"
        description="The personal showcase and journal entries are currently being drafted."
      >
        <UiCrystalButton to="/" variant="glass" size="md">
          ← Back to Portfolio
        </UiCrystalButton>
      </UiEmptyState>
    </UiSectionFrame>

    <div v-else-if="journal">
      <PublicJournalStorySection
        v-if="journal.journalProfile"
        :profile="journal.journalProfile"
        :article-count="journal.posts.length"
      />

      <PublicJournalHorizonSection
        v-if="journal.journalProfile"
        :profile="journal.journalProfile"
      />

      <PublicJournalArticlesSection :posts="journal.posts" />
    </div>
  </div>
</template>
