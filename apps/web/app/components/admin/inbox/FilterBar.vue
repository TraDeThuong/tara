<script setup lang="ts">
import type { CategoryNavItem } from '~/components/ui/CategoryNav.vue';

export type InboxReadFilter = 'ALL' | 'UNREAD' | 'READ';

/** Inbox read-status rail on the shared AdminFilterBar deck with live unread telemetry. */
defineProps<{
  total: number;
  unreadCount: number;
  page: number;
  totalPages: number;
}>();

const readFilter = defineModel<InboxReadFilter>('readFilter', { required: true });

const railModel = computed({
  get: () => readFilter.value,
  set: (value: string) => {
    readFilter.value = value as InboxReadFilter;
  },
});

const readItems: CategoryNavItem[] = [
  { label: 'All Messages', value: 'ALL', icon: 'i-lucide-inbox' },
  { label: 'Unread', value: 'UNREAD', icon: 'i-lucide-mail' },
  { label: 'Read', value: 'READ', icon: 'i-lucide-mail-open' },
];
</script>

<template>
  <AdminFilterBar
    v-model:rail="railModel"
    :rail-items="readItems"
    rail-label="STATUS"
    rail-aria-label="Filter messages by read status"
    :searchable="false"
  >
    <template #meta>
      <span class="font-mono text-xs text-(--ink-muted)">
        Total: {{ total }} · Unread: {{ unreadCount }} · Page {{ page }} / {{ totalPages }}
      </span>
    </template>
  </AdminFilterBar>
</template>
