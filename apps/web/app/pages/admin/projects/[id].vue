<script setup lang="ts">
import type { CreateProjectBody } from '@tara/contracts';
import { ApiClientError } from '~/types/api';

definePageMeta({
  layout: 'admin',
  middleware: 'auth',
});

useSeoMeta({
  title: 'Edit Project — TARA Admin',
  robots: 'noindex, nofollow',
});

const route = useRoute();
const toast = useAppToast();
const portfolio = usePortfolio();

const projectId = computed(() => String(route.params.id ?? '').trim());

const {
  data: project,
  pending,
  error: loadError,
  refresh,
} = await useAsyncData(
  () => `admin-project-${projectId.value}`,
  () => portfolio.getAdminProject(projectId.value),
  { watch: [projectId] },
);

const saving = ref(false);
const submitError = ref<string | null>(null);

async function handleUpdate(payload: CreateProjectBody) {
  if (saving.value || !project.value) return;
  saving.value = true;
  submitError.value = null;
  try {
    await portfolio.updateAdminProject(project.value.id, payload);
    await refresh();
    toast.success('Project updated');
    await navigateTo('/admin/projects');
  } catch (err) {
    if (err instanceof ApiClientError && err.code === 'CONFLICT') {
      submitError.value = err.message || 'A project with this slug already exists.';
    } else if (err instanceof ApiClientError) {
      submitError.value = err.message;
    } else {
      submitError.value = 'Unable to update project.';
    }
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="space-y-5">
    <AdminPageHeader
      title="Edit"
      :title-accent="project?.title || 'Project'"
      description="Update the case study content, links, media, and publish status."
    >
      <UButton
        to="/admin/projects"
        variant="outline"
        color="neutral"
        icon="i-lucide-arrow-left"
        class="rounded-xl! border-(--glass-border) bg-(--glass-bg)/65 px-4! py-2! text-sm backdrop-blur-md"
      >
        Back to Projects
      </UButton>

      <UButton
        v-if="project?.status === 'PUBLISHED'"
        :to="`/projects/${project.slug}`"
        target="_blank"
        variant="outline"
        color="neutral"
        icon="i-lucide-external-link"
        class="rounded-xl! border-(--glass-border) bg-(--glass-bg)/65 px-4! py-2! text-sm backdrop-blur-md"
      >
        View Public Page
      </UButton>
    </AdminPageHeader>

    <UiGlassCard variant="crystal" padding="lg">
      <UiLoading v-if="pending && !project" variant="section" label="Loading project..." />

      <UAlert
        v-else-if="loadError || !project"
        color="error"
        variant="soft"
        icon="i-lucide-alert-circle"
        title="Project not found"
        :description="loadError?.message || 'Unable to load the requested project.'"
      />

      <AdminProjectsForm
        v-else
        :initial-project="project"
        :saving="saving"
        :submit-error="submitError"
        submit-label="Save Changes"
        @submit="handleUpdate"
        @cancel="navigateTo('/admin/projects')"
      />
    </UiGlassCard>
  </div>
</template>
