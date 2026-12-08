<script setup lang="ts">
import type {
  CertificationDto,
  EducationDto,
  ProfileDto,
  ProjectDto,
  SkillDto,
  WorkExperienceDto,
} from '@tara/contracts';
import { ApiClientError } from '~/types/api';

definePageMeta({
  layout: 'admin',
  middleware: 'auth',
});

useSeoMeta({
  title: 'Overview & Profile — TARA Admin',
  robots: 'noindex, nofollow',
});

const portfolio = usePortfolio();

interface AdminOverviewData {
  profile: ProfileDto | null;
  profileMissing: boolean;
  skills: SkillDto[];
  experiences: WorkExperienceDto[];
  projects: ProjectDto[];
  education: EducationDto[];
  certifications: CertificationDto[];
}

const {
  data: overview,
  pending,
  refresh,
} = await useAsyncData<AdminOverviewData>('admin-overview', async () => {
  const [profileRes, skillsRes, expRes, projRes, eduRes, certRes] = await Promise.allSettled([
    portfolio.getAdminProfile(),
    portfolio.listAdminSkills(),
    portfolio.listAdminExperiences(),
    portfolio.listAdminProjects(),
    portfolio.listAdminEducation(),
    portfolio.listAdminCertifications(),
  ]);

  let profile: ProfileDto | null = null;
  let profileMissing = false;
  if (profileRes.status === 'fulfilled') {
    profile = profileRes.value;
  } else if (
    profileRes.reason instanceof ApiClientError &&
    profileRes.reason.code === 'PROFILE_NOT_FOUND'
  ) {
    profileMissing = true;
  }

  return {
    profile,
    profileMissing,
    skills: skillsRes.status === 'fulfilled' ? skillsRes.value : [],
    experiences: expRes.status === 'fulfilled' ? expRes.value : [],
    projects: projRes.status === 'fulfilled' ? projRes.value : [],
    education: eduRes.status === 'fulfilled' ? eduRes.value : [],
    certifications: certRes.status === 'fulfilled' ? certRes.value : [],
  };
});
</script>

<template>
  <div class="space-y-6">
    <AdminOverviewHeader />

    <AdminOverviewStatsGrid
      :skills="overview?.skills ?? []"
      :experiences="overview?.experiences ?? []"
      :projects="overview?.projects ?? []"
      :education="overview?.education ?? []"
      :certifications="overview?.certifications ?? []"
    />

    <AdminOverviewProfileEditorCard
      :profile="overview?.profile ?? null"
      :profile-missing="overview?.profileMissing ?? false"
      :loading="pending && !overview"
      @saved="refresh()"
    />
  </div>
</template>
