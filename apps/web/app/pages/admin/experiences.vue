<script setup lang="ts">
import type { CategoryNavItem } from '~/components/ui/CategoryNav.vue';
import type {
  ContentStatus,
  CreateWorkExperienceBody,
  WorkExperienceDto,
  WorkExperienceImportItem,
} from '@tara/contracts';
import { ApiClientError } from '~/types/api';
import { publishRatioOf } from '~/utils/format';
import { workExperienceImportConfig } from '~/utils/portfolio-import';

/**
 * Work Experiences CMS page — data loading and CRUD orchestration only.
 * UI lives in `components/admin/experiences/*`: Stats · ListRow · FormModal
 * (plus shared AdminPageHeader · AdminRowActions · AdminStatusBadge).
 */
definePageMeta({
  layout: 'admin',
  middleware: 'auth',
});

useSeoMeta({
  title: 'Work Experiences CMS — TARA Admin',
  robots: 'noindex, nofollow',
});

const toast = useAppToast();
const confirm = useConfirm();
const portfolio = usePortfolio();

const {
  data: experiences,
  pending,
  refresh,
} = await useAsyncData('admin-experiences', () => portfolio.listAdminExperiences());

// --- Filters ---
const {
  status: statusFilter,
  rail: timelineFilter,
  search: searchQuery,
  counts,
  filtered,
  reset: resetFilters,
} = useContentFilters(experiences, {
  searchFields: (item) => [item.role, item.company, item.location, item.workMode, ...item.techStack],
  matchRail: (item, rail) => (rail === 'CURRENT' ? item.isCurrent : !item.isCurrent),
});

const timelineItems: CategoryNavItem[] = [
  { label: 'All Roles', value: 'ALL', icon: 'i-lucide-globe' },
  { label: 'Current', value: 'CURRENT', icon: 'i-lucide-activity' },
  { label: 'Past', value: 'PAST', icon: 'i-lucide-history' },
];

// --- Create / edit ---
const modalOpen = ref(false);
const editingItem = ref<WorkExperienceDto | null>(null);
const saving = ref(false);
const formError = ref<string | null>(null);

function openCreateModal() {
  editingItem.value = null;
  importDraft.value = null;
  formError.value = null;
  modalOpen.value = true;
}

// --- Structured import (DEC-049) ---
const importOpen = ref(false);
const importDraft = ref<Partial<WorkExperienceImportItem> | null>(null);

/** One pasted entry → open the create form pre-filled for review. */
function handleImportApply(item: Partial<WorkExperienceImportItem>) {
  editingItem.value = null;
  importDraft.value = item;
  formError.value = null;
  modalOpen.value = true;
}

async function handleImportCreated(count: number) {
  await refresh();
  toast.success(
    `${count} ${count === 1 ? 'experience' : 'experiences'} created`,
    'Saved as one batch with revision history.',
  );
}

function openEditModal(item: WorkExperienceDto) {
  editingItem.value = item;
  formError.value = null;
  modalOpen.value = true;
}

async function handleSubmit(payload: CreateWorkExperienceBody) {
  if (saving.value) return;
  saving.value = true;
  formError.value = null;
  try {
    if (editingItem.value) {
      await portfolio.updateAdminExperience(editingItem.value.id, payload);
      toast.success('Work experience updated');
    } else {
      await portfolio.createAdminExperience(payload);
      toast.success('Work experience created');
    }
    modalOpen.value = false;
    await refresh();
  } catch (err) {
    formError.value = err instanceof ApiClientError ? err.message : 'Unable to save work experience.';
  } finally {
    saving.value = false;
  }
}

// --- Publish toggle ---
const busyId = ref<string | null>(null);

async function toggleStatus(item: WorkExperienceDto) {
  if (busyId.value) return;
  busyId.value = item.id;
  const nextStatus: ContentStatus = item.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
  try {
    await portfolio.updateAdminExperience(item.id, { status: nextStatus });
    await refresh();
    toast.success(nextStatus === 'PUBLISHED' ? 'Experience published' : 'Experience moved to Draft');
  } catch (err) {
    toast.fromError(err, 'Action failed', 'Could not update status.');
  } finally {
    busyId.value = null;
  }
}

// --- Delete ---
async function handleDelete(item: WorkExperienceDto) {
  try {
    const confirmed = await confirm.open({
      eyebrow: 'Confirm Deletion',
      title: 'Delete Work Experience',
      description: `Permanently delete '${item.role}' at '${item.company}'?`,
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: async () => {
        await portfolio.deleteAdminExperience(item.id);
      },
    });
    if (!confirmed) return;
    await refresh();
    toast.success('Work experience deleted');
  } catch (err) {
    toast.fromError(err, 'Delete failed', 'Could not delete entry.');
  }
}
</script>

<template>
  <div class="space-y-5">
    <AdminPageHeader
      title="Work"
      title-accent="Experiences"
      description="Track roles, achievements, and engineering stack across your career timeline."
      action-label="Add Experience"
      action-icon="i-lucide-plus"
      :publish-ratio="publishRatioOf(experiences)"
      @action="openCreateModal"
    >
      <AdminImportButton @click="importOpen = true" />
    </AdminPageHeader>

    <AdminExperiencesStats :experiences="experiences ?? []" />

    <AdminFilterBar
      v-model:status="statusFilter"
      v-model:rail="timelineFilter"
      v-model:search="searchQuery"
      :counts="counts"
      :rail-items="timelineItems"
      rail-label="TIMELINE"
      rail-aria-label="Filter by timeline"
      search-placeholder="Filter by role, company, stack..."
    />

    <UiGlassCard variant="crystal" padding="lg">
      <div class="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-(--glass-border) pb-4">
        <div class="flex items-center gap-2.5">
          <UIcon name="i-lucide-git-commit-vertical" class="size-4 text-(--accent-primary)" />
          <h2 class="font-display text-sm font-bold tracking-wide text-(--ink-primary)">
            Career Timeline
          </h2>
          <span
            v-if="experiences"
            class="rounded-full border border-(--glass-border) bg-(--glass-bg) px-2.5 py-0.5 font-mono text-[11px] text-(--ink-muted)"
          >
            {{ filtered.length }} {{ filtered.length === 1 ? 'role' : 'roles' }}
          </span>
        </div>

        <UButton color="primary" size="sm" icon="i-lucide-plus" @click="openCreateModal">
          Add Experience
        </UButton>
      </div>

      <UiLoading v-if="pending && !experiences" variant="section" label="Loading work experiences..." />

      <UiEmptyState
        v-else-if="!experiences || experiences.length === 0"
        title="No work experiences yet"
        description="Add your engineering roles and measurable accomplishments."
      >
        <template #action>
          <UButton color="primary" icon="i-lucide-plus" @click="openCreateModal">Add Experience</UButton>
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

      <div v-else>
        <AdminExperiencesListRow
          v-for="(item, index) in filtered"
          :key="item.id"
          :item="item"
          :busy="busyId === item.id"
          :is-last="index === filtered.length - 1"
          @toggle="toggleStatus(item)"
          @edit="openEditModal(item)"
          @delete="handleDelete(item)"
        />
      </div>
    </UiGlassCard>

    <AdminExperiencesFormModal
      v-model:open="modalOpen"
      :item="editingItem"
      :default-sort-order="(experiences?.length ?? 0) * 10"
      :saving="saving"
      :error="formError"
      :draft="importDraft"
      @submit="handleSubmit"
    />

    <AdminImportModal
      v-model:open="importOpen"
      :config="workExperienceImportConfig"
      :bulk-create="portfolio.bulkCreateAdminExperiences"
      @apply="handleImportApply"
      @created="handleImportCreated"
    />
  </div>
</template>
