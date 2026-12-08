<script setup lang="ts">
defineProps<{
  visible: boolean;
}>();

const emit = defineEmits<{
  prev: [];
  next: [];
}>();
</script>

<template>
  <template v-if="visible">
    <button
      type="button"
      class="pointer-events-auto absolute left-0 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-(--glass-border-accent) bg-(--glass-bg-strong) text-(--ink-primary) shadow-[0_0_20px_-8px_var(--accent-glow)] transition-transform duration-200 hover:scale-105 hover:border-(--accent-primary) hover:text-(--accent-primary) sm:left-1"
      aria-label="Previous skill category"
      @click="emit('prev')"
    >
      <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
      </svg>
    </button>

    <button
      type="button"
      class="pointer-events-auto absolute right-0 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-(--glass-border-accent) bg-(--glass-bg-strong) text-(--ink-primary) shadow-[0_0_20px_-8px_var(--accent-glow)] transition-transform duration-200 hover:scale-105 hover:border-(--accent-primary) hover:text-(--accent-primary) sm:right-1"
      aria-label="Next skill category"
      @click="emit('next')"
    >
      <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
      </svg>
    </button>
  </template>
</template>
