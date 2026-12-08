<script setup lang="ts" generic="TItem extends Record<string, unknown>">
import type { StructuredImportConfig } from '~/utils/portfolio-import';

/**
 * Page-level structured import (DEC-049): one object opens the create form pre-filled,
 * a list is created in one all-or-nothing bulk request.
 */
defineProps<{
  config: StructuredImportConfig<TItem>;
  bulkCreate: (items: TItem[]) => Promise<unknown>;
}>();

const open = defineModel<boolean>('open', { required: true });

const emit = defineEmits<{
  apply: [item: Partial<TItem>];
  created: [count: number];
}>();

function handleApply(item: Partial<TItem>) {
  open.value = false;
  emit('apply', item);
}

function handleCreated(count: number) {
  open.value = false;
  emit('created', count);
}
</script>

<template>
  <UModal
    v-model:open="open"
    :ui="{
      content:
        'border border-(--glass-border) bg-(--glass-bg-strong) backdrop-blur-2xl shadow-(--glass-shadow) sm:max-w-2xl',
      header: 'border-b border-(--glass-border) pb-4',
    }"
  >
    <template #header>
      <div class="space-y-1">
        <div class="flex items-center gap-2">
          <span
            class="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-(--accent-primary)/30 bg-(--accent-primary)/15 text-(--accent-primary)"
          >
            <UIcon name="i-lucide-braces" class="h-3.5 w-3.5" />
          </span>
          <h3 class="font-display text-lg font-extrabold tracking-tight text-(--ink-primary)">
            Import {{ config.pluralLabel }}
          </h3>
        </div>
        <p class="font-mono text-[11px] text-(--ink-muted)">
          Copy a template, fill it in anywhere, paste it back.
        </p>
      </div>
    </template>

    <template #body>
      <AdminImportPanel
        v-if="open"
        :config="config"
        allow-many
        :bulk-create="bulkCreate"
        @apply="handleApply"
        @created="handleCreated"
        @cancel="open = false"
      />
    </template>
  </UModal>
</template>
