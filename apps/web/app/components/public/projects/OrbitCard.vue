<script setup lang="ts">
/**
 * A project card riding on the orbit. Position, scale and the `--f` focus factor
 * (0 = far, 1 = in the focus slot) are written per frame by `useProjectOrbit`.
 */
const props = defineProps<{
  title: string;
  index: number;
  active: boolean;
}>();

const emit = defineEmits<{
  select: [];
}>();

const label = computed(() => String(props.index + 1).padStart(2, '0'));
</script>

<template>
  <button
    type="button"
    data-orbit-card
    class="orbit-card group absolute top-1/2 left-1/2 flex w-[21cqw] cursor-pointer flex-col items-start gap-[0.3cqw] rounded-[1.4cqw] border px-[1.6cqw] py-[1.1cqw] text-left outline-none focus-visible:ring-2 focus-visible:ring-(--accent-primary)"
    :class="{ 'is-active': active }"
    :aria-current="active ? 'true' : undefined"
    :aria-label="`Show project ${label}: ${title}`"
    @click="emit('select')"
  >
    <span class="orbit-card__index font-mono tracking-[0.18em]">
      {{ label }}
    </span>
    <span class="orbit-card__title line-clamp-2 font-display font-semibold tracking-tight">
      {{ title }}
    </span>
  </button>
</template>

<style scoped>
.orbit-card {
  --f: 0;
  transform: translate(-50%, -50%);
  will-change: transform, opacity;
  border-color: color-mix(in oklab, var(--accent-primary) calc(var(--f) * 85%), var(--glass-border));
  background: color-mix(
    in oklab,
    color-mix(in oklab, var(--accent-primary) 16%, var(--glass-bg-strong)) calc(var(--f) * 100%),
    var(--glass-bg)
  );
  box-shadow:
    0 0 calc(var(--f) * 26px) calc(var(--f) * -2px) var(--accent-glow),
    inset 0 0 calc(var(--f) * 14px) color-mix(in oklab, var(--accent-primary) calc(var(--f) * 30%), transparent);
  backdrop-filter: blur(8px);
  transition: border-color 0.2s ease;
}

.orbit-card:hover {
  border-color: var(--accent-primary);
}

.orbit-card__index {
  font-size: clamp(8px, 1.45cqw, 11px);
  color: color-mix(in oklab, var(--accent-primary) calc(50% + var(--f) * 50%), var(--ink-muted));
}

.orbit-card__title {
  font-size: clamp(9px, 1.95cqw, 13px);
  line-height: 1.25;
  color: color-mix(in oklab, var(--ink-primary) calc(55% + var(--f) * 45%), var(--ink-muted));
}

.is-active .orbit-card__title {
  text-shadow: 0 0 12px var(--accent-glow);
}
</style>
