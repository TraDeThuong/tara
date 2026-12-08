<script setup lang="ts">
/** Hero top row: availability badge and location pill. */
defineProps<{
  openToWork: boolean;
  location?: string | null;
}>();
</script>

<template>
  <div class="flex flex-wrap items-center gap-2.5">
    <UiStatusBadge
      :label="openToWork ? 'Open to Work' : 'Focused on Current Projects'"
      :tone="openToWork ? 'success' : 'accent'"
      :pulse="openToWork"
    />
    <span
      v-if="location"
      class="inline-flex items-center gap-1.5 rounded-full border border-(--glass-border) bg-(--glass-bg) px-3 py-1 font-mono text-[11px] text-(--ink-secondary)"
    >
      <svg
        class="h-3.5 w-3.5 text-(--accent-primary)"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        aria-hidden="true"
      >
        <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
        <circle cx="12" cy="10" r="3" />
      </svg>
      <span>{{ location }}</span>
    </span>
  </div>
</template>
