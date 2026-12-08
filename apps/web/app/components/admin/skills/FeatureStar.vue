<script setup lang="ts">
import { SKILL_FEATURED_MAX } from '@tara/contracts';

/**
 * Signature / Core Stack toggle (DEC-050). Locked when the owner already has
 * `SKILL_FEATURED_MAX` featured skills and this one is not among them.
 */
const props = defineProps<{
  featured: boolean;
  locked: boolean;
  busy?: boolean;
}>();

const emit = defineEmits<{
  toggle: [];
}>();

const title = computed(() => {
  if (props.featured) return 'Remove from Core Stack';
  if (props.locked) return `Core Stack is full (${SKILL_FEATURED_MAX}/${SKILL_FEATURED_MAX}). Remove one first.`;
  return 'Add to Core Stack';
});
</script>

<template>
  <button
    type="button"
    :disabled="busy || (locked && !featured)"
    :title="title"
    :aria-label="title"
    :aria-pressed="featured"
    class="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-all duration-200 hover:scale-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:scale-100"
    :class="
      featured
        ? 'border-amber-400/60 bg-amber-400/15 text-amber-500 shadow-[0_0_12px_-2px_rgba(251,191,36,0.6)]'
        : 'border-(--glass-border) bg-(--surface-subtle)/70 text-(--ink-muted) hover:border-amber-400/50 hover:text-amber-500'
    "
    @click.stop="emit('toggle')"
  >
    <UIcon :name="busy ? 'i-lucide-loader-circle' : 'i-lucide-star'" class="h-3.5 w-3.5" :class="{ 'animate-spin': busy, 'fill-current': featured && !busy }" />
  </button>
</template>
