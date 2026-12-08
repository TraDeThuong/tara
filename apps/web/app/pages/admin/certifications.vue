<script setup lang="ts">
import type { CategoryNavItem } from '~/components/ui/CategoryNav.vue';
import type {
  CertificationDto,
  CertificationImportItem,
  ContentStatus,
  CreateCertificationBody,
} from '@tara/contracts';
import type { AdminViewMode } from '~/components/admin/ViewSwitcher.vue';
import { ApiClientError } from '~/types/api';
import { publishRatioOf } from '~/utils/format';
import { certificationImportConfig } from '~/utils/portfolio-import';

/**
 * Certifications CMS page — data loading and CRUD orchestration only.
 * UI lives in `components/admin/certifications/*`: Stats · Card (grid) · ListRow (list) · FormModal
 * (plus shared AdminPageHeader · AdminFilterBar · AdminViewSwitcher · AdminRowActions · AdminStatusBadge).
 */
definePageMeta({
  layout: 'admin',
  middleware: 'auth',
});

useSeoMeta({
  title: 'Certifications CMS — TARA Admin',
  robots: 'noindex, nofollow',
});

const toast = useAppToast();
const confirm = useConfirm();
const portfolio = usePortfolio();

const {
  data: certifications,
  pending,
  refresh,
} = await useAsyncData('admin-certifications', () => portfolio.listAdminCertifications());

// --- Filters ---
function isExpired(item: CertificationDto) {
  return Boolean(item.expiryDate) && new Date(item.expiryDate as string).getTime() < Date.now();
}

const {
  status: statusFilter,
  rail: validityFilter,
  search: searchQuery,
  counts,
  filtered,
  reset: resetFilters,
} = useContentFilters(certifications, {
  searchFields: (item) => [item.name, item.issuer, item.credentialId],
  matchRail: (item, rail) => (rail === 'EXPIRED' ? isExpired(item) : !isExpired(item)),
});

const validityItems: CategoryNavItem[] = [
  { label: 'All Credentials', value: 'ALL', icon: 'i-lucide-globe' },
  { label: 'Valid', value: 'VALID', icon: 'i-lucide-badge-check' },
  { label: 'Expired', value: 'EXPIRED', icon: 'i-lucide-clock-alert' },
];

const viewMode = ref<AdminViewMode>('grid');

// --- Proof Image Lightbox ---
const previewItem = ref<CertificationDto | null>(null);
const previewOpen = computed({
  get: () => Boolean(previewItem.value?.image?.publicUrl),
  set: (val: boolean) => {
    if (!val) previewItem.value = null;
  },
});

function openImagePreview(item: CertificationDto) {
  if (!item.image?.publicUrl) return;
  previewItem.value = item;
}

// --- Create / edit ---
const modalOpen = ref(false);
const editingItem = ref<CertificationDto | null>(null);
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
const importDraft = ref<Partial<CertificationImportItem> | null>(null);

/** One pasted entry → open the create form pre-filled for review. */
function handleImportApply(item: Partial<CertificationImportItem>) {
  editingItem.value = null;
  importDraft.value = item;
  formError.value = null;
  modalOpen.value = true;
}

async function handleImportCreated(count: number) {
  await refresh();
  toast.success(
    `${count} ${count === 1 ? 'certification' : 'certifications'} created`,
    'Saved as one batch with revision history.',
  );
}

function openEditModal(item: CertificationDto) {
  editingItem.value = item;
  formError.value = null;
  modalOpen.value = true;
}

async function handleSubmit(payload: CreateCertificationBody) {
  if (saving.value) return;
  saving.value = true;
  formError.value = null;
  try {
    if (editingItem.value) {
      await portfolio.updateAdminCertification(editingItem.value.id, payload);
      toast.success('Certification updated');
    } else {
      await portfolio.createAdminCertification(payload);
      toast.success('Certification created');
    }
    modalOpen.value = false;
    await refresh();
  } catch (err) {
    formError.value = err instanceof ApiClientError ? err.message : 'Unable to save certification.';
  } finally {
    saving.value = false;
  }
}

// --- Publish toggle ---
const busyId = ref<string | null>(null);

async function toggleStatus(item: CertificationDto) {
  if (busyId.value) return;
  busyId.value = item.id;
  const nextStatus: ContentStatus = item.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
  try {
    await portfolio.updateAdminCertification(item.id, { status: nextStatus });
    await refresh();
    toast.success(nextStatus === 'PUBLISHED' ? 'Certification published' : 'Certification moved to Draft');
  } catch (err) {
    toast.fromError(err, 'Action failed', 'Could not update status.');
  } finally {
    busyId.value = null;
  }
}

// --- Delete ---
async function handleDelete(item: CertificationDto) {
  try {
    const confirmed = await confirm.open({
      eyebrow: 'Confirm Deletion',
      title: 'Delete Certification',
      description: `Permanently delete '${item.name}'?`,
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: async () => {
        await portfolio.deleteAdminCertification(item.id);
      },
    });
    if (!confirmed) return;
    await refresh();
    toast.success('Certification deleted');
  } catch (err) {
    toast.fromError(err, 'Delete failed', 'Could not delete entry.');
  }
}
</script>

<template>
  <div class="space-y-5">
    <AdminPageHeader
      title="Certifications"
      title-accent="& Credentials"
      description="Manage industry certifications, credential IDs, verification links, and proof media."
      action-label="Add Certification"
      action-icon="i-lucide-plus"
      :publish-ratio="publishRatioOf(certifications)"
      @action="openCreateModal"
    >
      <AdminImportButton @click="importOpen = true" />
    </AdminPageHeader>

    <AdminCertificationsStats :certifications="certifications ?? []" />

    <AdminFilterBar
      v-model:status="statusFilter"
      v-model:rail="validityFilter"
      v-model:search="searchQuery"
      :counts="counts"
      :rail-items="validityItems"
      rail-label="VALIDITY"
      rail-aria-label="Filter by validity"
      search-placeholder="Filter by name, issuer, credential ID..."
    >
      <template #meta>
        <AdminViewSwitcher v-model="viewMode" />
      </template>
    </AdminFilterBar>

    <UiSkeleton v-if="pending && !certifications" variant="card-grid" :count="6" :columns="3" />

    <!-- Grid view -->
    <TransitionGroup
      v-else-if="viewMode === 'grid' && filtered.length > 0"
      name="cert-matrix"
      tag="div"
      class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
    >
      <AdminCertificationsCard
        v-for="(item, idx) in filtered"
        :key="item.id"
        :item="item"
        :busy="busyId === item.id"
        :style="{ '--stagger': `${Math.min(idx * 35, 350)}ms` }"
        @toggle="toggleStatus(item)"
        @edit="openEditModal(item)"
        @delete="handleDelete(item)"
        @preview-image="openImagePreview(item)"
      />
    </TransitionGroup>

    <UiGlassCard v-else variant="crystal" padding="md">
      <UiEmptyState
        v-if="!certifications || certifications.length === 0"
        title="No certifications yet"
        description="Add cloud, engineering, or AI certifications."
      >
        <template #action>
          <UButton color="primary" icon="i-lucide-plus" @click="openCreateModal">Add Certification</UButton>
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

      <TransitionGroup v-else name="cert-matrix" tag="div" class="divide-y divide-(--glass-border)">
        <AdminCertificationsListRow
          v-for="item in filtered"
          :key="item.id"
          :item="item"
          :busy="busyId === item.id"
          @toggle="toggleStatus(item)"
          @edit="openEditModal(item)"
          @delete="handleDelete(item)"
          @preview-image="openImagePreview(item)"
        />
      </TransitionGroup>
    </UiGlassCard>

    <!-- Proof Image Lightbox Modal -->
    <UModal
      v-model:open="previewOpen"
      :title="previewItem?.name ?? 'Certificate Proof'"
      :description="previewItem?.issuer"
      class="sm:max-w-3xl"
    >
      <template #body>
        <div v-if="previewItem?.image?.publicUrl" class="space-y-4">
          <div class="overflow-hidden rounded-xl border border-default bg-elevated">
            <img
              :src="previewItem.image.publicUrl"
              :alt="`${previewItem.name} certificate proof`"
              class="max-h-[75vh] w-full object-contain"
            />
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span v-if="previewItem.credentialId" class="font-mono">
              ID: {{ previewItem.credentialId }}
            </span>
            <UButton
              v-if="previewItem.credentialUrl"
              :to="previewItem.credentialUrl"
              target="_blank"
              size="xs"
              variant="soft"
              color="primary"
              icon="i-lucide-external-link"
            >
              Verify Credential
            </UButton>
          </div>
        </div>
      </template>
    </UModal>

    <AdminCertificationsFormModal
      v-model:open="modalOpen"
      :item="editingItem"
      :default-sort-order="(certifications?.length ?? 0) * 10"
      :saving="saving"
      :error="formError"
      :draft="importDraft"
      @submit="handleSubmit"
    />

    <AdminImportModal
      v-model:open="importOpen"
      :config="certificationImportConfig"
      :bulk-create="portfolio.bulkCreateAdminCertifications"
      @apply="handleImportApply"
      @created="handleImportCreated"
    />
  </div>
</template>

<style scoped>
/* FLIP layout + staggered entrance for grid/list items (mirrors Projects page) */
.cert-matrix-move,
.cert-matrix-enter-active,
.cert-matrix-leave-active {
  transition:
    transform 0.42s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.32s ease;
}

.cert-matrix-enter-active {
  transition-delay: var(--stagger, 0ms);
}

.cert-matrix-enter-from,
.cert-matrix-leave-to {
  opacity: 0;
  transform: translateY(14px) scale(0.96);
}

.cert-matrix-leave-active {
  position: absolute;
  pointer-events: none;
}
</style>
