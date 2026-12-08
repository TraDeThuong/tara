<script setup lang="ts">
const route = useRoute();
// The Journal CTA closes the home page only; its height is included in --site-footer-h.
const showJournalCta = computed(() => route.path === '/');
</script>

<template>
  <footer class="px-4 pb-8 pt-4 sm:px-6 lg:px-8">
    <PublicJournalCta v-if="showJournalCta" class="mb-6" />

    <div
      class="glass-panel mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 rounded-2xl px-5 py-4 text-xs text-(--ink-muted) sm:flex-row"
    >
      <p class="font-mono">TARA // Personal Portfolio &amp; AI Career Platform</p>
      <p>Crystal Light &amp; Cosmic Ice Design System</p>
    </div>
  </footer>
</template>
