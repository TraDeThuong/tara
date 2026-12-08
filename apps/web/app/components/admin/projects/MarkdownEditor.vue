<script setup lang="ts">
import { renderSafeMarkdown } from '~/utils/markdown';

/** Write / Preview Markdown editor used for the project case-study description. */
withDefaults(
  defineProps<{
    placeholder?: string;
    rows?: number;
  }>(),
  {
    placeholder: '',
    rows: 10,
  },
);

const model = defineModel<string>({ required: true });

const tab = ref<'write' | 'preview'>('write');
const rendered = computed(() => renderSafeMarkdown(model.value));
</script>

<template>
  <div class="space-y-2">
    <div class="flex items-center gap-2">
      <UButton type="button" size="xs" :variant="tab === 'write' ? 'solid' : 'ghost'" @click="tab = 'write'">
        Write Markdown
      </UButton>
      <UButton
        type="button"
        size="xs"
        :variant="tab === 'preview' ? 'solid' : 'ghost'"
        @click="tab = 'preview'"
      >
        Preview
      </UButton>
    </div>

    <UTextarea
      v-if="tab === 'write'"
      v-model="model"
      :rows="rows"
      :placeholder="placeholder"
      class="w-full font-mono text-xs"
    />
    <div v-else class="min-h-48 rounded-xl border border-(--glass-border) bg-(--surface-subtle)/40 p-4">
      <div v-if="rendered" class="tara-prose" v-html="rendered" />
      <p v-else class="text-xs text-(--ink-muted)">Nothing to preview yet.</p>
    </div>
  </div>
</template>
