<script setup lang="ts">
export type InputFieldStyle = 'crystal-glass' | 'hud-underline' | 'solid-frosted';

const props = withDefaults(
  defineProps<{
    label?: string;
    placeholder?: string;
    modelValue?: string;
    multiline?: boolean;
    rows?: number;
    type?: string;
    styleVariant?: InputFieldStyle;
  }>(),
  {
    label: undefined,
    placeholder: '',
    modelValue: '',
    multiline: false,
    rows: 3,
    type: 'text',
    styleVariant: 'crystal-glass',
  },
);

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

const fieldClass = computed(() => {
  const base =
    'w-full text-sm text-(--ink-primary) placeholder:text-(--ink-muted) transition-all focus:outline-none';

  switch (props.styleVariant) {
    case 'hud-underline':
      return `${base} border-b border-(--glass-border-accent) bg-transparent px-1 py-2.5 font-mono text-xs focus:border-(--accent-primary)`;
    case 'solid-frosted':
      return `${base} rounded-xl border border-(--glass-border) bg-(--surface-subtle)/85 px-3.5 py-2.5 focus:border-(--accent-primary) focus:bg-(--glass-bg-strong)`;
    case 'crystal-glass':
    default:
      return `${base} glass-panel rounded-xl px-3.5 py-2.5 focus:border-(--accent-primary) focus:shadow-[0_0_20px_-6px_var(--accent-glow)]`;
  }
});

function handleInput(event: Event) {
  const target = event.target as HTMLInputElement | HTMLTextAreaElement;
  emit('update:modelValue', target.value);
}
</script>

<template>
  <label class="block space-y-1.5">
    <span
      v-if="label"
      class="block font-mono text-[11px] font-medium uppercase tracking-wider text-(--ink-secondary)"
    >
      {{ label }}
    </span>

    <textarea
      v-if="multiline"
      :rows="rows"
      :value="modelValue"
      :placeholder="placeholder"
      :class="fieldClass"
      @input="handleInput"
    />

    <input
      v-else
      :type="type"
      :value="modelValue"
      :placeholder="placeholder"
      :class="fieldClass"
      @input="handleInput"
    >
  </label>
</template>
