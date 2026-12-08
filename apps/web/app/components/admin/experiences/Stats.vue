<script setup lang="ts">
import type { WorkExperienceDto } from '@tara/contracts';
import type { StatMetricItem } from '~/components/ui/StatMetric.vue';

const props = defineProps<{
  experiences: WorkExperienceDto[];
}>();

const MS_PER_YEAR = 365.25 * 24 * 60 * 60 * 1000;

// Career metrics are derived from every experience record (draft included),
// so the admin sees the full picture before publishing.
const statsItems = computed<StatMetricItem[]>(() => {
  const now = Date.now();
  const ranges = props.experiences
    .map((exp) => {
      const start = Date.parse(exp.startDate);
      const end = exp.isCurrent || !exp.endDate ? now : Date.parse(exp.endDate);
      return { start, end: Math.min(end, now) };
    })
    .filter((r) => !Number.isNaN(r.start) && !Number.isNaN(r.end) && r.end > r.start)
    .sort((a, b) => a.start - b.start);

  // Merge overlapping ranges so concurrent jobs are not double-counted.
  let totalMs = 0;
  let cursor: { start: number; end: number } | null = null;
  for (const r of ranges) {
    if (cursor && r.start <= cursor.end) {
      cursor.end = Math.max(cursor.end, r.end);
    } else {
      if (cursor) totalMs += cursor.end - cursor.start;
      cursor = { ...r };
    }
  }
  if (cursor) totalMs += cursor.end - cursor.start;

  const companyKey = (name: string) => name.trim().toLowerCase();
  const companies = new Set(props.experiences.map((e) => companyKey(e.company)));
  const currentCompanies = new Set(
    props.experiences.filter((e) => e.isCurrent).map((e) => companyKey(e.company)),
  );
  const techStack = new Set(
    props.experiences.flatMap((e) => e.techStack.map((t) => t.trim().toLowerCase())).filter(Boolean),
  );

  const totalYears = totalMs / MS_PER_YEAR;
  const avgTenure = companies.size > 0 ? totalYears / companies.size : 0;
  const firstStart = ranges[0]?.start;

  return [
    {
      value: `${totalYears.toFixed(1)} yrs`,
      label: 'Total Experience',
      meta: firstStart ? `SINCE ${new Date(firstStart).getFullYear()}` : 'NO DATA',
    },
    {
      value: `${companies.size}`,
      label: 'Companies Worked',
      meta: `${currentCompanies.size} CURRENT`,
    },
    {
      value: `${avgTenure.toFixed(1)} yrs`,
      label: 'Avg. Tenure / Company',
      meta: `${props.experiences.length} ROLES`,
    },
    {
      value: `${techStack.size}`,
      label: 'Technologies Used',
      meta: 'FROM EXPERIENCE',
    },
  ];
});
</script>

<template>
  <UiStatMetric v-if="experiences.length > 0" :items="statsItems" style-variant="hud-counter" />
</template>
