<script setup lang="ts">
/** Numbered list of what the owner personally delivered on the project. */
defineProps<{
  items: string[];
}>();
</script>

<template>
  <ol class="space-y-2">
    <li
      v-for="(item, idx) in items"
      :key="`${idx}-${item}`"
      class="flex gap-3 rounded-lg border border-(--glass-border)/60 bg-(--glass-bg)/30 px-3.5 py-2.5 text-sm leading-relaxed text-(--ink-secondary)"
    >
      <span class="shrink-0 pt-0.5 font-mono text-[10px] text-(--accent-primary)">
        {{ String(idx + 1).padStart(2, '0') }}
      </span>
      <span>{{ item }}</span>
    </li>
  </ol>
</template>
