<script setup lang="ts">
/**
 * Demo access instructions (e.g. demo accounts) rendered as plain text with
 * line breaks preserved; never parsed as HTML or Markdown.
 */
defineProps<{
  note: string;
}>();
</script>

<template>
  <div
    class="rounded-xl border border-dashed border-(--accent-primary)/40 bg-(--accent-primary)/5 px-4 py-3"
  >
    <p class="mb-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-(--accent-primary)">
      Demo Access
    </p>
    <p class="whitespace-pre-line break-words font-mono text-xs leading-relaxed text-(--ink-primary)">
      {{ note }}
    </p>
  </div>
</template>
