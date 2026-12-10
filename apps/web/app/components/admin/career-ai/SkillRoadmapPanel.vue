<script setup lang="ts">
import type {
  RoadmapClassification,
  RoadmapPriority,
  SkillRoadmapItem,
} from '@tara/contracts';

const props = defineProps<{
  items: SkillRoadmapItem[];
}>();

const classificationFilter = ref<'ALL' | RoadmapClassification>('ALL');
const priorityFilter = ref<'ALL' | RoadmapPriority>('ALL');

const filteredItems = computed(() => {
  return props.items.filter((item) => {
    if (
      classificationFilter.value !== 'ALL' &&
      item.classification !== classificationFilter.value
    ) {
      return false;
    }
    if (priorityFilter.value !== 'ALL' && item.priority !== priorityFilter.value) {
      return false;
    }
    return true;
  });
});

function priorityColor(priority: RoadmapPriority): 'error' | 'warning' | 'info' {
  switch (priority) {
    case 'HIGH':
      return 'error';
    case 'MEDIUM':
      return 'warning';
    case 'LOW':
      return 'info';
  }
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap gap-1.5">
        <UButton
          v-for="cls in ['ALL', 'CORE_FOR_JD', 'SUPPORTING'] as const"
          :key="cls"
          size="xs"
          :color="classificationFilter === cls ? 'primary' : 'neutral'"
          :variant="classificationFilter === cls ? 'solid' : 'soft'"
          class="font-mono"
          @click="classificationFilter = cls"
        >
          {{ cls === 'ALL' ? 'All Roles' : cls.replace(/_/g, ' ') }}
        </UButton>
      </div>

      <div class="flex flex-wrap gap-1.5">
        <UButton
          v-for="prio in ['ALL', 'HIGH', 'MEDIUM', 'LOW'] as const"
          :key="prio"
          size="xs"
          :color="priorityFilter === prio ? 'primary' : 'neutral'"
          :variant="priorityFilter === prio ? 'solid' : 'soft'"
          class="font-mono"
          @click="priorityFilter = prio"
        >
          {{ prio === 'ALL' ? 'All Priorities' : prio }}
        </UButton>
      </div>
    </div>

    <div
      v-if="filteredItems.length === 0"
      class="rounded-xl border border-dashed border-(--glass-border) py-10 text-center text-xs text-(--ink-muted)"
    >
      No skill development recommendations match the selected filter.
    </div>

    <div v-else class="space-y-3">
      <div
        v-for="step in filteredItems"
        :key="`${step.learningOrder}-${step.skill}`"
        class="rounded-2xl border border-(--glass-border) bg-(--surface-elevated)/35 p-4"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2.5">
            <span
              class="flex h-7 w-7 items-center justify-center rounded-lg border border-(--glass-border) bg-(--surface-elevated) font-mono text-xs font-bold text-(--ink-primary)"
            >
              #{{ step.learningOrder }}
            </span>
            <h5 class="text-sm font-bold text-(--ink-primary)">
              {{ step.skill }}
            </h5>
            <UBadge :color="priorityColor(step.priority)" variant="subtle" size="xs" class="font-mono">
              {{ step.priority }}
            </UBadge>
            <UBadge
              :color="step.classification === 'CORE_FOR_JD' ? 'primary' : 'neutral'"
              variant="soft"
              size="xs"
              class="font-mono"
            >
              {{ step.classification === 'CORE_FOR_JD' ? 'CORE FOR JD' : 'SUPPORTING' }}
            </UBadge>
          </div>

          <div v-if="step.relatedReqIds.length > 0" class="flex flex-wrap gap-1">
            <UBadge
              v-for="reqId in step.relatedReqIds"
              :key="reqId"
              color="neutral"
              variant="outline"
              size="xs"
              class="font-mono"
            >
              {{ reqId }}
            </UBadge>
          </div>
        </div>

        <p class="mt-2.5 text-xs leading-relaxed text-(--ink-secondary)">
          {{ step.reason }}
        </p>

        <div class="mt-3 grid gap-2.5 border-t border-(--glass-border) pt-2.5 text-xs sm:grid-cols-2">
          <div>
            <span class="font-mono text-[11px] uppercase text-(--ink-muted)">
              Prerequisite:
            </span>
            <span class="text-(--ink-primary)">{{ step.prerequisiteKnowledge }}</span>
          </div>
          <div>
            <span class="font-mono text-[11px] uppercase text-(--ink-muted)">
              Expected Outcome:
            </span>
            <span class="text-(--ink-primary)">{{ step.expectedOutcome }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
