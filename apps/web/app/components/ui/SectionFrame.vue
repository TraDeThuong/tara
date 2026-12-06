<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    id?: string;
    maxWidth?: 'default' | 'narrow' | 'wide';
    spacious?: boolean;
  }>(),
  {
    id: undefined,
    maxWidth: 'default',
    spacious: false,
  },
);

const containerClass = computed(() => {
  switch (props.maxWidth) {
    case 'narrow':
      return 'max-w-4xl';
    case 'wide':
      return 'max-w-7xl';
    case 'default':
    default:
      return 'max-w-6xl';
  }
});
</script>

<template>
  <section
    :id="id"
    class="relative mx-auto w-full px-4 sm:px-6 lg:px-8"
    :class="[containerClass, spacious ? 'py-16 sm:py-24' : 'py-10 sm:py-16']"
  >
    <slot />
  </section>
</template>
