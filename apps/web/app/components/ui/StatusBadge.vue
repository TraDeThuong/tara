<script setup lang="ts">
export type StatusBadgeStyle = 'crystal-pill' | 'hud-bracket' | 'glow-dot';

const props = withDefaults(
  defineProps<{
    label: string;
    tone?: 'success' | 'warning' | 'danger' | 'accent' | 'neutral';
    styleVariant?: StatusBadgeStyle;
    pulse?: boolean;
  }>(),
  {
    tone: 'accent',
    styleVariant: 'crystal-pill',
    pulse: false,
  },
);

const toneStyle = computed(() => {
  switch (props.tone) {
    case 'success':
      return {
        badge: 'border-(--status-success)/30 bg-(--status-success)/10 text-(--status-success)',
        text: 'text-(--status-success)',
        dot: 'bg-(--status-success)',
      };
    case 'warning':
      return {
        badge: 'border-(--status-warning)/30 bg-(--status-warning)/10 text-(--status-warning)',
        text: 'text-(--status-warning)',
        dot: 'bg-(--status-warning)',
      };
    case 'danger':
      return {
        badge: 'border-(--status-danger)/30 bg-(--status-danger)/10 text-(--status-danger)',
        text: 'text-(--status-danger)',
        dot: 'bg-(--status-danger)',
      };
    case 'neutral':
      return {
        badge: 'border-(--glass-border) bg-(--glass-bg) text-(--ink-secondary)',
        text: 'text-(--ink-secondary)',
        dot: 'bg-(--ink-muted)',
      };
    case 'accent':
    default:
      return {
        badge: 'border-(--glass-border-accent) bg-(--glass-bg-strong) text-(--accent-primary)',
        text: 'text-(--accent-primary)',
        dot: 'bg-(--accent-primary)',
      };
  }
});
</script>

<template>
  <span
    v-if="styleVariant === 'hud-bracket'"
    class="inline-flex items-center gap-2 rounded-md border border-(--glass-border) bg-(--glass-bg) px-2.5 py-1 font-mono text-[11px] font-medium tracking-wider backdrop-blur-md"
    :class="toneStyle.text"
  >
    <span class="opacity-50">[</span>
    <span class="relative flex h-1.5 w-1.5">
      <span
        v-if="pulse"
        class="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
        :class="toneStyle.dot"
      />
      <span class="relative inline-flex h-1.5 w-1.5 rounded-full" :class="toneStyle.dot" />
    </span>
    <span>{{ label }}</span>
    <span class="opacity-50">]</span>
  </span>

  <span
    v-else-if="styleVariant === 'glow-dot'"
    class="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-wider"
    :class="toneStyle.text"
  >
    <span class="relative flex h-2.5 w-2.5">
      <span
        v-if="pulse"
        class="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
        :class="toneStyle.dot"
      />
      <span
        class="relative inline-flex h-2.5 w-2.5 rounded-full shadow-[0_0_10px_currentColor]"
        :class="toneStyle.dot"
      />
    </span>
    <span>{{ label }}</span>
  </span>

  <span
    v-else
    class="inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[11px] font-medium tracking-wide backdrop-blur-md"
    :class="toneStyle.badge"
  >
    <span class="relative flex h-2 w-2">
      <span
        v-if="pulse"
        class="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
        :class="toneStyle.dot"
      />
      <span class="relative inline-flex h-2 w-2 rounded-full" :class="toneStyle.dot" />
    </span>
    <span>{{ label }}</span>
  </span>
</template>
