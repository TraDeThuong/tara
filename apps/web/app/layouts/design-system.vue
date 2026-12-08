<script setup lang="ts">
const route = useRoute();

const isStudio = computed(() => route.path.startsWith('/design-system/studio'));
</script>

<template>
  <div class="crystal-ambient-bg flex min-h-screen flex-col text-(--ink-primary)">
    <header class="sticky top-0 z-40 border-b border-(--glass-border) bg-(--glass-bg-strong) backdrop-blur-xl">
      <div class="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div class="flex items-center gap-3">
          <NuxtLink
            to="/design-system"
            class="inline-flex items-center gap-2.5 font-display text-xs font-bold tracking-[0.14em] text-(--ink-primary) sm:text-sm"
          >
            <span
              aria-hidden="true"
              class="h-2.5 w-2.5 rotate-45 rounded-[2px] bg-gradient-to-br from-(--accent-primary) to-(--accent-secondary)"
            />
            <span>TARA // DESIGN SYSTEM</span>
          </NuxtLink>
          <span
            class="hidden rounded-full border border-(--glass-border-accent) bg-(--glass-bg) px-2.5 py-0.5 font-mono text-[10px] font-medium tracking-wider text-(--accent-primary) sm:inline-flex"
          >
            DEV-ONLY
          </span>
        </div>

        <nav aria-label="Design System routes" class="flex items-center gap-1 rounded-xl border border-(--glass-border) bg-(--surface-subtle)/70 p-1">
          <NuxtLink
            to="/design-system"
            class="rounded-lg px-3 py-1 font-mono text-xs transition-all"
            :class="
              !isStudio
                ? 'bg-(--glass-bg-strong) font-semibold text-(--accent-primary) shadow-sm'
                : 'text-(--ink-secondary) hover:text-(--ink-primary)'
            "
          >
            Catalog
          </NuxtLink>
          <NuxtLink
            to="/design-system/studio"
            class="rounded-lg px-3 py-1 font-mono text-xs transition-all"
            :class="
              isStudio
                ? 'bg-(--glass-bg-strong) font-semibold text-(--accent-primary) shadow-sm'
                : 'text-(--ink-secondary) hover:text-(--ink-primary)'
            "
          >
            Interactive Studio
          </NuxtLink>
        </nav>

        <div class="flex items-center gap-2">
          <UiThemeToggle />
        </div>
      </div>
    </header>

    <main class="flex-1">
      <slot />
    </main>

    <UiSystemFeedback />
  </div>
</template>
