<script setup lang="ts">
import type { CreateProjectBody } from '@tara/contracts';
import { ApiClientError } from '~/types/api';

definePageMeta({
  layout: 'admin',
  middleware: 'auth',
});

useSeoMeta({
  title: 'New Project — TARA Admin',
  robots: 'noindex, nofollow',
});

const toast = useAppToast();
const portfolio = usePortfolio();

// Single structured-import project handed over from the list page (DEC-049); consumed once.
const importDraftState = useProjectImportDraft();
const importDraft = importDraftState.value;
importDraftState.value = null;

const saving = ref(false);
const submitError = ref<string | null>(null);

async function handleCreate(payload: CreateProjectBody) {
  if (saving.value) return;
  saving.value = true;
  submitError.value = null;
  try {
    await portfolio.createAdminProject(payload);
    toast.success('Project created');
    await navigateTo('/admin/projects');
  } catch (err) {
    if (err instanceof ApiClientError && err.code === 'CONFLICT') {
      submitError.value = err.message || 'A project with this slug already exists.';
    } else if (err instanceof ApiClientError) {
      submitError.value = err.message;
    } else {
      submitError.value = 'Unable to create project.';
    }
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="space-y-5">
    <AdminPageHeader
      title="Create"
      title-accent="Project Case Study"
      description="Draft a new case study with stack tags, repo/live links, and an optional demo video."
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
    </AdminPageHeader>

    <UiGlassCard variant="crystal" padding="lg">
      <AdminProjectsForm
        :saving="saving"
        :submit-error="submitError"
        submit-label="Create Project"
        :draft="importDraft"
        @submit="handleCreate"
        @cancel="navigateTo('/admin/projects')"
      />
    </UiGlassCard>
  </div>
</template>
