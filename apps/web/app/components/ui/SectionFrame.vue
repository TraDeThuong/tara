<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    id?: string;
    maxWidth?: 'default' | 'narrow' | 'wide';
    spacious?: boolean;
    /** Make the section fill one viewport (minus the sticky site header) and act as a scroll-snap anchor. */
    fullscreen?: boolean;
    /** With `fullscreen`: also leave room for the site footer so it shares the last screen. */
    fitFooter?: boolean;
  }>(),
  {
    id: undefined,
    maxWidth: 'default',
    spacious: false,
    fullscreen: false,
    fitFooter: false,
  },
);

const paddingClass = computed(() => {
  if (props.fullscreen) {
    return 'py-10 sm:py-14';
  }
  return props.spacious ? 'py-12 sm:py-20' : 'py-8 sm:py-12';
});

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
    :class="[
      containerClass,
      paddingClass,
      fullscreen && (fitFooter ? 'section-viewport section-viewport--fit-footer' : 'section-viewport'),
    ]"
    :data-snap-section="fullscreen ? '' : undefined"
  >
    <slot />
  </section>
</template>
