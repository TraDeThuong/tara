<script setup lang="ts">
import type { EvidenceItem, StructuredJd } from '@tara/contracts';
import { resolveSnapshotEntity } from '~/utils/career-ai-format';

const props = defineProps<{
  evidence: EvidenceItem | null;
  structuredJd: StructuredJd | null;
  snapshotJson: Record<string, unknown>;
}>();

const open = defineModel<boolean>('open', { default: false });

const linkedRequirement = computed(() => {
  if (!props.evidence || !props.structuredJd) return null;
  return (
    props.structuredJd.requirements.find(
      (req) => req.reqId === props.evidence?.requirementId,
    ) ?? null
  );
});

const resolvedEntity = computed(() => {
  if (!props.evidence) return null;
  return resolveSnapshotEntity(
    props.snapshotJson,
    props.evidence.sourceType,
    props.evidence.sourceId,
  );
});
</script>

<template>
  <USlideover
    v-model:open="open"
    side="right"
    :title="evidence ? `Evidence ${evidence.evidenceId}` : 'Evidence Grounding'"
    :description="
      evidence
        ? `Verified snapshot proof linked to ${evidence.requirementId}`
        : undefined
    "
  >
    <template #body>
      <div v-if="evidence" class="space-y-5">
        <div class="flex flex-wrap items-center gap-2">
          <UBadge color="primary" variant="subtle" class="font-mono font-semibold">
            {{ evidence.evidenceId }}
          </UBadge>
          <UBadge color="neutral" variant="soft" class="font-mono">
            {{ evidence.requirementId }}
          </UBadge>
          <UBadge color="success" variant="subtle" class="font-mono">
            <UIcon name="i-lucide-shield-check" class="mr-1 h-3.5 w-3.5" />
            {{ evidence.sourceType }}
          </UBadge>
        </div>

        <div class="rounded-xl border border-(--glass-border) bg-(--surface-elevated)/50 p-3.5">
          <p class="font-mono text-[11px] font-semibold uppercase tracking-wider text-(--ink-muted)">
            Canonical Snapshot Source UUID
          </p>
          <p class="mt-1 break-all font-mono text-xs text-(--ink-primary)">
            {{ evidence.sourceId }}
          </p>
        </div>

        <div v-if="linkedRequirement" class="space-y-1.5">
          <p class="font-mono text-[11px] font-semibold uppercase tracking-wider text-(--ink-muted)">
            Target JD Requirement
          </p>
          <div class="rounded-xl border border-(--glass-border) bg-(--surface-elevated)/30 p-3.5">
            <div class="mb-1.5 flex items-center gap-2">
              <UBadge
                :color="linkedRequirement.importance === 'MANDATORY' ? 'warning' : 'info'"
                variant="subtle"
                size="xs"
              >
                {{ linkedRequirement.importance }}
              </UBadge>
              <span class="font-mono text-[11px] text-(--ink-muted)">
                {{ linkedRequirement.category }}
              </span>
            </div>
            <p class="text-sm leading-relaxed text-(--ink-primary)">
              {{ linkedRequirement.statement }}
            </p>
          </div>
        </div>

        <div class="space-y-1.5">
          <p class="font-mono text-[11px] font-semibold uppercase tracking-wider text-(--ink-muted)">
            Quoted Snapshot Snippet
          </p>
          <blockquote
            class="rounded-xl border-l-2 border-primary-500 bg-(--surface-elevated)/40 px-4 py-3 text-sm italic leading-relaxed text-(--ink-primary)"
          >
            "{{ evidence.quotedSnippet }}"
          </blockquote>
        </div>

        <div class="space-y-1.5">
          <p class="font-mono text-[11px] font-semibold uppercase tracking-wider text-(--ink-muted)">
            Connection Explanation
          </p>
          <p class="text-sm leading-relaxed text-(--ink-secondary)">
            {{ evidence.connectionExplanation }}
          </p>
        </div>

        <div
          v-if="resolvedEntity"
          class="space-y-2 rounded-xl border border-(--glass-border) bg-(--surface-elevated)/40 p-4"
        >
          <div class="flex items-center justify-between gap-2">
            <p class="font-mono text-[11px] font-semibold uppercase tracking-wider text-(--ink-muted)">
              Snapshot Record Preview
            </p>
            <UButton
              :to="resolvedEntity.adminRoute"
              size="xs"
              color="neutral"
              variant="ghost"
              trailing-icon="i-lucide-arrow-up-right"
            >
              Open in CMS
            </UButton>
          </div>
          <p class="font-semibold text-(--ink-primary)">
            {{ resolvedEntity.title }}
          </p>
          <p v-if="resolvedEntity.subtitle" class="text-xs text-(--ink-muted)">
            {{ resolvedEntity.subtitle }}
          </p>
          <ul
            v-if="resolvedEntity.details.length > 0"
            class="mt-2 list-disc space-y-1 pl-4 text-xs text-(--ink-secondary)"
          >
            <li v-for="(detail, index) in resolvedEntity.details" :key="index">
              {{ detail }}
            </li>
          </ul>
        </div>
      </div>
    </template>
  </USlideover>
</template>
