<script setup lang="ts">
import type {
  CertificationDto,
  EducationDto,
  ProjectDto,
  SkillDto,
  WorkExperienceDto,
} from '@tara/contracts';
import type { StatMetricItem } from '~/components/ui/StatMetric.vue';

const props = defineProps<{
  skills: SkillDto[];
  experiences: WorkExperienceDto[];
  projects: ProjectDto[];
  education: EducationDto[];
  certifications: CertificationDto[];
}>();

const statsItems = computed<StatMetricItem[]>(() => {
  const credentials = [...props.education, ...props.certifications];
  const pubCount = <T extends { status: string }>(items: T[]) =>
    items.filter((item) => item.status === 'PUBLISHED').length;

  return [
    {
      value: `${pubCount(props.skills)} / ${props.skills.length}`,
      label: 'Published Skills',
      meta: 'SKILLS',
    },
    {
      value: `${pubCount(props.experiences)} / ${props.experiences.length}`,
      label: 'Published Experiences',
      meta: 'CAREER',
    },
    {
      value: `${pubCount(props.projects)} / ${props.projects.length}`,
      label: 'Published Projects',
      meta: 'PROJECTS',
    },
    {
      value: `${pubCount(credentials)} / ${credentials.length}`,
      label: 'Published Credentials',
      meta: 'EDU & CERTS',
    },
  ];
});

</script>

<template>
  <div class="space-y-6">
    <UiStatMetric :items="statsItems" style-variant="hud-counter" />
  </div>
</template>
