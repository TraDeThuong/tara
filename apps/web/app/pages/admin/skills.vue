<script setup lang="ts">
import {
  SKILL_FEATURED_MAX,
  type ContentStatus,
  type CreateSkillBody,
  type SkillDto,
  type SkillImportItem,
} from '@tara/contracts';
import type { SkillStatusFilter, SkillViewMode } from '~/components/admin/skills/FilterBar.vue';
import { ApiClientError } from '~/types/api';
import { skillImportConfig } from '~/utils/portfolio-import';

/**
 * Skills CMS page — data loading, filtering and CRUD orchestration only.
 * UI lives in `components/admin/skills/*`:
 *   AdminPageHeader (shared) · FilterBar · Card (grid) · ListRow (list) · FormModal
 */
definePageMeta({
  layout: 'admin',
  middleware: 'auth',
});

useSeoMeta({
  title: 'Skills CMS — TARA Admin',
  robots: 'noindex, nofollow',
});

const toast = useAppToast();
const confirm = useConfirm();
const portfolio = usePortfolio();

const {
  data: skills,
  pending,
  refresh,
} = await useAsyncData('admin-skills', () => portfolio.listAdminSkills());

// --- Filters & view ---
const statusFilter = ref<SkillStatusFilter>('ALL');
const categoryFilter = ref('ALL');
const searchQuery = ref('');
const viewMode = ref<SkillViewMode>('grid');

const categories = computed(() => {
  const unique = new Set((skills.value ?? []).map((s) => s.category.trim()).filter(Boolean));
  return [...unique].sort((a, b) => a.localeCompare(b));
});

const counts = computed(() => {
  const list = skills.value ?? [];
  const published = list.filter((s) => s.status === 'PUBLISHED').length;
  return {
    total: list.length,
    published,
    draft: list.length - published,
    publishRatio: list.length > 0 ? Math.round((published / list.length) * 100) : 0,
  };
});

const hasActiveFilters = computed(
  () => statusFilter.value !== 'ALL' || categoryFilter.value !== 'ALL' || Boolean(searchQuery.value),
);

const filteredSkills = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return (skills.value ?? [])
    .filter((s) => statusFilter.value === 'ALL' || s.status === statusFilter.value)
    .filter((s) => categoryFilter.value === 'ALL' || s.category === categoryFilter.value)
    .filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.proficiency.toLowerCase().includes(q),
    )
    .sort((a, b) => a.sortOrder - b.sortOrder);
});

function resetFilters() {
  statusFilter.value = 'ALL';
  categoryFilter.value = 'ALL';
  searchQuery.value = '';
}

// --- Create / edit ---
const modalOpen = ref(false);
const editingSkill = ref<SkillDto | null>(null);
const saving = ref(false);
const formError = ref<string | null>(null);

function openCreateModal() {
  editingSkill.value = null;
  importDraft.value = null;
  formError.value = null;
  modalOpen.value = true;
}

// --- Structured import (DEC-049) ---
const importOpen = ref(false);
const importDraft = ref<Partial<SkillImportItem> | null>(null);

/** One pasted skill → open the create form pre-filled for review. */
function handleImportApply(item: Partial<SkillImportItem>) {
  editingSkill.value = null;
  importDraft.value = item;
  formError.value = null;
  modalOpen.value = true;
}

async function handleImportCreated(count: number) {
  await refresh();
  toast.success(`${count} skill${count === 1 ? '' : 's'} created`, 'Saved as one batch with revision history.');
}

function openEditModal(skill: SkillDto) {
  editingSkill.value = skill;
  formError.value = null;
  modalOpen.value = true;
}

async function handleSubmit(body: CreateSkillBody) {
  if (saving.value) return;
  saving.value = true;
  formError.value = null;
  try {
    if (editingSkill.value) {
      await portfolio.updateAdminSkill(editingSkill.value.id, body);
      toast.success('Skill updated');
    } else {
      await portfolio.createAdminSkill(body);
      toast.success('Skill created');
    }
    modalOpen.value = false;
    await refresh();
  } catch (err) {
    if (err instanceof ApiClientError && err.code === 'CONFLICT') {
      formError.value = err.message || 'A skill with this name already exists.';
    } else {
      formError.value = err instanceof ApiClientError ? err.message : 'Unable to save skill.';
    }
  } finally {
    saving.value = false;
  }
}

// --- Core Stack / Signature (DEC-050) ---
const featuredCount = computed(() => (skills.value ?? []).filter((s) => s.featured).length);
const featureFull = computed(() => featuredCount.value >= SKILL_FEATURED_MAX);
const featureBusyId = ref<string | null>(null);
/** Featured skills other than the one open in the form, for its lock state. */
const featuredOthers = computed(
  () => featuredCount.value - (editingSkill.value?.featured ? 1 : 0),
);

async function toggleFeatured(skill: SkillDto) {
  if (featureBusyId.value) return;
  featureBusyId.value = skill.id;
  const next = !skill.featured;
  try {
    await portfolio.updateAdminSkill(skill.id, { featured: next });
    await refresh();
    toast.success(next ? 'Added to Core Stack' : 'Removed from Core Stack', `${skill.name}`);
  } catch (err) {
    toast.fromError(err, 'Action failed', 'Could not update Core Stack.');
  } finally {
    featureBusyId.value = null;
  }
}

// --- Publish toggle ---
const busyId = ref<string | null>(null);

async function toggleStatus(skill: SkillDto) {
  if (busyId.value) return;
  busyId.value = skill.id;
  const nextStatus: ContentStatus = skill.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
  try {
    await portfolio.updateAdminSkill(skill.id, { status: nextStatus });
    await refresh();
    toast.success(nextStatus === 'PUBLISHED' ? 'Skill published' : 'Skill moved to Draft');
  } catch (err) {
    toast.fromError(err, 'Action failed', 'Could not update skill.');
  } finally {
    busyId.value = null;
  }
}

// --- Delete ---
async function handleDelete(skill: SkillDto) {
  try {
    const confirmed = await confirm.open({
      eyebrow: 'Confirm Deletion',
      title: 'Purge Skill Node',
      description: `Permanently delete '${skill.name}'? This action is recorded in PortfolioRevision.`,
      confirmLabel: 'Confirm Delete',
      tone: 'danger',
      onConfirm: async () => {
        await portfolio.deleteAdminSkill(skill.id);
      },
    });
    if (!confirmed) return;
    await refresh();
    toast.success('Skill deleted');
  } catch (err) {
    toast.fromError(err, 'Delete failed', 'Could not delete skill.');
  }
}
</script>

<template>
  <div class="space-y-5">
    <AdminPageHeader
      title="Skills"
      title-accent="& Proficiency"
      description="Calibrate technical stack tiers, organize domain clusters, and control live portfolio visibility."
      action-label="Add New Skill"
      :publish-ratio="counts.publishRatio"
      @action="openCreateModal"
    >
      <AdminImportButton @click="importOpen = true" />
      <div
        class="inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 font-mono text-[10.5px] backdrop-blur-md"
        :class="
          featureFull
            ? 'border-amber-400/50 bg-amber-400/10 text-amber-600 dark:text-amber-400'
            : 'border-(--glass-border)/80 bg-(--glass-bg)/60 text-(--ink-secondary)'
        "
        :title="`Core Stack: skills shown in the Hero and Skills header (max ${SKILL_FEATURED_MAX})`"
      >
        <UIcon name="i-lucide-star" class="h-3.5 w-3.5 fill-current text-amber-500" />
        CORE STACK
        <span class="font-semibold text-(--ink-primary)">{{ featuredCount }}/{{ SKILL_FEATURED_MAX }}</span>
      </div>
    </AdminPageHeader>

    <AdminSkillsFilterBar
      v-model:status="statusFilter"
      v-model:category="categoryFilter"
      v-model:search="searchQuery"
      v-model:view-mode="viewMode"
      :categories="categories"
      :counts="counts"
    />

    <!-- Loading skeleton -->
    <UiSkeleton v-if="pending && !skills" variant="card-grid" :count="6" :columns="3" />

    <!-- Empty state -->
    <UiGlassCard v-else-if="filteredSkills.length === 0" variant="crystal" padding="lg">
      <UiEmptyState
        title="No matching skills in matrix"
        description="Adjust your active filters or inject a new skill node into the portfolio."
      >
        <template #action>
          <div class="flex flex-wrap justify-center gap-2">
            <UButton
              v-if="hasActiveFilters"
              variant="soft"
              color="neutral"
              icon="i-lucide-rotate-ccw"
              @click="resetFilters"
            >
              Reset Filters
            </UButton>
            <UButton color="primary" icon="i-lucide-plus" @click="openCreateModal">Create Skill</UButton>
          </div>
        </template>
      </UiEmptyState>
    </UiGlassCard>

    <!-- Grid view -->
    <TransitionGroup
      v-else-if="viewMode === 'grid'"
      name="skill-matrix"
      tag="div"
      class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
    >
      <AdminSkillsCard
        v-for="(skill, idx) in filteredSkills"
        :key="skill.id"
        :skill="skill"
        :busy="busyId === skill.id"
        :feature-locked="featureFull && !skill.featured"
        :feature-busy="featureBusyId === skill.id"
        :style="{ '--stagger': `${Math.min(idx * 35, 350)}ms` }"
        @toggle="toggleStatus(skill)"
        @feature="toggleFeatured(skill)"
        @edit="openEditModal(skill)"
        @delete="handleDelete(skill)"
      />
    </TransitionGroup>

    <!-- List view -->
    <UiGlassCard v-else variant="crystal" padding="md">
      <TransitionGroup name="skill-matrix" tag="div" class="divide-y divide-(--glass-border)">
        <AdminSkillsListRow
          v-for="skill in filteredSkills"
          :key="skill.id"
          :skill="skill"
          :busy="busyId === skill.id"
          :feature-locked="featureFull && !skill.featured"
          :feature-busy="featureBusyId === skill.id"
          @toggle="toggleStatus(skill)"
          @feature="toggleFeatured(skill)"
          @edit="openEditModal(skill)"
          @delete="handleDelete(skill)"
        />
      </TransitionGroup>
    </UiGlassCard>

    <AdminSkillsFormModal
      v-model:open="modalOpen"
      :skill="editingSkill"
      :categories="categories"
      :default-category="categoryFilter !== 'ALL' ? categoryFilter : ''"
      :default-sort-order="(skills?.length ?? 0) * 10"
      :saving="saving"
      :error="formError"
      :draft="importDraft"
      :featured-others="featuredOthers"
      @submit="handleSubmit"
    />

    <AdminImportModal
      v-model:open="importOpen"
      :config="skillImportConfig"
      :bulk-create="portfolio.bulkCreateAdminSkills"
      @apply="handleImportApply"
      @created="handleImportCreated"
    />
  </div>
</template>

<style scoped>
/* FLIP layout + staggered entrance for grid/list items */
.skill-matrix-move,
.skill-matrix-enter-active,
.skill-matrix-leave-active {
  transition:
    transform 0.42s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.32s ease;
}

.skill-matrix-enter-active {
  transition-delay: var(--stagger, 0ms);
}

.skill-matrix-enter-from,
.skill-matrix-leave-to {
  opacity: 0;
  transform: translateY(14px) scale(0.96);
}

.skill-matrix-leave-active {
  position: absolute;
  pointer-events: none;
}
</style>
