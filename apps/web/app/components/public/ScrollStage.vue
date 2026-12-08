<script setup lang="ts">
// Wraps the portfolio sections so the scroll choreography mounts only once they are rendered.
const stageRef = ref<HTMLElement | null>(null);

usePortfolioScroll(stageRef);
</script>

<template>
  <div ref="stageRef">
    <slot />
  </div>
</template>
