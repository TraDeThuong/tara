<script setup lang="ts">
const colorMode = useColorMode();

const isDark = computed(() => colorMode.value === 'dark');

function toggleTheme() {
  colorMode.preference = isDark.value ? 'light' : 'dark';
}
</script>

<template>
  <ClientOnly>
    <button
      type="button"
      class="glass-panel inline-flex h-9 items-center gap-2 rounded-xl px-3 text-xs font-medium text-(--ink-primary) transition-all hover:border-(--glass-border-accent) cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent-primary)"
      :aria-label="isDark ? 'Switch to Crystal Light mode' : 'Switch to Cosmic Ice dark mode'"
      @click="toggleTheme"
    >
      <span
        aria-hidden="true"
        class="h-2.5 w-2.5 rounded-full transition-colors"
        :class="
          isDark
            ? 'bg-sky-300 shadow-[0_0_10px_rgba(103,232,249,0.9)]'
            : 'bg-sky-600 shadow-[0_0_8px_rgba(2,132,199,0.5)]'
        "
      />
      <span class="font-mono tracking-tight">
        {{ isDark ? 'Cosmic' : 'Crystal' }}
      </span>
    </button>

    <template #fallback>
      <span
        aria-hidden="true"
        class="glass-panel inline-flex h-9 w-[86px] items-center justify-center rounded-xl px-3"
      />
    </template>
  </ClientOnly>
</template>
