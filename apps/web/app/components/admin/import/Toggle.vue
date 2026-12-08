<script setup lang="ts">
/** Header toggle between a form and its structured import panel (DEC-049). */
const active = defineModel<boolean>({ required: true });
</script>

<template>
  <UButton
    type="button"
    size="xs"
    :variant="active ? 'solid' : 'soft'"
    :color="active ? 'primary' : 'neutral'"
    :icon="active ? 'i-lucide-arrow-left' : 'i-lucide-braces'"
    class="shrink-0 font-mono"
    :aria-pressed="active"
    @click="active = !active"
  >
    {{ active ? 'Back to form' : 'Paste YAML' }}
  </UButton>
</template>
