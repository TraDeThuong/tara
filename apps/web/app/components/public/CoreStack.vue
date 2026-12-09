<script setup lang="ts">
import { SKILL_FEATURED_MAX, type SkillDto } from '@tara/contracts';

/**
 * Core Stack / Signature skills (DEC-050): the owner's top skills (`featured`, max 5),
 * so a recruiter sees the strongest stack before browsing the full matrix.
 *   - `hero`:  large glowing chips under the Hero headline
 *   - `strip`: one-line numbered HUD strip next to the Skills tier filter
 * Clicking a skill scrolls to #skills and focuses its category in the HUD.
 */
const props = withDefaults(
  defineProps<{
    skills: SkillDto[];
    variant?: 'hero' | 'strip';
  }>(),
  { variant: 'hero' },
);

const spotlight = useSkillSpotlight();

const coreSkills = computed(() =>
  props.skills.filter((skill) => skill.featured).slice(0, SKILL_FEATURED_MAX),
);

function pad(index: number) {
  return String(index + 1).padStart(2, '0');
}

/** The anchor itself scrolls (usePortfolioScroll handles #skills); this only targets the HUD. */
function focusSkill(skill: SkillDto) {
  spotlight.focus(skill.category);
}
</script>

<template>
  <div
    v-if="coreSkills.length > 0"
    :class="
      variant === 'hero'
        ? 'space-y-2.5'
        : 'core-strip inline-flex max-w-full items-center gap-3 overflow-hidden rounded-2xl border border-(--glass-border-accent)/60 bg-(--glass-bg)/70 py-1.5 pr-2 pl-3 backdrop-blur-md'
    "
  >
    <!-- HERO: label rail + large chips -->
    <template v-if="variant === 'hero'">
      <div class="flex items-center gap-3">
        <span class="font-mono text-[10px] font-semibold tracking-[0.24em] text-(--accent-primary) uppercase">
          Core Stack
        </span>
        <span aria-hidden="true" class="h-px max-w-48 flex-1 bg-gradient-to-r from-(--accent-primary)/60 to-transparent" />
      </div>
      <ul class="flex flex-wrap gap-2">
        <li v-for="skill in coreSkills" :key="skill.id">
          <a
            href="#skills"
            class="core-chip group inline-flex items-center gap-2 rounded-xl border border-(--accent-primary)/40 bg-(--glass-bg)/80 px-3.5 py-2 font-mono text-sm font-semibold text-(--ink-primary) backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-(--accent-primary)/80"
            :title="`${skill.name} · ${skill.category}`"
            @click="focusSkill(skill)"
          >
            <span
              aria-hidden="true"
              class="h-2 w-2 rotate-45 rounded-[2px] bg-(--accent-primary) shadow-[0_0_8px_var(--accent-primary)] transition-transform duration-300 group-hover:rotate-[225deg]"
            />
            {{ skill.name }}
          </a>
        </li>
      </ul>
    </template>

    <!-- STRIP: numbered HUD readout -->
    <template v-else>
      <span class="flex shrink-0 items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.2em] text-(--accent-primary) uppercase">
        <span aria-hidden="true" class="h-1.5 w-1.5 rotate-45 bg-(--accent-primary) shadow-[0_0_6px_var(--accent-primary)]" />
        Signature {{ pad(coreSkills.length - 1) }}
      </span>
      <span aria-hidden="true" class="h-4 w-px shrink-0 bg-(--glass-border)" />
      <ol class="flex min-w-0 items-center gap-1">
        <li v-for="(skill, index) in coreSkills" :key="skill.id" class="min-w-0">
          <a
            href="#skills"
            class="flex items-center gap-1.5 rounded-lg px-2 py-1 font-mono text-xs whitespace-nowrap text-(--ink-primary) transition-colors hover:bg-(--accent-primary)/12 hover:text-(--accent-primary)"
            :title="`${skill.name} · ${skill.category}`"
            @click="focusSkill(skill)"
          >
            <span class="text-[10px] text-(--ink-muted) tabular-nums">{{ pad(index) }}</span>
            <span class="truncate font-semibold">{{ skill.name }}</span>
          </a>
        </li>
      </ol>
    </template>
  </div>
</template>

<style scoped>
.core-chip {
  box-shadow:
    0 0 0 1px color-mix(in srgb, var(--accent-primary) 12%, transparent),
    0 6px 18px -8px var(--accent-glow),
    inset 0 1px 0 var(--glass-highlight);
}
.core-chip:hover {
  box-shadow:
    0 0 0 1px color-mix(in srgb, var(--accent-primary) 30%, transparent),
    0 10px 26px -8px var(--accent-glow),
    inset 0 1px 0 var(--glass-highlight);
}
.core-strip {
  box-shadow:
    0 8px 24px -14px var(--accent-glow),
    inset 0 1px 0 var(--glass-highlight);
}
</style>
