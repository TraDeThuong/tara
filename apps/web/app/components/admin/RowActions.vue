<script setup lang="ts">
import type { ContentStatus } from '@tara/contracts';

/**
 * Shared action cluster for admin CMS list rows:
 *   [View (optional)] [Publish/Unpublish] [Edit] [Delete]
 * Pass `editTo` to render Edit as a link, otherwise listen to `@edit`.
 */
withDefaults(
  defineProps<{
    status: ContentStatus;
    busy?: boolean;
    /** Public URL; shown as a "View" link only while PUBLISHED. */
    viewTo?: string;
    editTo?: string;
    /** Accessible label for the icon-only delete button. */
    deleteLabel?: string;
  }>(),
  {
    busy: false,
    viewTo: undefined,
    editTo: undefined,
    deleteLabel: 'Delete',
  },
);

const emit = defineEmits<{
  toggle: [];
  edit: [];
  delete: [];
}>();
</script>

<template>
  <div class="flex shrink-0 flex-wrap items-center gap-2">
    <UButton
      v-if="viewTo && status === 'PUBLISHED'"
      :to="viewTo"
      target="_blank"
      size="xs"
      variant="ghost"
      color="neutral"
      icon="i-lucide-external-link"
    >
      View
    </UButton>
    <UButton
      size="xs"
      variant="soft"
      :color="status === 'PUBLISHED' ? 'warning' : 'success'"
      :loading="busy"
      @click="emit('toggle')"
    >
      {{ status === 'PUBLISHED' ? 'Unpublish' : 'Publish' }}
    </UButton>
    <UButton
      :to="editTo"
      size="xs"
      variant="outline"
      color="neutral"
      icon="i-lucide-pencil"
      @click="editTo ? undefined : emit('edit')"
    >
      Edit
    </UButton>
    <UButton
      size="xs"
      variant="ghost"
      color="error"
      icon="i-lucide-trash-2"
      :aria-label="deleteLabel"
      @click="emit('delete')"
    />
  </div>
</template>
