<script setup lang="ts">
import type {
  ContentStatus,
  CreateJournalPostBody,
  JournalPostDetailDto,
  JournalPostKind,
  JournalProfileDto,
  ProjectDto,
  WorkExperienceDto,
} from '@tara/contracts';
import type { CategoryNavItem } from '~/components/ui/CategoryNav.vue';
import type { TabOptionItem } from '~/components/ui/Tabs.vue';
import { ApiClientError } from '~/types/api';
import { publishRatioOf } from '~/utils/format';

definePageMeta({
  layout: 'admin',
  middleware: 'auth',
});

useSeoMeta({
  title: 'Journal CMS — TARA Admin',
  robots: 'noindex, nofollow',
});

const toast = useAppToast();
const confirm = useConfirm();
const journal = useJournal();
const portfolio = usePortfolio();

interface AdminJournalBundle {
  profile: JournalProfileDto | null;
  posts: JournalPostDetailDto[];
  projects: ProjectDto[];
  experiences: WorkExperienceDto[];
}

const {
  data: bundle,
  pending,
  refresh,
} = await useAsyncData<AdminJournalBundle>('admin-journal', async () => {
  const [profile, posts, projects, experiences] = await Promise.all([
    journal.getAdminJournalProfile(),
    journal.listAdminJournalPosts(),
    portfolio.listAdminProjects(),
    portfolio.listAdminExperiences(),
  ]);
  return { profile, posts, projects, experiences };
});

const activeTab = ref<'story' | 'posts'>('story');

const posts = computed<JournalPostDetailDto[]>(() => bundle.value?.posts ?? []);
const profile = computed<JournalProfileDto | null>(() => bundle.value?.profile ?? null);
const projects = computed<ProjectDto[]>(() => bundle.value?.projects ?? []);
const experiences = computed<WorkExperienceDto[]>(() => bundle.value?.experiences ?? []);

const linkedPrincipleByPostId = computed(() => {
  const map = new Map<string, string>();
  for (const item of profile.value?.values ?? []) {
    if (item.postId && !map.has(item.postId)) {
      map.set(item.postId, item.code);
    }
  }
  return map;
});

const tabItems = computed<TabOptionItem[]>(() => [
  {
    id: 'story',
    label: 'Personal Story & Horizon',
    badge: profile.value?.isPublished ? 'LIVE' : 'HIDDEN',
  },
  {
    id: 'posts',
    label: 'Journal Posts',
    badge: String(posts.value.length),
  },
]);

const tabModel = computed({
  get: () => activeTab.value,
  set: (value: string) => {
    activeTab.value = value === 'posts' ? 'posts' : 'story';
  },
});

// --- Posts Filtering ---
const kindFilter = ref<'ALL' | JournalPostKind>('ALL');

const kindCounts = computed(() => {
  const articles = posts.value.filter((post) => post.kind === 'ARTICLE').length;
  const principles = posts.value.filter((post) => post.kind === 'PRINCIPLE').length;
  return {
    all: posts.value.length,
    article: articles,
    principle: principles,
  };
});

const postsMatchingKind = computed(() => {
  if (kindFilter.value === 'ALL') {
    return posts.value;
  }
  return posts.value.filter((post) => post.kind === kindFilter.value);
});

const {
  status: statusFilter,
  rail: categoryFilter,
  search: searchQuery,
  counts,
  filtered: filteredPosts,
  reset: resetContentFilters,
} = useContentFilters(postsMatchingKind, {
  searchFields: (item) => [item.title, item.slug, item.category, item.excerpt],
  matchRail: (item, rail) => item.category === rail,
});

function resetFilters() {
  kindFilter.value = 'ALL';
  resetContentFilters();
}

const categoryRailItems = computed<CategoryNavItem[]>(() => {
  const uniqueCategories = Array.from(new Set(posts.value.map((post) => post.category)));
  return [
    { label: 'All Categories', value: 'ALL', icon: 'i-lucide-globe' },
    ...uniqueCategories.map((category) => ({
      label: category,
      value: category,
      icon: 'i-lucide-tag',
    })),
  ];
});

// --- Create / Edit Post Modal ---
const modalOpen = ref(false);
const editingPost = ref<JournalPostDetailDto | null>(null);
const createDefaultKind = ref<JournalPostKind>('ARTICLE');
const savingPost = ref(false);
const postFormError = ref<string | null>(null);

function openCreatePostModal(kind: JournalPostKind = 'ARTICLE') {
  activeTab.value = 'posts';
  editingPost.value = null;
  createDefaultKind.value = kind;
  postFormError.value = null;
  modalOpen.value = true;
}

function openEditPostModal(item: JournalPostDetailDto) {
  editingPost.value = item;
  createDefaultKind.value = item.kind;
  postFormError.value = null;
  modalOpen.value = true;
}

async function handlePostSubmit(payload: CreateJournalPostBody) {
  if (savingPost.value) return;
  savingPost.value = true;
  postFormError.value = null;
  try {
    if (editingPost.value) {
      await journal.updateAdminJournalPost(editingPost.value.id, payload);
      toast.success('Journal entry updated');
    } else {
      await journal.createAdminJournalPost(payload);
      toast.success(
        payload.kind === 'PRINCIPLE' ? 'Principle proof created' : 'Article created',
      );
    }
    modalOpen.value = false;
    await refresh();
  } catch (err) {
    postFormError.value = err instanceof ApiClientError ? err.message : 'Unable to save entry.';
  } finally {
    savingPost.value = false;
  }
}

// --- Publish Toggle ---
const busyId = ref<string | null>(null);

async function togglePostStatus(item: JournalPostDetailDto) {
  if (busyId.value) return;
  busyId.value = item.id;
  const nextStatus: ContentStatus = item.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
  try {
    await journal.updateAdminJournalPost(item.id, { status: nextStatus });
    await refresh();
    toast.success(nextStatus === 'PUBLISHED' ? 'Entry published' : 'Entry moved to Draft');
  } catch (err) {
    toast.fromError(err, 'Action failed', 'Could not update entry status.');
  } finally {
    busyId.value = null;
  }
}

// --- Delete Post ---
async function handleDeletePost(item: JournalPostDetailDto) {
  try {
    const confirmed = await confirm.open({
      eyebrow: 'Confirm Deletion',
      title: 'Delete Journal Entry',
      description: `Permanently delete '${item.title}'? Any principle card linked to it will be unlinked automatically.`,
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: async () => {
        await journal.deleteAdminJournalPost(item.id);
      },
    });
    if (!confirmed) return;
    await refresh();
    toast.success('Journal entry deleted');
  } catch (err) {
    toast.fromError(err, 'Delete failed', 'Could not delete journal entry.');
  }
}
</script>

<template>
  <div class="space-y-5">
    <AdminPageHeader
      title="Personal"
      title-accent="Journal"
      description="Manage your Personal Story & Operating Principles separately from Journal Articles and Principle Proofs."
      action-label="New Article"
      action-icon="i-lucide-plus"
      :publish-ratio="publishRatioOf(posts)"
      @action="openCreatePostModal('ARTICLE')"
    >
      <UButton
        variant="soft"
        color="primary"
        icon="i-lucide-shield-check"
        class="rounded-xl! px-3.5! py-2! text-sm"
        @click="openCreatePostModal('PRINCIPLE')"
      >
        New Principle Proof
      </UButton>
      <UButton
        to="/journal"
        target="_blank"
        variant="outline"
        color="neutral"
        icon="i-lucide-external-link"
        class="rounded-xl! border-(--glass-border) bg-(--glass-bg)/65 px-3.5! py-2! text-sm backdrop-blur-md"
      >
        View /journal
      </UButton>
    </AdminPageHeader>

    <div class="flex flex-wrap items-center justify-between gap-3">
      <UiTabs v-model="tabModel" :items="tabItems" style-variant="segmented-prism" />
    </div>

    <!-- Tab 1: Personal Story & Horizon Showcase -->
    <AdminJournalStoryHorizonForm
      v-if="activeTab === 'story'"
      :profile="profile"
      :posts="posts"
      :loading="pending && !bundle"
      @saved="refresh()"
    />

    <!-- Tab 2: Journal Posts -->
    <div v-else class="space-y-4">
      <div class="flex flex-wrap items-center gap-2">
        <UButton
          size="xs"
          :variant="kindFilter === 'ALL' ? 'soft' : 'ghost'"
          :color="kindFilter === 'ALL' ? 'primary' : 'neutral'"
          @click="kindFilter = 'ALL'"
        >
          All Entries ({{ kindCounts.all }})
        </UButton>
        <UButton
          size="xs"
          :variant="kindFilter === 'ARTICLE' ? 'soft' : 'ghost'"
          :color="kindFilter === 'ARTICLE' ? 'primary' : 'neutral'"
          icon="i-lucide-book-open-text"
          @click="kindFilter = 'ARTICLE'"
        >
          Articles ({{ kindCounts.article }})
        </UButton>
        <UButton
          size="xs"
          :variant="kindFilter === 'PRINCIPLE' ? 'soft' : 'ghost'"
          :color="kindFilter === 'PRINCIPLE' ? 'primary' : 'neutral'"
          icon="i-lucide-shield-check"
          @click="kindFilter = 'PRINCIPLE'"
        >
          Principle Proofs ({{ kindCounts.principle }})
        </UButton>
      </div>

      <AdminFilterBar
        v-model:status="statusFilter"
        v-model:rail="categoryFilter"
        v-model:search="searchQuery"
        :counts="counts"
        :rail-items="categoryRailItems"
        rail-label="CATEGORY"
        rail-aria-label="Filter by category"
        search-placeholder="Filter by title, slug, category, excerpt..."
      />

      <UiGlassCard variant="crystal" padding="md">
        <UiLoading v-if="pending && !bundle" variant="section" label="Loading journal entries..." />

        <UiEmptyState
          v-else-if="posts.length === 0"
          title="No journal entries yet"
          description="Write an engineering essay or a Principle Proof backed by real projects and roles."
        >
          <template #action>
            <div class="flex flex-wrap items-center justify-center gap-2">
              <UButton color="primary" icon="i-lucide-plus" @click="openCreatePostModal('ARTICLE')">
                New Article
              </UButton>
              <UButton
                variant="soft"
                color="primary"
                icon="i-lucide-shield-check"
                @click="openCreatePostModal('PRINCIPLE')"
              >
                New Principle Proof
              </UButton>
            </div>
          </template>
        </UiEmptyState>

        <UiEmptyState
          v-else-if="filteredPosts.length === 0"
          title="No matching entries"
          description="Adjust or reset your active filters."
        >
          <template #action>
            <UButton variant="soft" color="neutral" icon="i-lucide-rotate-ccw" @click="resetFilters">
              Reset Filters
            </UButton>
          </template>
        </UiEmptyState>

        <div v-else class="divide-y divide-(--glass-border)">
          <AdminJournalPostListRow
            v-for="item in filteredPosts"
            :key="item.id"
            :item="item"
            :linked-principle-code="linkedPrincipleByPostId.get(item.id) ?? null"
            :busy="busyId === item.id"
            @toggle="togglePostStatus(item)"
            @edit="openEditPostModal(item)"
            @delete="handleDeletePost(item)"
          />
        </div>
      </UiGlassCard>
    </div>

    <AdminJournalPostFormModal
      v-model:open="modalOpen"
      :item="editingPost"
      :saving="savingPost"
      :error="postFormError"
      :projects="projects"
      :experiences="experiences"
      :default-kind="createDefaultKind"
      @submit="handlePostSubmit"
    />
  </div>
</template>
