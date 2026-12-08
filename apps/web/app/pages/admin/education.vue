<script setup lang="ts">
import type { CategoryNavItem } from '~/components/ui/CategoryNav.vue';
import type {
  ContentStatus,
  CreateEducationBody,
  EducationDto,
  EducationImportItem,
} from '@tara/contracts';
import { ApiClientError } from '~/types/api';
import { publishRatioOf } from '~/utils/format';
import { educationImportConfig } from '~/utils/portfolio-import';

/**
 * Education CMS page — data loading and CRUD orchestration only.
 * UI lives in `components/admin/education/*`: ListRow · FormModal
 * (plus shared AdminPageHeader · AdminRowActions · AdminStatusBadge).
 */
definePageMeta({
  layout: 'admin',
  middleware: 'auth',
});

useSeoMeta({
  title: 'Education CMS — TARA Admin',
  robots: 'noindex, nofollow',
});

const toast = useAppToast();
const confirm = useConfirm();
const portfolio = usePortfolio();

const {
  data: educationList,
  pending,
  refresh,
} = await useAsyncData('admin-education', () => portfolio.listAdminEducation());

// --- Filters ---
const {
  status: statusFilter,
  rail: timelineFilter,
  search: searchQuery,
  counts,
  filtered,
  reset: resetFilters,
} = useContentFilters(educationList, {
  searchFields: (item) => [item.degree, item.institution, item.fieldOfStudy, ...item.highlights],
  matchRail: (item, rail) => (rail === 'IN_PROGRESS' ? item.isCurrent : !item.isCurrent),
});

const timelineItems: CategoryNavItem[] = [
  { label: 'All Programs', value: 'ALL', icon: 'i-lucide-globe' },
  { label: 'In Progress', value: 'IN_PROGRESS', icon: 'i-lucide-activity' },
  { label: 'Completed', value: 'COMPLETED', icon: 'i-lucide-graduation-cap' },
];

// --- Create / edit ---
const modalOpen = ref(false);
const editingItem = ref<EducationDto | null>(null);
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
const importDraft = ref<Partial<EducationImportItem> | null>(null);

/** One pasted entry → open the create form pre-filled for review. */
function handleImportApply(item: Partial<EducationImportItem>) {
  editingItem.value = null;
  importDraft.value = item;
  formError.value = null;
  modalOpen.value = true;
}

async function handleImportCreated(count: number) {
  await refresh();
  toast.success(
    `${count} ${count === 1 ? 'education entry' : 'education entries'} created`,
    'Saved as one batch with revision history.',
  );
}

function openEditModal(item: EducationDto) {
  editingItem.value = item;
  formError.value = null;
  modalOpen.value = true;
}

async function handleSubmit(payload: CreateEducationBody) {
  if (saving.value) return;
  saving.value = true;
  formError.value = null;
  try {
    if (editingItem.value) {
      await portfolio.updateAdminEducation(editingItem.value.id, payload);
      toast.success('Education updated');
    } else {
      await portfolio.createAdminEducation(payload);
      toast.success('Education created');
    }
    modalOpen.value = false;
    await refresh();
  } catch (err) {
    formError.value = err instanceof ApiClientError ? err.message : 'Unable to save education entry.';
  } finally {
    saving.value = false;
  }
}

// --- Publish toggle ---
const busyId = ref<string | null>(null);

async function toggleStatus(item: EducationDto) {
  if (busyId.value) return;
  busyId.value = item.id;
  const nextStatus: ContentStatus = item.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
  try {
    await portfolio.updateAdminEducation(item.id, { status: nextStatus });
    await refresh();
    toast.success(nextStatus === 'PUBLISHED' ? 'Education published' : 'Education moved to Draft');
  } catch (err) {
    toast.fromError(err, 'Action failed', 'Could not update status.');
  } finally {
    busyId.value = null;
  }
}

// --- Delete ---
async function handleDelete(item: EducationDto) {
  try {
    const confirmed = await confirm.open({
      eyebrow: 'Confirm Deletion',
      title: 'Delete Education',
      description: `Permanently delete '${item.degree}' at '${item.institution}'?`,
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: async () => {
        await portfolio.deleteAdminEducation(item.id);
      },
    });
    if (!confirmed) return;
    await refresh();
    toast.success('Education deleted');
  } catch (err) {
    toast.fromError(err, 'Delete failed', 'Could not delete entry.');
  }
}
</script>

<template>
  <div class="space-y-5">
    <AdminPageHeader
      title="Education"
      title-accent="& Academics"
      description="Manage academic degrees, institutions, and key coursework highlights."
      action-label="Add Education"
      action-icon="i-lucide-plus"
      :publish-ratio="publishRatioOf(educationList)"
      @action="openCreateModal"
    >
      <AdminImportButton @click="importOpen = true" />
    </AdminPageHeader>

    <AdminFilterBar
      v-model:status="statusFilter"
      v-model:rail="timelineFilter"
      v-model:search="searchQuery"
      :counts="counts"
      :rail-items="timelineItems"
      rail-label="TIMELINE"
      rail-aria-label="Filter by timeline"
      search-placeholder="Filter by degree, institution..."
    />

    <UiGlassCard variant="crystal" padding="lg">
      <div class="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-(--glass-border) pb-4">
        <div class="flex items-center gap-2.5">
          <UIcon name="i-lucide-graduation-cap" class="size-4 text-(--accent-primary)" />
          <h2 class="font-display text-sm font-bold tracking-wide text-(--ink-primary)">
            Academic Timeline
          </h2>
          <span
            v-if="educationList"
            class="rounded-full border border-(--glass-border) bg-(--glass-bg) px-2.5 py-0.5 font-mono text-[11px] text-(--ink-muted)"
          >
            {{ filtered.length }} {{ filtered.length === 1 ? 'entry' : 'entries' }}
          </span>
        </div>

        <UButton color="primary" size="sm" icon="i-lucide-plus" @click="openCreateModal">
          Add Education
        </UButton>
      </div>

      <UiLoading v-if="pending && !educationList" variant="section" label="Loading education entries..." />

      <UiEmptyState
        v-else-if="!educationList || educationList.length === 0"
        title="No education entries yet"
        description="Add your university, degree, and highlights."
      >
        <template #action>
          <UButton color="primary" icon="i-lucide-plus" @click="openCreateModal">Add Education</UButton>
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
        <AdminEducationListRow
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

    <AdminEducationFormModal
      v-model:open="modalOpen"
      :item="editingItem"
      :default-sort-order="(educationList?.length ?? 0) * 10"
      :saving="saving"
      :error="formError"
      :draft="importDraft"
      @submit="handleSubmit"
    />

    <AdminImportModal
      v-model:open="importOpen"
      :config="educationImportConfig"
      :bulk-create="portfolio.bulkCreateAdminEducation"
      @apply="handleImportApply"
      @created="handleImportCreated"
    />
  </div>
</template>
