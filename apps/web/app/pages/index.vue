<script setup lang="ts">
const { getPublicPortfolio } = usePortfolio();

const {
  data: portfolio,
  error,
  status,
  refresh,
} = await useAsyncData('public-portfolio', () => getPublicPortfolio());

useSeoMeta({
  title: () =>
    portfolio.value
      ? `${portfolio.value.profile.fullName} — ${portfolio.value.profile.headline}`
      : 'TARA — Personal Portfolio & AI Career Platform',
  description: () =>
    portfolio.value?.profile.bioShort ||
    'Personal portfolio showcasing technical skills, work experience, projects, education, and certifications.',
  ogTitle: () =>
    portfolio.value
      ? `${portfolio.value.profile.fullName} — ${portfolio.value.profile.headline}`
      : 'TARA — Personal Portfolio',
  ogDescription: () =>
    portfolio.value?.profile.bioShort ||
    'Personal portfolio showcasing technical skills, work experience, projects, education, and certifications.',
  ogImage: () => portfolio.value?.profile.avatar?.publicUrl ?? undefined,
});
</script>

<template>
  <div>
    <UiSectionFrame v-if="status === 'pending' && !portfolio" spacious>
      <UiGlassCard variant="crystal" padding="lg">
        <UiLoading
          variant="section"
          eyebrow="Loading Portfolio"
          description="Fetching published profile, skills, experience, and project case studies..."
        />
      </UiGlassCard>
    </UiSectionFrame>

    <PublicPortfolioError v-else-if="error && !portfolio" :message="error.message" @retry="refresh()" />

    <PublicScrollStage v-else-if="portfolio">
      <PublicHeroBioSection :profile="portfolio.profile" :skills="portfolio.skills" />
      <PublicSkillsSection :skills="portfolio.skills" />
      <PublicExperienceSection :experiences="portfolio.experiences" />
      <PublicProjectsSection :projects="portfolio.projects" />
      <PublicEducationSection :education="portfolio.education" />
      <PublicCertificationsSection :certifications="portfolio.certifications" />

      <PublicContactSection :contact-email="portfolio.profile.contactEmail" />
    </PublicScrollStage>
  </div>
</template>
