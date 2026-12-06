<script setup lang="ts">
export type TabsStyle = 'glass-pills' | 'hud-underline' | 'segmented-prism';

export interface TabOptionItem {
  id: string;
  label: string;
  badge?: string;
}

const props = withDefaults(
  defineProps<{
    items: TabOptionItem[];
    modelValue: string;
    styleVariant?: TabsStyle;
  }>(),
  {
    styleVariant: 'glass-pills',
  },
);

const emit = defineEmits<{
  'update:modelValue': [id: string];
}>();

function selectTab(id: string) {
  emit('update:modelValue', id);
}
</script>

<template>
  <div
    v-if="styleVariant === 'hud-underline'"
    role="tablist"
    class="flex flex-wrap items-center gap-5 border-b border-(--glass-border)"
  >
    <button
      v-for="item in items"
      :key="item.id"
      type="button"
      role="tab"
      :aria-selected="modelValue === item.id"
      class="relative pb-2.5 font-mono text-xs transition-colors cursor-pointer"
      :class="
        modelValue === item.id
          ? 'font-semibold text-(--accent-primary)'
          : 'text-(--ink-muted) hover:text-(--ink-primary)'
      "
      @click="selectTab(item.id)"
    >
      <span>{{ item.label }}</span>
      <span v-if="item.badge" class="ml-1.5 text-[10px] opacity-75">({{ item.badge }})</span>
      <span
        v-if="modelValue === item.id"
        aria-hidden="true"
        class="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-(--accent-primary) to-(--accent-secondary)"
      />
    </button>
  </div>

  <div
    v-else-if="styleVariant === 'segmented-prism'"
    role="tablist"
    class="glass-prism-border inline-flex flex-wrap items-center gap-1 rounded-2xl bg-(--surface-subtle)/70 p-1 backdrop-blur-md"
  >
    <button
      v-for="item in items"
      :key="item.id"
      type="button"
      role="tab"
      :aria-selected="modelValue === item.id"
      class="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer"
      :class="
        modelValue === item.id
          ? 'bg-gradient-to-r from-(--accent-primary) to-(--accent-secondary) text-white shadow-sm'
          : 'text-(--ink-secondary) hover:text-(--ink-primary)'
      "
      @click="selectTab(item.id)"
    >
      <span>{{ item.label }}</span>
      <span v-if="item.badge" class="font-mono text-[10px] opacity-85">{{ item.badge }}</span>
    </button>
  </div>

  <div
    v-else
    role="tablist"
    class="inline-flex flex-wrap items-center gap-2"
  >
    <button
      v-for="item in items"
      :key="item.id"
      type="button"
      role="tab"
      :aria-selected="modelValue === item.id"
      class="inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-medium backdrop-blur-md transition-all cursor-pointer"
      :class="
        modelValue === item.id
          ? 'border-(--glass-border-accent) bg-(--glass-bg-strong) text-(--accent-primary) shadow-[0_6px_18px_-6px_var(--accent-glow)]'
          : 'border-(--glass-border) bg-(--glass-bg)/60 text-(--ink-secondary) hover:text-(--ink-primary)'
      "
      @click="selectTab(item.id)"
    >
      <span>{{ item.label }}</span>
      <span
        v-if="item.badge"
        class="rounded-full bg-(--surface-subtle) px-1.5 py-0.5 font-mono text-[10px] text-(--ink-muted)"
      >
        {{ item.badge }}
      </span>
    </button>
  </div>
</template>
