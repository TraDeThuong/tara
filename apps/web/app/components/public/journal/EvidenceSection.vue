<script setup lang="ts">
import type {
  JournalExperienceEvidenceDto,
  JournalProjectEvidenceDto,
} from '@tara/contracts';
import { formatDateRange } from '~/utils/format';

const props = defineProps<{
  projectEvidences: JournalProjectEvidenceDto[];
  experienceEvidences: JournalExperienceEvidenceDto[];
}>();

const hasEvidences = computed(
  () => props.projectEvidences.length > 0 || props.experienceEvidences.length > 0,
);

const countSummary = computed(() => {
  const parts: string[] = [];
  if (props.projectEvidences.length > 0) {
    parts.push(
      `${props.projectEvidences.length} ${props.projectEvidences.length === 1 ? 'PROJECT' : 'PROJECTS'}`,
    );
  }
  if (props.experienceEvidences.length > 0) {
    parts.push(
      `${props.experienceEvidences.length} ${props.experienceEvidences.length === 1 ? 'ROLE' : 'ROLES'}`,
    );
  }
  return parts.join(' · ');
});
</script>

<template>
  <section v-if="hasEvidences" aria-label="Verified evidence in practice" class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-2 px-1">
      <div class="flex items-center gap-2.5">
        <span class="h-1.5 w-1.5 rounded-full bg-(--accent-primary) shadow-[0_0_8px_var(--accent-primary)]" />
        <h2 class="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-(--ink-primary)">
          Verified Evidence in Practice
        </h2>
      </div>
      <span class="font-mono text-[11px] uppercase tracking-[0.14em] text-(--accent-primary)">
        {{ countSummary }}
      </span>
    </div>

    <div class="grid gap-4 md:grid-cols-2">
      <!-- Project Evidence Cards -->
      <NuxtLink
        v-for="ev in projectEvidences"
        :key="`proj-${ev.projectId}`"
        :to="`/projects/${ev.slug}`"
        class="group block h-full rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-(--accent-primary)"
      >
        <UiGlassCard variant="hud" padding="md" interactive class="h-full">
          <div class="flex h-full flex-col justify-between gap-4">
            <div class="space-y-3">
              <div class="flex flex-wrap items-center gap-2">
                <span
                  class="rounded border border-(--glass-border-accent) bg-(--accent-primary)/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-(--accent-primary)"
                >
                  Project
                </span>
                <span
                  class="rounded border border-(--glass-border) bg-(--surface-subtle)/70 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-(--ink-secondary)"
                >
                  {{ ev.context }}
                </span>
                <span
                  v-if="ev.organization"
                  class="truncate font-mono text-[11px] text-(--ink-muted)"
                >
                  {{ ev.organization }}
                </span>
              </div>

              <div>
                <h3
                  class="font-display text-lg font-bold tracking-tight text-(--ink-primary) transition-colors group-hover:text-(--accent-primary)"
                >
                  {{ ev.title }}
                </h3>
                <p v-if="ev.role" class="mt-0.5 font-mono text-xs text-(--ink-muted)">
                  {{ ev.role }}
                </p>
              </div>

              <p
                v-if="ev.note"
                class="border-l-2 border-(--accent-primary)/70 pl-3 text-sm leading-relaxed text-(--ink-secondary)"
              >
                {{ ev.note }}
              </p>
              <p v-else class="line-clamp-3 text-sm leading-relaxed text-(--ink-secondary)">
                {{ ev.summary }}
              </p>

              <div v-if="ev.techStack.length > 0" class="flex flex-wrap gap-1.5">
                <span
                  v-for="tech in ev.techStack.slice(0, 4)"
                  :key="tech"
                  class="rounded-md border border-(--glass-border) bg-(--glass-bg)/60 px-2 py-0.5 font-mono text-[10px] text-(--ink-secondary)"
                >
                  {{ tech }}
                </span>
                <span
                  v-if="ev.techStack.length > 4"
                  class="rounded-md border border-(--glass-border) bg-(--glass-bg)/60 px-2 py-0.5 font-mono text-[10px] text-(--ink-muted)"
                >
                  +{{ ev.techStack.length - 4 }}
                </span>
              </div>
            </div>

            <div class="flex items-center justify-between border-t border-(--glass-border)/70 pt-3">
              <span class="truncate font-mono text-[11px] text-(--ink-muted)">
                /projects/{{ ev.slug }}
              </span>
              <span
                class="inline-flex shrink-0 items-center gap-1 font-mono text-xs font-semibold text-(--accent-primary)"
              >
                <span>View project case study</span>
                <span
                  aria-hidden="true"
                  class="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                >
                  ↗
                </span>
              </span>
            </div>
          </div>
        </UiGlassCard>
      </NuxtLink>

      <!-- Work Experience Evidence Cards -->
      <UiGlassCard
        v-for="ev in experienceEvidences"
        :key="`exp-${ev.workExperienceId}`"
        variant="hud"
        padding="md"
        class="h-full"
      >
        <div class="flex h-full flex-col justify-between gap-4">
          <div class="space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span
                class="rounded border border-(--glass-border-accent) bg-(--accent-primary)/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-(--accent-primary)"
              >
                Experience
              </span>
              <span class="font-mono text-[11px] text-(--ink-muted)">
                {{ formatDateRange(ev.startDate, ev.endDate, ev.isCurrent) }}
              </span>
            </div>

            <div>
              <h3 class="font-display text-lg font-bold tracking-tight text-(--ink-primary)">
                {{ ev.role }}
              </h3>
              <p class="mt-0.5 text-sm font-medium text-(--ink-secondary)">
                {{ ev.company }}
                <span v-if="ev.location || ev.workMode" class="font-normal text-(--ink-muted)">
                  · {{ [ev.location, ev.workMode].filter(Boolean).join(' · ') }}
                </span>
              </p>
            </div>

            <p
              v-if="ev.note"
              class="border-l-2 border-(--accent-primary)/70 pl-3 text-sm leading-relaxed text-(--ink-secondary)"
            >
              {{ ev.note }}
            </p>

            <div v-if="ev.techStack.length > 0" class="flex flex-wrap gap-1.5">
              <span
                v-for="tech in ev.techStack.slice(0, 4)"
                :key="tech"
                class="rounded-md border border-(--glass-border) bg-(--glass-bg)/60 px-2 py-0.5 font-mono text-[10px] text-(--ink-secondary)"
              >
                {{ tech }}
              </span>
              <span
                v-if="ev.techStack.length > 4"
                class="rounded-md border border-(--glass-border) bg-(--glass-bg)/60 px-2 py-0.5 font-mono text-[10px] text-(--ink-muted)"
              >
                +{{ ev.techStack.length - 4 }}
              </span>
            </div>
          </div>

          <div class="flex items-center justify-between border-t border-(--glass-border)/70 pt-3">
            <span class="font-mono text-[11px] text-(--ink-muted)">
              Verified Role
            </span>
            <NuxtLink
              to="/#experience"
              class="group inline-flex shrink-0 items-center gap-1 font-mono text-xs font-semibold text-(--accent-primary) hover:underline"
            >
              <span>View in Experience</span>
              <span
                aria-hidden="true"
                class="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              >
                ↗
              </span>
            </NuxtLink>
          </div>
        </div>
      </UiGlassCard>
    </div>
  </section>
</template>
