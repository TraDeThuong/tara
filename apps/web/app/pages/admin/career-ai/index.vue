<script setup lang="ts">
import type {
  JdProcessingStatus,
  JobDescriptionDto,
  ProfileAiDigestStatusDto,
} from '@tara/contracts';

definePageMeta({
  layout: 'admin',
  middleware: 'auth',
});

useSeoMeta({
  title: 'Career AI — TARA Admin',
  robots: 'noindex, nofollow',
});

type StatusFilter = 'ALL' | JdProcessingStatus;

const careerAi = useCareerAi();
const toast = useAppToast();
const confirm = useConfirm();
const router = useRouter();

const page = ref(1);
const limit = ref(10);
const PAGE_SIZE_OPTIONS = [10, 20, 50];
const statusFilter = ref<StatusFilter>('ALL');
const busyId = ref<string | null>(null);
const refreshingDigest = ref(false);
const copyingProfile = ref(false);
const copyModalOpen = ref(false);

const filterPills: Array<{ id: StatusFilter; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'NEEDS_REVIEW', label: 'Needs Review' },
  { id: 'READY', label: 'Ready' },
  { id: 'FAILED', label: 'Failed' },
];

const {
  data: response,
  pending,
  refresh,
} = await useAsyncData(
  () => `admin-career-ai-jds-${statusFilter.value}-${page.value}-${limit.value}`,
  () =>
    careerAi.listJds({
      page: page.value,
      limit: limit.value,
      ...(statusFilter.value !== 'ALL' ? { status: statusFilter.value } : {}),
    }),
  {
    watch: [statusFilter, page, limit],
  },
);

watch([statusFilter, limit], () => {
  page.value = 1;
});

const {
  data: digestStatus,
  refresh: refreshDigestStatus,
} = await useAsyncData('admin-career-ai-profile-digest', () =>
  careerAi.getProfileDigestStatus().catch(() => null as ProfileAiDigestStatusDto | null),
);

async function handleRefreshAll() {
  await Promise.all([refresh(), refreshDigestStatus()]);
}

async function handleRefreshDigest(force: boolean) {
  if (refreshingDigest.value) return;
  refreshingDigest.value = true;
  try {
    digestStatus.value = await careerAi.refreshProfileDigest(force);
    toast.success('AI Profile Digest updated');
  } catch (err) {
    toast.fromError(err, 'Failed to build AI Profile Digest');
  } finally {
    refreshingDigest.value = false;
  }
}

async function handleQuickCopyDigest() {
  if (copyingProfile.value) return;
  copyingProfile.value = true;
  try {
    const exported = await careerAi.getProfileContext({ redactPii: false });
    await navigator.clipboard.writeText(exported.digestMarkdown);
    toast.success(
      'Profile digest copied',
      `~${exported.digestTokensEstimate.toLocaleString()} tokens (UUID-free Markdown).`,
    );
  } catch (err) {
    toast.fromError(err, 'Failed to copy profile digest');
  } finally {
    copyingProfile.value = false;
  }
}

const jds = computed(() => response.value?.data ?? []);
const total = computed(() => Number(response.value?.meta?.total ?? 0));

async function handleCreated(jd: JobDescriptionDto) {
  await refresh();
  await router.push(`/admin/career-ai/jds/${jd.id}`);
}

async function handleDelete(jd: JobDescriptionDto) {
  const confirmed = await confirm.open({
    eyebrow: 'Career AI',
    title: 'Delete job description?',
    description: `Remove "${jd.title || 'Untitled Job Description'}" and any associated analyses or tailored CVs? This cannot be undone.`,
    tone: 'danger',
    confirmLabel: 'Delete JD',
  });
  if (!confirmed) return;

  busyId.value = jd.id;
  try {
    await careerAi.deleteJd(jd.id);
    await refresh();
    toast.success('Job description deleted');
  } catch (err) {
    toast.fromError(err, 'Failed to delete job description');
  } finally {
    busyId.value = null;
  }
}
</script>

<template>
  <div class="space-y-5">
    <AdminPageHeader
      title="Career"
      title-accent="AI"
      description="Ingest target Job Descriptions (Paste, PDF, or SSRF-safe URL), review extracted text, and prepare them for compatibility scoring & tailored CVs."
    >
      <UButton
        variant="outline"
        color="neutral"
        icon="i-lucide-refresh-cw"
        :loading="pending"
        class="rounded-xl! border-(--glass-border) bg-(--glass-bg)/65 px-4! py-2! text-sm backdrop-blur-md"
        @click="handleRefreshAll"
      >
        Refresh
      </UButton>
    </AdminPageHeader>

    <AdminCareerAiProfileDigestCard
      v-if="digestStatus"
      :digest-status="digestStatus"
      :refreshing="refreshingDigest"
      :copying-profile="copyingProfile"
      @refresh="handleRefreshDigest"
      @quick-copy-digest="handleQuickCopyDigest"
      @copy-profile="copyModalOpen = true"
    />

    <AdminCareerAiJdIngestPanel @created="handleCreated" />

    <UiGlassCard variant="crystal" padding="md">
      <div class="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex flex-wrap items-center gap-1.5">
          <button
            v-for="pill in filterPills"
            :key="pill.id"
            type="button"
            class="cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors"
            :class="
              statusFilter === pill.id
                ? 'bg-(--accent-primary) text-white'
                : 'bg-(--surface-subtle)/70 text-(--ink-secondary) hover:text-(--ink-primary)'
            "
            @click="statusFilter = pill.id"
          >
            {{ pill.label }}
          </button>
        </div>

        <span class="font-mono text-xs text-(--ink-muted)">
          {{ total }} job description{{ total === 1 ? '' : 's' }}
        </span>
      </div>

      <UiLoading v-if="pending && !response" variant="section" label="Loading job descriptions..." />

      <UiEmptyState
        v-else-if="jds.length === 0"
        title="No job descriptions yet"
        description="Paste a job description, upload a PDF, or fetch a posting URL above to start."
      />

      <div v-else class="divide-y divide-(--glass-border)">
        <AdminCareerAiJdListRow
          v-for="jd in jds"
          :key="jd.id"
          :jd="jd"
          :busy="busyId === jd.id"
          @delete="handleDelete(jd)"
        />
      </div>

      <AdminInboxPagination
        v-if="total > 0"
        v-model:page="page"
        v-model:page-size="limit"
        :total="total"
        :page-size-options="PAGE_SIZE_OPTIONS"
      />
    </UiGlassCard>

    <AdminCareerAiExternalAiCopyModal
      v-model:open="copyModalOpen"
      default-preset="context-only"
      file-prefix="tara-profile"
    />
  </div>
</template>
