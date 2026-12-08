<script setup lang="ts">
/** Toast stack host. Card look: ToastCard.vue · Icons: ToastIcon.vue · Tone colours: utils/toast-tone.ts · Motion: useToastMotion. */
const { toasts, dismiss, pause, resume } = useAppToast();

const {
  onBeforeEnter,
  onEnter,
  onLeave,
  handleMouseEnter,
  handleMouseLeave,
  handleMouseMove,
  onPointerDown,
  onPointerMove,
  onPointerUp,
} = useToastMotion({ dismiss, pause, resume });
</script>

<template>
  <Teleport to="body">
    <div
      class="pointer-events-none fixed inset-x-3 top-4 z-[80] flex flex-col gap-3 sm:left-auto sm:right-5 sm:w-full sm:max-w-[390px]"
      aria-label="System notifications"
    >
      <TransitionGroup
        :css="false"
        @before-enter="onBeforeEnter"
        @enter="onEnter"
        @leave="onLeave"
      >
        <UiToastCard
          v-for="item in toasts"
          :key="item.id"
          :item="item"
          :data-toast-id="item.id"
          :data-duration="item.duration"
          :data-tone="item.tone"
          @dismiss="dismiss(item.id)"
          @mouseenter="handleMouseEnter(item.id)"
          @mouseleave="handleMouseLeave(item.id, $event)"
          @mousemove="handleMouseMove(item.id, $event)"
          @pointerdown="onPointerDown(item.id, $event)"
          @pointermove="onPointerMove(item.id, $event)"
          @pointerup="onPointerUp(item.id, $event)"
        />
      </TransitionGroup>
    </div>
  </Teleport>
</template>
