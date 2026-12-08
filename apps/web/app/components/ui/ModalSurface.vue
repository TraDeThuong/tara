<script setup lang="ts">
export type ModalSurfaceStyle = 'crystal-modal' | 'hud-dialog' | 'side-drawer';
export type ModalSurfaceSize = 'sm' | 'md' | 'lg';

const props = withDefaults(
  defineProps<{
    open: boolean;
    title: string;
    eyebrow?: string;
    styleVariant?: ModalSurfaceStyle;
    size?: ModalSurfaceSize;
    preventClose?: boolean;
    hideClose?: boolean;
  }>(),
  {
    eyebrow: undefined,
    styleVariant: 'crystal-modal',
    size: 'md',
    preventClose: false,
    hideClose: false,
  },
);

const emit = defineEmits<{
  close: [];
}>();

const backdropRef = ref<HTMLElement | null>(null);
const panelRef = ref<HTMLElement | null>(null);

function requestClose() {
  if (props.preventClose) {
    return;
  }
  emit('close');
}

function handleKeyDown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.open) {
    requestClose();
  }
}

watch(
  () => props.open,
  async (isOpen) => {
    if (!isOpen || !import.meta.client || prefersReducedMotion()) {
      return;
    }

    await nextTick();
    const { default: gsap } = await import('gsap');

    if (backdropRef.value) {
      gsap.fromTo(
        backdropRef.value,
        { opacity: 0 },
        { opacity: 1, duration: 0.22, ease: 'power2.out' },
      );
    }

    if (panelRef.value) {
      if (props.styleVariant === 'side-drawer') {
        gsap.fromTo(
          panelRef.value,
          { x: 48, opacity: 0 },
          { x: 0, opacity: 1, duration: 0.32, ease: 'power3.out', clearProps: 'transform,opacity' },
        );
      } else {
        gsap.fromTo(
          panelRef.value,
          { y: 18, scale: 0.95, opacity: 0 },
          {
            y: 0,
            scale: 1,
            opacity: 1,
            duration: 0.28,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          },
        );
      }
    }
  },
);

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeyDown);
});

const sizeWidthClass = computed(() => {
  switch (props.size) {
    case 'sm':
      return 'max-w-md';
    case 'lg':
      return 'max-w-2xl';
    case 'md':
    default:
      return 'max-w-lg';
  }
});

const surfaceClass = computed(() => {
  switch (props.styleVariant) {
    case 'hud-dialog':
      return `glass-panel-strong glass-hud-frame w-full ${sizeWidthClass.value} rounded-2xl p-6`;
    case 'side-drawer':
      return 'glass-panel-strong h-full w-full max-w-md rounded-l-3xl p-6 sm:p-7';
    case 'crystal-modal':
    default:
      return `glass-crystal glass-prism-border w-full ${sizeWidthClass.value} rounded-3xl p-6 sm:p-7`;
  }
});
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      ref="backdropRef"
      class="fixed inset-0 z-50 flex bg-(--overlay-scrim) backdrop-blur-sm"
      :class="
        styleVariant === 'side-drawer'
          ? 'items-stretch justify-end'
          : 'items-center justify-center p-4'
      "
      role="dialog"
      aria-modal="true"
      :aria-label="title"
      @click.self="requestClose"
    >
      <div
        ref="panelRef"
        class="relative flex flex-col justify-between gap-5 text-(--ink-primary) shadow-2xl"
        :class="surfaceClass"
      >
        <div class="flex items-start justify-between gap-4">
          <div class="space-y-1">
            <p
              v-if="eyebrow"
              class="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-(--accent-primary)"
            >
              {{ eyebrow }}
            </p>
            <h3 class="font-display text-lg font-bold tracking-tight text-(--ink-primary)">
              {{ title }}
            </h3>
          </div>

          <button
            v-if="!hideClose"
            type="button"
            aria-label="Close modal"
            :disabled="preventClose"
            class="glass-panel flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-xs text-(--ink-secondary) transition-colors hover:border-(--glass-border-accent) hover:text-(--ink-primary) disabled:cursor-not-allowed disabled:opacity-40"
            :class="preventClose ? 'cursor-not-allowed' : 'cursor-pointer'"
            @click="requestClose"
          >
            ✕
          </button>
        </div>

        <div class="flex-1 overflow-y-auto text-sm leading-relaxed text-(--ink-secondary)">
          <slot />
        </div>

        <div v-if="$slots.footer" class="flex flex-wrap items-center justify-end gap-2 border-t border-(--glass-border) pt-4">
          <slot name="footer" />
        </div>
      </div>
    </div>
  </Teleport>
</template>
