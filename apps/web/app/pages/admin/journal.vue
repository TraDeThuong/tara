<script setup lang="ts">
import type {
  ContentStatus,
  CreateJournalPostBody,
  JournalPostDetailDto,
  JournalProfileDto,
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

interface AdminJournalBundle {
  profile: JournalProfileDto | null;
  posts: JournalPostDetailDto[];
}

const {
  data: bundle,
  pending,
  refresh,
} = await useAsyncData<AdminJournalBundle>('admin-journal', async () => {
  const [profile, posts] = await Promise.all([
    journal.getAdminJournalProfile(),
    journal.listAdminJournalPosts(),
  ]);
  return { profile, posts };
});

const activeTab = ref<'story' | 'posts'>('story');

const posts = computed<JournalPostDetailDto[]>(() => bundle.value?.posts ?? []);
const profile = computed<JournalProfileDto | null>(() => bundle.value?.profile ?? null);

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
const {
  status: statusFilter,
  rail: categoryFilter,
  search: searchQuery,
  counts,
  filtered: filteredPosts,
  reset: resetFilters,
} = useContentFilters(posts, {
  searchFields: (item) => [item.title, item.slug, item.category, item.excerpt],
  matchRail: (item, rail) => item.category === rail,
});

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
const savingPost = ref(false);
const postFormError = ref<string | null>(null);

function openCreatePostModal() {
  activeTab.value = 'posts';
  editingPost.value = null;
  postFormError.value = null;
  modalOpen.value = true;
}

function openEditPostModal(item: JournalPostDetailDto) {
  editingPost.value = item;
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
      toast.success('Article updated');
    } else {
      await journal.createAdminJournalPost(payload);
      toast.success('Article created');
    }
    modalOpen.value = false;
    await refresh();
  } catch (err) {
    postFormError.value = err instanceof ApiClientError ? err.message : 'Unable to save article.';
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
    toast.success(nextStatus === 'PUBLISHED' ? 'Article published' : 'Article moved to Draft');
  } catch (err) {
    toast.fromError(err, 'Action failed', 'Could not update article status.');
  } finally {
    busyId.value = null;
  }
}

// --- Delete Post ---
async function handleDeletePost(item: JournalPostDetailDto) {
  try {
    const confirmed = await confirm.open({
      eyebrow: 'Confirm Deletion',
      title: 'Delete Journal Article',
      description: `Permanently delete '${item.title}'?`,
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: async () => {
        await journal.deleteAdminJournalPost(item.id);
      },
    });
    if (!confirmed) return;
    await refresh();
    toast.success('Article deleted');
  } catch (err) {
    toast.fromError(err, 'Delete failed', 'Could not delete article.');
  }
}
</script>

<template>
  <div class="space-y-5">
    <AdminPageHeader
      title="Personal"
      title-accent="Journal"
      description="Manage your custom Personal Story & Horizon showcase separately from streamlined Markdown journal posts."
      action-label="New Article"
      action-icon="i-lucide-plus"
      :publish-ratio="publishRatioOf(posts)"
      @action="openCreatePostModal"
    >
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
      :loading="pending && !bundle"
      @saved="refresh()"
    />

    <!-- Tab 2: Journal Posts -->
    <div v-else class="space-y-5">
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
        <UiLoading v-if="pending && !bundle" variant="section" label="Loading journal articles..." />

        <UiEmptyState
          v-else-if="posts.length === 0"
          title="No journal articles yet"
          description="Write your first engineering reflection or career essay in English Markdown."
        >
          <template #action>
            <UButton color="primary" icon="i-lucide-plus" @click="openCreatePostModal">
              New Article
            </UButton>
          </template>
        </UiEmptyState>

        <UiEmptyState
          v-else-if="filteredPosts.length === 0"
          title="No matching articles"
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
      @submit="handlePostSubmit"
    />
  </div>
</template>
