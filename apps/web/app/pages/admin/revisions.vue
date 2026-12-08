<script setup lang="ts">
import type { PortfolioRevisionDto } from '@tara/contracts';
import type { RevisionEntityFilter } from '~/components/admin/revisions/FilterBar.vue';

/**
 * Portfolio Revisions page — data loading, filter and pagination state only.
 * UI lives in `components/admin/revisions/*`: FilterBar · ListRow · Pagination · DiffModal.
 */
definePageMeta({
  layout: 'admin',
  middleware: 'auth',
});

useSeoMeta({
  title: 'Portfolio Revisions — TARA Admin',
  robots: 'noindex, nofollow',
});

const portfolio = usePortfolio();

const page = ref(1);
const PAGE_SIZE_OPTIONS = [10, 20, 50];
const limit = ref(10);
const entityTypeFilter = ref<RevisionEntityFilter>('ALL');
const inspectingRevision = ref<PortfolioRevisionDto | null>(null);

const {
  data: response,
  pending,
  refresh,
} = await useAsyncData(
  () => `admin-revisions-${entityTypeFilter.value}-${page.value}-${limit.value}`,
  () =>
    portfolio.listAdminRevisions({
      page: page.value,
      limit: limit.value,
      entityType: entityTypeFilter.value === 'ALL' ? undefined : entityTypeFilter.value,
    }),
  {
    watch: [entityTypeFilter, page, limit],
  },
);

watch([entityTypeFilter, limit], () => {
  page.value = 1;
});

const revisions = computed(() => response.value?.data ?? []);
const total = computed(() => Number(response.value?.meta?.total ?? 0));
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit.value)));
</script>

<template>
  <div class="space-y-5">
    <AdminPageHeader
      title="Portfolio"
      title-accent="Revisions"
      description="Append-only history recorded atomically on every profile, skill, experience, project, and credential change."
    >
      <UButton
        variant="outline"
        color="neutral"
        icon="i-lucide-refresh-cw"
        :loading="pending"
        class="rounded-xl! border-(--glass-border) bg-(--glass-bg)/65 px-4! py-2! text-sm backdrop-blur-md"
        @click="refresh()"
      >
        Refresh
      </UButton>
    </AdminPageHeader>

    <AdminRevisionsFilterBar
      v-model:entity-type="entityTypeFilter"
      :total="total"
      :page="page"
      :total-pages="totalPages"
    />

    <UiGlassCard variant="crystal" padding="md">
      <UiLoading v-if="pending && !response" variant="section" label="Loading revision history..." />

      <UiEmptyState
        v-else-if="revisions.length === 0"
        title="No revisions recorded"
        description="Make a change in the Admin CMS to create an audit trail entry."
      />

      <div v-else class="divide-y divide-(--glass-border)">
        <AdminRevisionsListRow
          v-for="rev in revisions"
          :key="rev.id"
          :revision="rev"
          @inspect="inspectingRevision = rev"
        />
      </div>

      <AdminRevisionsPagination
        v-if="total > 0"
        v-model:page="page"
        v-model:page-size="limit"
        :total="total"
        :page-size-options="PAGE_SIZE_OPTIONS"
      />
    </UiGlassCard>

    <AdminRevisionsDiffModal :revision="inspectingRevision" @close="inspectingRevision = null" />
  </div>
</template>
