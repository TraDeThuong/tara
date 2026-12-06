<script setup lang="ts">
const navLinks = [
  { label: 'About', href: '/#about' },
  { label: 'Skills', href: '/#skills' },
  { label: 'Experience', href: '/#experience' },
  { label: 'Projects', href: '/#projects' },
  { label: 'Education', href: '/#education' },
  { label: 'Contact', href: '/#contact' },
];
</script>

<template>
  <div class="crystal-ambient-bg relative flex min-h-screen flex-col text-(--ink-primary)">
    <header class="sticky top-0 z-40 px-4 pt-3 sm:px-6 lg:px-8">
      <div
        class="glass-panel-strong mx-auto flex h-14 max-w-6xl items-center justify-between rounded-2xl px-4 sm:px-5"
      >
        <NuxtLink
          to="/"
          class="inline-flex items-center gap-2.5 font-display text-sm font-bold tracking-[0.14em] text-(--ink-primary)"
        >
          <span
            aria-hidden="true"
            class="h-2.5 w-2.5 rotate-45 rounded-[2px] bg-gradient-to-br from-(--accent-primary) to-(--accent-secondary)"
          />
          <span>TARA</span>
        </NuxtLink>

        <nav aria-label="Primary navigation" class="hidden items-center gap-1 md:flex">
          <NuxtLink
            v-for="link in navLinks"
            :key="link.href"
            :to="link.href"
            class="rounded-lg px-3 py-1.5 text-xs font-medium text-(--ink-secondary) transition-colors hover:bg-(--glass-bg) hover:text-(--ink-primary)"
          >
            {{ link.label }}
          </NuxtLink>
        </nav>

        <div class="flex items-center gap-2">
          <UiThemeToggle />
          <UiCrystalButton to="/admin/login" variant="glass" size="sm">
            Admin
          </UiCrystalButton>
        </div>
      </div>
    </header>

    <main class="flex-1">
      <slot />
    </main>

    <footer class="px-4 pb-8 pt-4 sm:px-6 lg:px-8">
      <div
        class="glass-panel mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 rounded-2xl px-5 py-4 text-xs text-(--ink-muted) sm:flex-row"
      >
        <p class="font-mono">TARA // Personal Portfolio &amp; AI Career Platform</p>
        <p>Crystal Light &amp; Cosmic Ice Design System</p>
      </div>
    </footer>
  </div>
</template>
