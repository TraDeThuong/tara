<script setup lang="ts">
/**
 * Shared compact hero header for admin workspace pages (Skills, Experiences, Projects, ...).
 * Wraps `AdminOverviewHeader` in compact mode and renders the standard action row:
 *   [primary CTA] [extra actions slot] | [LIVE · PUBLISHED x%]
 * Pass `actionTo` for a link CTA, otherwise listen to `@action`.
 */
withDefaults(
  defineProps<{
    title: string;
    titleAccent?: string;
    description: string;
    /** Primary CTA label; omit to hide the button. */
    actionLabel?: string;
    actionIcon?: string;
    actionTo?: string;
    /** Share of items currently PUBLISHED (0–100); omit to hide the LIVE pill. */
    publishRatio?: number;
  }>(),
  {
    titleAccent: undefined,
    actionLabel: undefined,
    actionIcon: 'i-lucide-sparkles',
    actionTo: undefined,
    publishRatio: undefined,
  },
);

const emit = defineEmits<{
  action: [];
}>();
</script>

<template>
  <AdminOverviewHeader compact :title="title" :title-accent="titleAccent" :description="description">
    <template #actions>
      <UButton
        v-if="actionLabel"
        :to="actionTo"
        size="md"
        variant="solid"
        color="primary"
        :icon="actionIcon"
        class="wow-cta-primary rounded-xl! px-4! py-2! text-sm font-semibold"
        @click="actionTo ? undefined : emit('action')"
      >
        {{ actionLabel }}
      </UButton>

      <slot />

      <template v-if="publishRatio !== undefined">
        <div class="hidden h-6 w-px bg-(--glass-border) sm:block" />

        <!-- Live publish ratio -->
        <div
          class="inline-flex items-center gap-3 rounded-xl border border-(--glass-border)/80 bg-(--glass-bg)/60 px-3 py-1.5 font-mono text-[10.5px] backdrop-blur-md"
        >
          <div class="flex items-center gap-1.5">
            <span class="relative flex h-2 w-2">
              <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-(--status-success) opacity-75" />
              <span class="relative inline-flex h-2 w-2 rounded-full bg-(--status-success)" />
            </span>
            <span class="font-semibold text-(--status-success)">LIVE</span>
          </div>
          <span class="text-(--glass-border)">|</span>
          <div class="text-(--ink-secondary)">
            PUBLISHED <span class="font-semibold text-(--ink-primary)">{{ publishRatio }}%</span>
          </div>
        </div>
      </template>
    </template>
  </AdminOverviewHeader>
</template>
