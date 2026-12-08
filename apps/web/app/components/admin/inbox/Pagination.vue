<script setup lang="ts">
/** Inbox list footer: visible range, page-size picker and numbered page controls. */
const props = defineProps<{
  total: number;
  pageSizeOptions: number[];
}>();

const page = defineModel<number>('page', { required: true });
const pageSize = defineModel<number>('pageSize', { required: true });

const rangeStart = computed(() => (props.total === 0 ? 0 : (page.value - 1) * pageSize.value + 1));
const rangeEnd = computed(() => Math.min(page.value * pageSize.value, props.total));
const pageSizeItems = computed(() =>
  props.pageSizeOptions.map((size) => ({ label: `${size} / page`, value: size })),
);
</script>

<template>
  <div
    class="mt-5 flex flex-col gap-3 border-t border-(--glass-border) pt-4 sm:flex-row sm:items-center sm:justify-between"
  >
    <div class="flex items-center gap-3">
      <span class="font-mono text-xs text-(--ink-muted)">
        Showing {{ rangeStart }}–{{ rangeEnd }} of {{ total }}
      </span>
      <USelect
        v-model="pageSize"
        :items="pageSizeItems"
        size="xs"
        color="neutral"
        variant="soft"
        aria-label="Messages per page"
        class="w-28"
      />
    </div>

    <UPagination
      v-model:page="page"
      :total="total"
      :items-per-page="pageSize"
      :sibling-count="1"
      show-edges
      size="xs"
      color="neutral"
      variant="soft"
      active-color="primary"
      active-variant="solid"
    />
  </div>
</template>
