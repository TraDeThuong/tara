<script setup lang="ts">
import type { CategoryNavItem } from '~/components/ui/CategoryNav.vue';
import type { ContentStatus, ProjectDto, ProjectImportItem } from '@tara/contracts';
import type { AdminViewMode } from '~/components/admin/ViewSwitcher.vue';
import { publishRatioOf } from '~/utils/format';
import { projectImportConfig } from '~/utils/portfolio-import';

/**
 * Projects CMS list — data loading, publish toggle and delete only.
 * UI lives in `components/admin/projects/*`: Stats · Card (grid) · ListRow (list) (here) · Form + MarkdownEditor (new/[id]).
 */
definePageMeta({
  layout: 'admin',
  middleware: 'auth',
});

useSeoMeta({
  title: 'Projects CMS — TARA Admin',
  robots: 'noindex, nofollow',
});

const toast = useAppToast();
const confirm = useConfirm();
const portfolio = usePortfolio();

const {
  data: projects,
  pending,
  refresh,
} = await useAsyncData('admin-projects', () => portfolio.listAdminProjects());

// --- Filters ---
const {
  status: statusFilter,
  rail: highlightFilter,
  search: searchQuery,
  counts,
  filtered,
  reset: resetFilters,
} = useContentFilters(projects, {
  searchFields: (project) => [project.title, project.slug, project.role, project.summary, ...project.techStack],
  matchRail: (project, rail) => (rail === 'FEATURED' ? project.featured : Boolean(project.videoUrl)),
});

const highlightItems: CategoryNavItem[] = [
  { label: 'All Projects', value: 'ALL', icon: 'i-lucide-globe' },
  { label: 'Featured', value: 'FEATURED', icon: 'i-lucide-star' },
  { label: 'With Video', value: 'VIDEO', icon: 'i-lucide-clapperboard' },
];

const viewMode = ref<AdminViewMode>('grid');

// --- Structured import (DEC-049) ---
const importOpen = ref(false);
const importDraft = useProjectImportDraft();

/** One pasted project → open the create page pre-filled for review. */
async function handleImportApply(item: Partial<ProjectImportItem>) {
  importDraft.value = item;
  await navigateTo('/admin/projects/new');
}

async function handleImportCreated(count: number) {
  await refresh();
  toast.success(
    `${count} project${count === 1 ? '' : 's'} created`,
    'Saved as one batch with revision history. Add images from each project.',
  );
}

const busyId = ref<string | null>(null);

async function toggleStatus(project: ProjectDto) {
  if (busyId.value) return;
  busyId.value = project.id;
  const nextStatus: ContentStatus = project.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
  try {
    await portfolio.updateAdminProject(project.id, { status: nextStatus });
    await refresh();
    toast.success(nextStatus === 'PUBLISHED' ? 'Project published' : 'Project moved to Draft');
  } catch (err) {
    toast.fromError(err, 'Action failed', 'Could not update project status.');
  } finally {
    busyId.value = null;
  }
}

async function handleDelete(project: ProjectDto) {
  try {
    const confirmed = await confirm.open({
      eyebrow: 'Confirm Deletion',
      title: 'Delete Project',
      description: `Permanently delete '${project.title}'?`,
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: async () => {
        await portfolio.deleteAdminProject(project.id);
      },
    });
    if (!confirmed) return;
    await refresh();
    toast.success('Project deleted');
  } catch (err) {
    toast.fromError(err, 'Delete failed', 'Could not delete project.');
  }
}
</script>

<template>
  <div class="space-y-5">
    <AdminPageHeader
      title="Project"
      title-accent="Case Studies"
      description="Create and publish detailed project write-ups with stack tags, repo/live links, and demo videos."
      action-label="New Project"
      action-icon="i-lucide-plus"
      action-to="/admin/projects/new"
      :publish-ratio="publishRatioOf(projects)"
    >
      <AdminImportButton @click="importOpen = true" />
    </AdminPageHeader>

    <AdminProjectsStats :projects="projects ?? []" />

    <AdminFilterBar
      v-model:status="statusFilter"
      v-model:rail="highlightFilter"
      v-model:search="searchQuery"
      :counts="counts"
      :rail-items="highlightItems"
      rail-label="HIGHLIGHT"
      rail-aria-label="Filter by highlight"
      search-placeholder="Filter by title, stack, role..."
    >
      <template #meta>
        <AdminViewSwitcher v-model="viewMode" />
      </template>
    </AdminFilterBar>

    <UiSkeleton v-if="pending && !projects" variant="card-grid" :count="6" :columns="3" />

    <!-- Grid view -->
    <TransitionGroup
      v-else-if="viewMode === 'grid' && filtered.length > 0"
      name="project-matrix"
      tag="div"
      class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
    >
      <AdminProjectsCard
        v-for="(project, idx) in filtered"
        :key="project.id"
        :project="project"
        :busy="busyId === project.id"
        :style="{ '--stagger': `${Math.min(idx * 35, 350)}ms` }"
        @toggle="toggleStatus(project)"
        @delete="handleDelete(project)"
      />
    </TransitionGroup>

    <UiGlassCard v-else variant="crystal" padding="md">
      <UiEmptyState
        v-if="!projects || projects.length === 0"
        title="No projects yet"
        description="Create your first project case study to showcase on your portfolio."
      >
        <template #action>
          <UButton to="/admin/projects/new" color="primary" icon="i-lucide-plus">
            New Project
          </UButton>
        </template>
      </UiEmptyState>

      <UiEmptyState
        v-else-if="filtered.length === 0"
        title="No matching entries"
        description="Adjust or reset your active filters."
      >
        <template #action>
          <UButton variant="soft" color="neutral" icon="i-lucide-rotate-ccw" @click="resetFilters">
            Reset Filters
          </UButton>
        </template>
      </UiEmptyState>

      <TransitionGroup v-else name="project-matrix" tag="div" class="divide-y divide-(--glass-border)">
        <AdminProjectsListRow
          v-for="project in filtered"
          :key="project.id"
          :project="project"
          :busy="busyId === project.id"
          @toggle="toggleStatus(project)"
          @delete="handleDelete(project)"
        />
      </TransitionGroup>
    </UiGlassCard>

    <AdminImportModal
      v-model:open="importOpen"
      :config="projectImportConfig"
      :bulk-create="portfolio.bulkCreateAdminProjects"
      @apply="handleImportApply"
      @created="handleImportCreated"
    />
  </div>
</template>

<style scoped>
/* FLIP layout + staggered entrance for grid/list items (mirrors Skills page) */
.project-matrix-move,
.project-matrix-enter-active,
.project-matrix-leave-active {
  transition:
    transform 0.42s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.32s ease;
}

.project-matrix-enter-active {
  transition-delay: var(--stagger, 0ms);
}

.project-matrix-enter-from,
.project-matrix-leave-to {
  opacity: 0;
  transform: translateY(14px) scale(0.96);
}

.project-matrix-leave-active {
  position: absolute;
  pointer-events: none;
}
</style>
