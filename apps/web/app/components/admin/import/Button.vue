<script setup lang="ts">
/** Page-header secondary action that opens the structured import modal (DEC-049). */
const emit = defineEmits<{
  click: [];
}>();
</script>

<template>
  <UButton
    size="md"
    variant="outline"
    color="neutral"
    icon="i-lucide-braces"
    class="rounded-xl! border-(--glass-border) bg-(--glass-bg)/65 px-4! py-2! text-sm backdrop-blur-md"
    @click="emit('click')"
  >
    Import YAML
  </UButton>
</template>
