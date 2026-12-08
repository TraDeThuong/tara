<script setup lang="ts">
import type { ProjectDto } from '@tara/contracts';
import type { StatMetricItem } from '~/components/ui/StatMetric.vue';

// Portfolio metrics across every project record (draft included).
const props = defineProps<{
  projects: ProjectDto[];
}>();

const statsItems = computed<StatMetricItem[]>(() => {
  const list = props.projects;
  const published = list.filter((p) => p.status === 'PUBLISHED').length;
  const featured = list.filter((p) => p.featured).length;
  const withVideo = list.filter((p) => Boolean(p.videoUrl)).length;
  const withLive = list.filter((p) => Boolean(p.liveUrl)).length;
  const withRepo = list.filter((p) => Boolean(p.repoUrl)).length;

  // Count tech usage case-insensitively, keep the first spelling for display.
  const techUsage = new Map<string, { name: string; count: number }>();
  for (const tech of list.flatMap((p) => p.techStack)) {
    const name = tech.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const entry = techUsage.get(key);
    if (entry) entry.count++;
    else techUsage.set(key, { name, count: 1 });
  }
  const topTech = [...techUsage.values()].sort((a, b) => b.count - a.count)[0];

  return [
    {
      value: `${list.length}`,
      label: 'Total Projects',
      meta: `${published} PUBLISHED`,
    },
    {
      value: `${featured}`,
      label: 'Featured Projects',
      meta: `${withVideo} WITH VIDEO`,
    },
    {
      value: `${withLive}`,
      label: 'Live Demos',
      meta: `${withRepo} WITH REPO`,
    },
    {
      value: `${techUsage.size}`,
      label: 'Technologies Used',
      meta: topTech ? `TOP: ${topTech.name.toUpperCase()}` : 'NO DATA',
    },
  ];
});
</script>

<template>
  <UiStatMetric v-if="projects.length > 0" :items="statsItems" style-variant="hud-counter" />
</template>
