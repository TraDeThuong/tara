<script setup lang="ts">
import type { CvBulletSource } from '@tara/contracts';

/** Shows which portfolio statement each generated bullet is based on, so the owner can check it. */
const props = defineProps<{
  sourceId: string;
  bullets: string[];
  sources?: CvBulletSource[];
}>();

const rows = computed(() =>
  props.bullets
    .map((bullet) => bullet.trim())
    .filter((bullet) => bullet.length > 0)
    .map((bullet) => ({
      bullet,
      facts:
        props.sources?.find((item) => item.sourceId === props.sourceId && item.bullet === bullet)
          ?.facts ?? [],
    })),
);
</script>

<template>
  <!-- CVs generated before sources existed have nothing to show. -->
  <details v-if="sources && rows.length > 0" class="text-xs">
    <summary class="cursor-pointer font-medium text-(--ink-secondary)">Check sources</summary>
    <ol class="mt-2 list-decimal space-y-2 pl-4">
      <li v-for="(row, index) in rows" :key="index" class="text-(--ink-primary)">
        {{ row.bullet }}
        <p v-for="fact in row.facts" :key="fact" class="mt-0.5 text-(--ink-muted)">
          From your portfolio: “{{ fact }}”
        </p>
        <p v-if="row.facts.length === 0" class="mt-0.5 text-(--ink-muted)">
          No AI source: copied from your portfolio or edited by you.
        </p>
      </li>
    </ol>
  </details>
</template>
