<script setup lang="ts">
import type { CategoryNavStyle } from '~/components/ui/CategoryNav.vue';

withDefaults(
  defineProps<{
    styleVariant?: CategoryNavStyle;
  }>(),
  {
    styleVariant: 'hud-dock',
  },
);

const categories = useAdminCategories();
</script>

<template>
  <UiCategoryNav :items="categories" :style-variant="styleVariant" />
</template>
