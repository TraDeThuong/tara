<script setup lang="ts">
import type { CompatibilityReport } from '@tara/contracts';

defineProps<{
  report: CompatibilityReport;
}>();
</script>

<template>
  <div class="space-y-5">
    <!-- Sections 7 & 8: Experience & Technical Skills Gap Analysis -->
    <div class="grid gap-4 lg:grid-cols-2">
      <div class="rounded-2xl border border-(--glass-border) bg-(--surface-elevated)/35 p-5">
        <h4 class="font-display text-sm font-bold text-(--ink-primary)">
          07 // Experience Gap Analysis
        </h4>
        <dl class="mt-3 space-y-2.5 text-xs">
          <div>
            <dt class="font-mono uppercase tracking-wider text-(--ink-muted)">
              Years Assessment
            </dt>
            <dd class="mt-0.5 text-sm text-(--ink-primary)">
              {{ report.experienceGapAnalysis.yearsAssessment }}
            </dd>
          </div>
          <div>
            <dt class="font-mono uppercase tracking-wider text-(--ink-muted)">
              Seniority Alignment
            </dt>
            <dd class="mt-0.5 text-sm text-(--ink-primary)">
              {{ report.experienceGapAnalysis.seniorityAlignment }}
            </dd>
          </div>
          <div>
            <dt class="font-mono uppercase tracking-wider text-(--ink-muted)">
              Summary
            </dt>
            <dd class="mt-0.5 leading-relaxed text-(--ink-secondary)">
              {{ report.experienceGapAnalysis.summary }}
            </dd>
          </div>
          <div v-if="report.experienceGapAnalysis.domainGaps.length > 0">
            <dt class="font-mono uppercase tracking-wider text-(--ink-muted)">
              Domain Gaps
            </dt>
            <dd class="mt-1.5 flex flex-wrap gap-1.5">
              <UBadge
                v-for="gap in report.experienceGapAnalysis.domainGaps"
                :key="gap"
                color="warning"
                variant="soft"
                size="xs"
              >
                {{ gap }}
              </UBadge>
            </dd>
          </div>
        </dl>
      </div>

      <div class="rounded-2xl border border-(--glass-border) bg-(--surface-elevated)/35 p-5">
        <h4 class="font-display text-sm font-bold text-(--ink-primary)">
          08 // Technical Skills Gap Matrix
        </h4>
        <div class="mt-3 space-y-3 text-xs">
          <div>
            <p class="font-mono uppercase tracking-wider text-emerald-500">
              Matched ({{ report.technicalSkillsGapAnalysis.matched.length }})
            </p>
            <div class="mt-1.5 flex flex-wrap gap-1.5">
              <UBadge
                v-for="skill in report.technicalSkillsGapAnalysis.matched"
                :key="skill"
                color="success"
                variant="subtle"
                size="xs"
              >
                {{ skill }}
              </UBadge>
              <span
                v-if="report.technicalSkillsGapAnalysis.matched.length === 0"
                class="text-(--ink-muted)"
              >
                None listed
              </span>
            </div>
          </div>

          <div>
            <p class="font-mono uppercase tracking-wider text-amber-500">
              Partial / Adjacent ({{ report.technicalSkillsGapAnalysis.partial.length }})
            </p>
            <div class="mt-1.5 flex flex-wrap gap-1.5">
              <UBadge
                v-for="skill in report.technicalSkillsGapAnalysis.partial"
                :key="skill"
                color="warning"
                variant="subtle"
                size="xs"
              >
                {{ skill }}
              </UBadge>
              <span
                v-if="report.technicalSkillsGapAnalysis.partial.length === 0"
                class="text-(--ink-muted)"
              >
                None listed
              </span>
            </div>
          </div>

          <div>
            <p class="font-mono uppercase tracking-wider text-rose-500">
              Missing ({{ report.technicalSkillsGapAnalysis.missing.length }})
            </p>
            <div class="mt-1.5 flex flex-wrap gap-1.5">
              <UBadge
                v-for="skill in report.technicalSkillsGapAnalysis.missing"
                :key="skill"
                color="error"
                variant="subtle"
                size="xs"
              >
                {{ skill }}
              </UBadge>
              <span
                v-if="report.technicalSkillsGapAnalysis.missing.length === 0"
                class="text-(--ink-muted)"
              >
                None listed
              </span>
            </div>
          </div>

          <div v-if="report.technicalSkillsGapAnalysis.overqualified.length > 0">
            <p class="font-mono uppercase tracking-wider text-sky-400">
              Exceeds Baseline ({{ report.technicalSkillsGapAnalysis.overqualified.length }})
            </p>
            <div class="mt-1.5 flex flex-wrap gap-1.5">
              <UBadge
                v-for="skill in report.technicalSkillsGapAnalysis.overqualified"
                :key="skill"
                color="info"
                variant="soft"
                size="xs"
              >
                {{ skill }}
              </UBadge>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Sections 9, 10 & 11: Projects, Education/Certs, Language/Soft Skills -->
    <div class="grid gap-4 lg:grid-cols-3">
      <div class="rounded-2xl border border-(--glass-border) bg-(--surface-elevated)/35 p-5">
        <h4 class="font-display text-sm font-bold text-(--ink-primary)">
          09 // Project Relevance
        </h4>
        <p class="mt-2.5 text-xs leading-relaxed text-(--ink-secondary)">
          {{ report.projectRelevanceAnalysis.summary }}
        </p>
        <div
          v-if="report.projectRelevanceAnalysis.relevantProjects.length > 0"
          class="mt-3 space-y-1"
        >
          <p class="font-mono text-[11px] uppercase text-(--ink-muted)">
            Relevant Projects
          </p>
          <ul class="list-disc space-y-1 pl-4 text-xs text-(--ink-primary)">
            <li
              v-for="proj in report.projectRelevanceAnalysis.relevantProjects"
              :key="proj"
            >
              {{ proj }}
            </li>
          </ul>
        </div>
        <div
          v-if="report.projectRelevanceAnalysis.missingProjectProof.length > 0"
          class="mt-3 space-y-1"
        >
          <p class="font-mono text-[11px] uppercase text-amber-500">
            Missing Project Proof
          </p>
          <ul class="list-disc space-y-1 pl-4 text-xs text-(--ink-secondary)">
            <li
              v-for="proof in report.projectRelevanceAnalysis.missingProjectProof"
              :key="proof"
            >
              {{ proof }}
            </li>
          </ul>
        </div>
      </div>

      <div class="rounded-2xl border border-(--glass-border) bg-(--surface-elevated)/35 p-5">
        <h4 class="font-display text-sm font-bold text-(--ink-primary)">
          10 // Education & Certifications
        </h4>
        <UBadge color="neutral" variant="subtle" size="xs" class="mt-2.5 font-mono">
          {{ report.educationCertificationMatch.status }}
        </UBadge>
        <p class="mt-2.5 text-xs leading-relaxed text-(--ink-primary)">
          {{ report.educationCertificationMatch.details }}
        </p>
        <p class="mt-2 text-xs leading-relaxed text-(--ink-secondary)">
          {{ report.educationCertificationMatch.notes }}
        </p>
      </div>

      <div class="rounded-2xl border border-(--glass-border) bg-(--surface-elevated)/35 p-5">
        <h4 class="font-display text-sm font-bold text-(--ink-primary)">
          11 // Language & Soft Skills
        </h4>
        <div class="mt-2.5 space-y-2 text-xs">
          <div>
            <span class="font-mono uppercase text-(--ink-muted)">Language: </span>
            <span class="text-(--ink-primary)">
              {{ report.languageSoftSkillsAssessment.languageStatus }}
            </span>
          </div>
          <div>
            <span class="font-mono uppercase text-(--ink-muted)">Soft Skills: </span>
            <span class="text-(--ink-primary)">
              {{ report.languageSoftSkillsAssessment.softSkillsStatus }}
            </span>
          </div>
          <p class="pt-1 leading-relaxed text-(--ink-secondary)">
            {{ report.languageSoftSkillsAssessment.notes }}
          </p>
        </div>
      </div>
    </div>

    <!-- Sections 12, 13 & 14: Strengths, Weaknesses & Recommendations -->
    <div class="grid gap-4 lg:grid-cols-3">
      <div class="rounded-2xl border border-(--glass-border) bg-(--surface-elevated)/35 p-5">
        <h4 class="font-display text-sm font-bold text-emerald-500">
          12 // Grounded Strengths
        </h4>
        <ul class="mt-3 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-(--ink-secondary)">
          <li v-for="(item, idx) in report.strengths" :key="idx">
            {{ item }}
          </li>
        </ul>
      </div>

      <div class="rounded-2xl border border-(--glass-border) bg-(--surface-elevated)/35 p-5">
        <h4 class="font-display text-sm font-bold text-rose-500">
          13 // Key Weaknesses
        </h4>
        <ul class="mt-3 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-(--ink-secondary)">
          <li v-for="(item, idx) in report.weaknesses" :key="idx">
            {{ item }}
          </li>
        </ul>
      </div>

      <div class="rounded-2xl border border-(--glass-border) bg-(--surface-elevated)/35 p-5">
        <h4 class="font-display text-sm font-bold text-sky-400">
          14 // Improvement Actions
        </h4>
        <ul class="mt-3 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-(--ink-secondary)">
          <li v-for="(item, idx) in report.improvementRecommendations" :key="idx">
            {{ item }}
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>
