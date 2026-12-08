<script setup lang="ts">
const { state, visible } = useLoadingOverlay();
</script>

<template>
  <Teleport to="body">
    <Transition name="tara-overlay-fade">
      <UiLoading
        v-if="visible"
        variant="overlay"
        size="lg"
        :eyebrow="state.eyebrow"
        :label="state.label"
        :description="state.description || undefined"
      />
    </Transition>
  </Teleport>
</template>

<style scoped>
.tara-overlay-fade-enter-active,
.tara-overlay-fade-leave-active {
  transition: opacity 0.2s ease;
}

.tara-overlay-fade-enter-from,
.tara-overlay-fade-leave-to {
  opacity: 0;
}
</style>
