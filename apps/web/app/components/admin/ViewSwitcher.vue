<script setup lang="ts">
import gsap from 'gsap';

/** Grid / list layout toggle for admin CMS lists (same look as the Skills filter bar). */
export type AdminViewMode = 'grid' | 'list';

const viewMode = defineModel<AdminViewMode>({ required: true });

const indicatorRef = ref<HTMLElement | null>(null);

onMounted(() => {
  if (indicatorRef.value) gsap.set(indicatorRef.value, { xPercent: viewMode.value === 'grid' ? 0 : 100 });
});

watch(viewMode, (mode) => {
  if (!indicatorRef.value) return;
  gsap.to(indicatorRef.value, {
    xPercent: mode === 'grid' ? 0 : 100,
    duration: 0.42,
    ease: 'elastic.out(1.1, 0.65)',
  });
});
</script>

<template>
  <div
    class="relative hidden shrink-0 items-center rounded-lg border border-(--glass-border) bg-(--glass-bg)/40 p-0.5 sm:flex"
    role="group"
    aria-label="Switch layout view"
  >
    <div
      ref="indicatorRef"
      class="pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-md border border-(--accent-primary)/40 bg-white/7"
    />

    <button
      type="button"
      aria-label="Grid view"
      :aria-pressed="viewMode === 'grid'"
      class="relative z-10 flex h-6 w-7 cursor-pointer items-center justify-center rounded-md transition-colors duration-200"
      :class="viewMode === 'grid' ? 'text-(--accent-primary)' : 'text-(--ink-muted) hover:text-(--ink-primary)'"
      @click="viewMode = 'grid'"
    >
      <UIcon name="i-lucide-layout-grid" class="h-3.5 w-3.5" />
    </button>

    <button
      type="button"
      aria-label="List view"
      :aria-pressed="viewMode === 'list'"
      class="relative z-10 flex h-6 w-7 cursor-pointer items-center justify-center rounded-md transition-colors duration-200"
      :class="viewMode === 'list' ? 'text-(--accent-primary)' : 'text-(--ink-muted) hover:text-(--ink-primary)'"
      @click="viewMode = 'list'"
    >
      <UIcon name="i-lucide-list" class="h-3.5 w-3.5" />
    </button>
  </div>
</template>
