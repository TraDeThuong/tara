<script setup lang="ts">
import type { EducationDto } from '@tara/contracts';
import { formatDateRange } from '~/utils/format';

/** One education entry: degree, institution, period and highlights. */
defineProps<{
  item: EducationDto;
}>();
</script>

<template>
  <div class="rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/50 p-4">
    <div class="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h4 class="font-display text-base font-bold text-(--ink-primary)">
          {{ item.degree }}
          <span v-if="item.fieldOfStudy" class="font-normal text-(--ink-secondary)">
            · {{ item.fieldOfStudy }}
          </span>
        </h4>
        <p class="mt-0.5 text-sm font-medium text-(--accent-primary)">
          {{ item.institution }}
        </p>
      </div>
      <span class="font-mono text-[11px] text-(--ink-muted)">
        {{ formatDateRange(item.startDate, item.endDate, item.isCurrent) }}
      </span>
    </div>

    <ul
      v-if="item.highlights.length > 0"
      class="mt-3 space-y-1.5 text-xs leading-relaxed text-(--ink-secondary)"
    >
      <li
        v-for="(highlight, idx) in item.highlights"
        :key="idx"
        class="flex items-start gap-2"
      >
        <span
          aria-hidden="true"
          class="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-(--accent-primary)"
        />
        <span>{{ highlight }}</span>
      </li>
    </ul>
  </div>
</template>
