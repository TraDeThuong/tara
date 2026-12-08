<script setup lang="ts">
export type SkeletonVariant =
  | 'line'
  | 'block'
  | 'circle'
  | 'card-grid'
  | 'list'
  | 'profile-editor';

const props = withDefaults(
  defineProps<{
    variant?: SkeletonVariant;
    count?: number;
    columns?: 1 | 2 | 3;
  }>(),
  {
    variant: 'block',
    count: undefined,
    columns: 3,
  },
);

const itemCount = computed(() => {
  if (typeof props.count === 'number' && props.count > 0) {
    return props.count;
  }
  return props.variant === 'list' ? 4 : 6;
});

const gridColumnsClass = computed(() => {
  switch (props.columns) {
    case 1:
      return 'grid-cols-1';
    case 2:
      return 'sm:grid-cols-2';
    case 3:
    default:
      return 'sm:grid-cols-2 xl:grid-cols-3';
  }
});
</script>

<template>
  <!-- Single line -->
  <div
    v-if="variant === 'line'"
    class="tara-skeleton h-4 w-full rounded-lg"
    aria-busy="true"
    aria-label="Loading content"
  />

  <!-- Circle avatar/badge placeholder -->
  <div
    v-else-if="variant === 'circle'"
    class="tara-skeleton h-10 w-10 shrink-0 rounded-full"
    aria-busy="true"
    aria-label="Loading content"
  />

  <!-- Card Grid (e.g. Skills Matrix) -->
  <div
    v-else-if="variant === 'card-grid'"
    class="grid gap-4"
    :class="gridColumnsClass"
    aria-busy="true"
    aria-label="Loading items"
  >
    <div
      v-for="n in itemCount"
      :key="n"
      class="flex h-44 flex-col justify-between rounded-2xl border border-(--glass-border) bg-(--glass-bg)/60 p-5"
    >
      <div class="flex items-start justify-between gap-3">
        <div class="flex-1 space-y-2">
          <div class="tara-skeleton h-4 w-2/3 rounded-lg" />
          <div class="tara-skeleton h-3 w-1/3 rounded-md" />
        </div>
        <div class="tara-skeleton h-5 w-16 rounded-full" />
      </div>
      <div class="space-y-2">
        <div class="tara-skeleton h-2 w-full rounded-full" />
        <div class="flex items-center justify-between pt-2">
          <div class="tara-skeleton h-6 w-20 rounded-lg" />
          <div class="flex gap-1.5">
            <div class="tara-skeleton h-7 w-7 rounded-lg" />
            <div class="tara-skeleton h-7 w-7 rounded-lg" />
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- List rows -->
  <div
    v-else-if="variant === 'list'"
    class="divide-y divide-(--glass-border)"
    aria-busy="true"
    aria-label="Loading list"
  >
    <div
      v-for="n in itemCount"
      :key="n"
      class="flex flex-col justify-between gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
    >
      <div class="flex-1 space-y-2">
        <div class="flex items-center gap-2">
          <div class="tara-skeleton h-4 w-48 rounded-lg" />
          <div class="tara-skeleton h-5 w-16 rounded-full" />
        </div>
        <div class="tara-skeleton h-3 w-3/4 max-w-md rounded-md" />
      </div>
      <div class="flex shrink-0 items-center gap-2">
        <div class="tara-skeleton h-7 w-16 rounded-lg" />
        <div class="tara-skeleton h-7 w-14 rounded-lg" />
      </div>
    </div>
  </div>

  <!-- Split Profile Editor skeleton -->
  <div
    v-else-if="variant === 'profile-editor'"
    class="grid gap-6 xl:grid-cols-12"
    aria-busy="true"
    aria-label="Loading profile editor"
  >
    <div class="space-y-4 xl:col-span-7">
      <div class="grid gap-4 sm:grid-cols-2">
        <div class="tara-skeleton h-12 rounded-xl" />
        <div class="tara-skeleton h-12 rounded-xl" />
      </div>
      <div class="tara-skeleton h-12 rounded-xl" />
      <div class="tara-skeleton h-32 rounded-xl" />
      <div class="tara-skeleton h-12 rounded-xl" />
    </div>
    <div class="xl:col-span-5">
      <div class="tara-skeleton h-80 rounded-3xl" />
    </div>
  </div>

  <!-- Generic rectangular block -->
  <div
    v-else
    class="tara-skeleton h-28 w-full rounded-2xl"
    aria-busy="true"
    aria-label="Loading content"
  />
</template>
