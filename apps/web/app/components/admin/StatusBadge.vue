<script setup lang="ts">
import type { ContentStatus } from '@tara/contracts';

/** PUBLISHED / DRAFT badge used across admin CMS list rows. */
defineProps<{
  status: ContentStatus;
}>();
</script>

<template>
  <UBadge :color="status === 'PUBLISHED' ? 'success' : 'warning'" variant="subtle" size="xs">
    {{ status }}
  </UBadge>
</template>
