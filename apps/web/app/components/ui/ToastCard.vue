<script setup lang="ts">
import type { AppToastItem } from '~/composables/useAppToast';
import { toastToneClasses } from '~/utils/toast-tone';

/**
 * One toast card (visual only). Motion, hover and swipe listeners are attached by
 * ToastContainer and fall through onto the root element. Keep the `.toast-*` classes:
 * useToastMotion animates them.
 */
const props = defineProps<{
  item: AppToastItem;
}>();

defineEmits<{
  dismiss: [];
}>();

const tone = computed(() => toastToneClasses(props.item.tone));
</script>

<template>
  <div
    class="tara-toast-card glass-panel-strong group pointer-events-auto relative select-none overflow-hidden rounded-2xl border p-3.5 shadow-[0_20px_40px_-15px_rgba(0,0,0,0.45)] backdrop-blur-xl transition-shadow duration-300 hover:shadow-[0_24px_48px_-12px_rgba(0,0,0,0.6)]"
    :class="tone.border"
    :role="item.tone === 'error' || item.tone === 'warning' ? 'alert' : 'status'"
    :aria-live="item.tone === 'error' ? 'assertive' : 'polite'"
  >
    <!-- 1. Ambient Radial Gradient Glow theo Tone -->
    <div
      class="pointer-events-none absolute inset-0 bg-gradient-to-br opacity-80 transition-opacity duration-300 group-hover:opacity-100"
      :class="tone.glow"
    />

    <!-- 2. Viền sáng Top Specular Highlight tạo độ khối 3D -->
    <div
      class="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent"
    />

    <!-- 3. Tia sáng Shimmer quét qua lúc xuất hiện -->
    <div
      class="toast-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/20 to-transparent"
    />

    <!-- Main Content -->
    <div class="relative z-10 flex items-start gap-3.5">
      <!-- Icon Container + Aura Pulse -->
      <div class="relative mt-0.5 shrink-0">
        <div
          class="absolute -inset-1 animate-pulse rounded-xl blur-md"
          :class="tone.aura"
        />
        <div
          class="toast-icon-box relative flex h-9 w-9 items-center justify-center rounded-xl border backdrop-blur-md"
          :class="tone.iconWrap"
          aria-hidden="true"
        >
          <UiToastIcon :tone="item.tone" />
        </div>
      </div>

      <!-- Text Body -->
      <div class="min-w-0 flex-1 space-y-1 pt-0.5">
        <p
          class="toast-text-stagger text-[13.5px] font-semibold leading-snug tracking-tight text-(--ink-primary)"
        >
          {{ item.title }}
        </p>
        <p
          v-if="item.description"
          class="toast-text-stagger text-xs leading-relaxed text-(--ink-secondary)/90"
        >
          {{ item.description }}
        </p>
      </div>

      <!-- Close Button -->
      <button
        type="button"
        aria-label="Dismiss notification"
        class="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-(--ink-muted) opacity-70 transition-all duration-200 hover:scale-105 hover:bg-white/10 hover:text-(--ink-primary) hover:opacity-100 active:scale-95"
        @click.stop="$emit('dismiss')"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.2"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="h-3.5 w-3.5"
        >
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </svg>
      </button>
    </div>

    <!-- GSAP Progress Bar -->
    <div
      v-if="item.duration > 0"
      class="absolute inset-x-0 bottom-0 h-[2.5px] bg-white/5"
    >
      <div
        class="toast-progress-bar h-full w-full origin-left opacity-90"
        :class="tone.progress"
      />
    </div>
  </div>
</template>

<style scoped>
.tara-toast-card {
  will-change: transform, opacity, filter;
  touch-action: pan-y;
}
</style>
