<script setup lang="ts">
import type { AppToastTone } from '~/composables/useAppToast';

/** Tone glyph for a toast. `.toast-svg-path` strokes are drawn in by useToastMotion. */
defineProps<{
  tone: AppToastTone;
}>();
</script>

<template>
  <!-- Success -->
  <svg
    v-if="tone === 'success'"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.4"
    stroke-linecap="round"
    stroke-linejoin="round"
    class="h-4 w-4"
  >
    <path class="toast-svg-path" d="M20 6 9 17l-5-5" />
  </svg>

  <!-- Error -->
  <svg
    v-else-if="tone === 'error'"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.2"
    stroke-linecap="round"
    stroke-linejoin="round"
    class="h-4 w-4"
  >
    <circle class="toast-svg-path" cx="12" cy="12" r="10" />
    <path class="toast-svg-path" d="m15 9-6 6" />
    <path class="toast-svg-path" d="m9 9 6 6" />
  </svg>

  <!-- Warning -->
  <svg
    v-else-if="tone === 'warning'"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.2"
    stroke-linecap="round"
    stroke-linejoin="round"
    class="h-4 w-4"
  >
    <path
      class="toast-svg-path"
      d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"
    />
    <path class="toast-svg-path" d="M12 9v4" />
    <path class="toast-svg-path" d="M12 17h.01" />
  </svg>

  <!-- Info -->
  <svg
    v-else
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.2"
    stroke-linecap="round"
    stroke-linejoin="round"
    class="h-4 w-4"
  >
    <circle class="toast-svg-path" cx="12" cy="12" r="10" />
    <path class="toast-svg-path" d="M12 16v-4" />
    <path class="toast-svg-path" d="M12 8h.01" />
  </svg>
</template>
