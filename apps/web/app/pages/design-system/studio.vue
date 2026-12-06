<script setup lang="ts">
import {
  DEFAULT_STUDIO_STATE,
  type StudioPreset,
  type StudioSlotId,
  type StudioState,
} from '~/components/design-system/studio/studio-config';

definePageMeta({
  layout: 'design-system',
});

if (!import.meta.dev) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Page Not Found',
  });
}

useSeoMeta({
  title: 'TARA — Design System Interactive Studio',
  robots: 'noindex, nofollow',
});

const studioState = reactive<StudioState>({ ...DEFAULT_STUDIO_STATE });
const activeSlot = ref<StudioSlotId>('card');
const modalOpen = ref(false);
const replayKey = ref(0);

function patchState(patch: Partial<StudioState>) {
  Object.assign(studioState, patch);
}

function applyPreset(preset: StudioPreset) {
  Object.assign(studioState, preset.patch);
}

function resetState() {
  Object.assign(studioState, DEFAULT_STUDIO_STATE);
}
</script>

<template>
  <div class="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
    <div class="flex flex-col gap-6 lg:flex-row lg:items-start">
      <DesignSystemStudioInspector
        :state="studioState"
        :active-slot="activeSlot"
        @update:active-slot="activeSlot = $event"
        @update:state="patchState"
        @apply-preset="applyPreset"
        @reset="resetState"
        @open-modal-preview="modalOpen = true"
        @replay-motion="replayKey++"
      />

      <DesignSystemStudioLiveCanvas
        :state="studioState"
        :active-slot="activeSlot"
        :modal-open="modalOpen"
        :replay-key="replayKey"
        @select-slot="activeSlot = $event"
        @update:state="patchState"
        @open-modal="modalOpen = true"
        @close-modal="modalOpen = false"
        @replay-motion="replayKey++"
      />
    </div>
  </div>
</template>
