<script setup lang="ts">
import type { JournalPostDetailDto } from '@tara/contracts';
import { formatFullDate } from '~/utils/format';

const props = defineProps<{
  item: JournalPostDetailDto;
  linkedPrincipleCode?: string | null;
  busy?: boolean;
}>();

const emit = defineEmits<{
  toggle: [];
  edit: [];
  delete: [];
}>();

const evidenceSummary = computed(() => {
  const parts: string[] = [];
  if (props.item.projectEvidenceCount > 0) {
    parts.push(`${props.item.projectEvidenceCount} proj`);
  }
  if (props.item.experienceEvidenceCount > 0) {
    parts.push(`${props.item.experienceEvidenceCount} exp`);
  }
  return parts.join(' · ');
});
</script>

<template>
  <article
    class="group flex flex-col justify-between gap-4 py-4 first:pt-1 last:pb-1 sm:flex-row sm:items-center"
  >
    <div class="flex min-w-0 flex-1 items-start gap-3.5">
      <div
        class="hidden h-14 w-24 shrink-0 overflow-hidden rounded-xl border border-(--glass-border) bg-(--surface-subtle)/60 sm:flex sm:items-center sm:justify-center"
      >
        <img
          v-if="item.coverImage?.publicUrl"
          :src="item.coverImage.publicUrl"
          :alt="item.title"
          class="h-full w-full object-cover"
        />
        <UIcon
          v-else
          :name="item.kind === 'PRINCIPLE' ? 'i-lucide-shield-check' : 'i-lucide-book-open-text'"
          class="size-5 text-(--ink-muted)"
        />
      </div>

      <div class="min-w-0 flex-1 space-y-1.5">
        <div class="flex flex-wrap items-center gap-2">
          <h3 class="truncate text-sm font-semibold text-(--ink-primary) sm:text-base">
            {{ item.title }}
          </h3>
          <AdminStatusBadge :status="item.status" />
          <UBadge v-if="item.kind === 'PRINCIPLE'" size="xs" color="info" variant="soft">
            Principle Proof
          </UBadge>
          <UBadge v-if="linkedPrincipleCode" size="xs" color="neutral" variant="outline">
            Linked: {{ linkedPrincipleCode }}
          </UBadge>
          <UBadge v-if="item.featured" size="xs" color="primary" variant="soft">
            Featured
          </UBadge>
        </div>

        <p class="line-clamp-2 text-xs leading-relaxed text-(--ink-secondary)">
          {{ item.excerpt }}
        </p>

        <div class="flex flex-wrap items-center gap-3 font-mono text-[11px] text-(--ink-muted)">
          <span class="rounded border border-(--glass-border) px-1.5 py-0.5 text-(--accent-primary)">
            {{ item.category }}
          </span>
          <span>{{ item.readingTimeMinutes }} min read</span>
          <span v-if="evidenceSummary" class="text-(--accent-primary)">
            {{ evidenceSummary }}
          </span>
          <span>/journal/{{ item.slug }}</span>
          <span>
            {{
              item.publishedAt
                ? `Published ${formatFullDate(item.publishedAt)}`
                : `Updated ${formatFullDate(item.updatedAt)}`
            }}
          </span>
        </div>
      </div>
    </div>

    <AdminRowActions
      :status="item.status"
      :busy="busy"
      :view-to="`/journal/${item.slug}`"
      :delete-label="`Delete ${item.title}`"
      @toggle="emit('toggle')"
      @edit="emit('edit')"
      @delete="emit('delete')"
    />
  </article>
</template>
