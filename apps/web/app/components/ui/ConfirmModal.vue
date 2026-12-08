<script setup lang="ts">
import type { ConfirmTone } from '~/composables/useConfirm';

const props = withDefaults(
  defineProps<{
    open: boolean;
    title: string;
    description?: string;
    eyebrow?: string;
    tone?: ConfirmTone;
    confirmLabel?: string;
    cancelLabel?: string;
    loading?: boolean;
  }>(),
  {
    description: undefined,
    eyebrow: undefined,
    tone: 'danger',
    confirmLabel: 'Confirm',
    cancelLabel: 'Cancel',
    loading: false,
  },
);

const emit = defineEmits<{
  confirm: [];
  cancel: [];
}>();

const toneMeta = computed(() => {
  switch (props.tone) {
    case 'warning':
      return {
        badgeClass:
          'border-amber-500/35 bg-amber-500/12 text-(--status-warning)',
        confirmClass:
          'border-amber-500/45 bg-amber-500/15 text-(--status-warning) hover:bg-amber-500/25 focus-visible:ring-amber-500/40',
      };
    case 'primary':
      return {
        badgeClass:
          'border-(--glass-border-accent) bg-(--accent-primary)/12 text-(--accent-primary)',
        confirmClass:
          'border-(--glass-border-accent) bg-gradient-to-r from-(--accent-primary) to-(--accent-secondary) text-white shadow-sm hover:opacity-95 focus-visible:ring-(--accent-primary)/50',
      };
    case 'danger':
    default:
      return {
        badgeClass:
          'border-red-500/35 bg-red-500/12 text-(--status-danger)',
        confirmClass:
          'border-red-500/45 bg-red-500/15 text-(--status-danger) hover:bg-red-500/25 focus-visible:ring-red-500/40',
      };
  }
});
</script>

<template>
  <UiModalSurface
    :open="open"
    :title="title"
    :eyebrow="eyebrow"
    size="sm"
    :prevent-close="loading"
    :hide-close="loading"
    @close="emit('cancel')"
  >
    <div class="flex items-start gap-3.5">
      <div
        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border"
        :class="toneMeta.badgeClass"
        aria-hidden="true"
      >
        <!-- Danger / Trash icon -->
        <svg
          v-if="tone === 'danger'"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="h-5 w-5"
        >
          <path d="M3 6h18" />
          <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
          <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
          <line x1="10" x2="10" y1="11" y2="17" />
          <line x1="14" x2="14" y1="11" y2="17" />
        </svg>

        <!-- Warning icon -->
        <svg
          v-else-if="tone === 'warning'"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="h-5 w-5"
        >
          <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
          <path d="M12 9v4" />
          <path d="M12 17h.01" />
        </svg>

        <!-- Primary / Shield check icon -->
        <svg
          v-else
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="h-5 w-5"
        >
          <circle cx="12" cy="12" r="10" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      </div>

      <div class="min-w-0 flex-1 space-y-2">
        <p v-if="description" class="text-sm leading-relaxed text-(--ink-secondary)">
          {{ description }}
        </p>
        <slot />
      </div>
    </div>

    <template #footer>
      <button
        type="button"
        :disabled="loading"
        class="glass-panel inline-flex cursor-pointer items-center justify-center rounded-xl px-4 py-2 text-xs font-semibold text-(--ink-secondary) transition-colors hover:border-(--glass-border-accent) hover:text-(--ink-primary) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--accent-primary)/40 disabled:cursor-not-allowed disabled:opacity-50"
        @click="emit('cancel')"
      >
        {{ cancelLabel }}
      </button>

      <button
        type="button"
        :disabled="loading"
        class="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-65"
        :class="toneMeta.confirmClass"
        @click="emit('confirm')"
      >
        <span
          v-if="loading"
          class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
        <span>{{ confirmLabel }}</span>
      </button>
    </template>
  </UiModalSurface>
</template>
