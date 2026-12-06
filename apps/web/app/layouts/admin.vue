<script setup lang="ts">
const route = useRoute();
const { user, isAuthenticated, logout } = useAuth();

const mobileMenuOpen = ref(false);
const loggingOut = ref(false);

const isLoginScreen = computed(() => route.path === '/admin/login' || !isAuthenticated.value);

interface AdminNavItem {
  label: string;
  to?: string;
  badge?: string;
  active?: boolean;
}

const primaryNavItems = computed<AdminNavItem[]>(() => [
  {
    label: 'Overview & Profile',
    to: '/admin',
    active: route.path === '/admin',
  },
  { label: 'Skills', badge: '3.4' },
  { label: 'Experiences', badge: '3.4' },
  { label: 'Projects', badge: '3.4' },
  { label: 'Education', badge: '3.4' },
  { label: 'Certifications', badge: '3.4' },
  { label: 'Revisions', badge: '3.4' },
  { label: 'Inbox', badge: '3.6' },
]);

watch(
  () => route.fullPath,
  () => {
    mobileMenuOpen.value = false;
  },
);

async function handleLogout() {
  if (loggingOut.value) return;
  loggingOut.value = true;
  try {
    await logout();
  } finally {
    loggingOut.value = false;
  }
}
</script>

<template>
  <UApp>
    <div class="crystal-ambient-bg min-h-screen text-(--ink-primary)">
      <!-- Minimal Full-Bleed Login Shell -->
      <div v-if="isLoginScreen" class="relative flex min-h-screen flex-col">
        <header class="fixed inset-x-0 top-0 z-30 px-4 pt-3 sm:px-6 lg:px-8">
          <div
            class="glass-panel-strong mx-auto flex h-13 max-w-6xl items-center justify-between rounded-2xl px-4 sm:px-5"
          >
            <NuxtLink
              to="/"
              class="inline-flex items-center gap-2.5 font-display text-sm font-bold tracking-[0.14em] text-(--ink-primary)"
            >
              <span
                aria-hidden="true"
                class="h-2.5 w-2.5 rotate-45 rounded-[2px] bg-gradient-to-br from-(--accent-primary) to-(--accent-secondary)"
              />
              <span>TARA // ADMIN</span>
            </NuxtLink>

            <div class="flex items-center gap-2">
              <UiThemeToggle />
              <UiCrystalButton to="/" variant="glass" size="sm">
                Back to Portfolio
              </UiCrystalButton>
            </div>
          </div>
        </header>

        <main class="relative flex min-h-screen flex-1 flex-col">
          <slot />
        </main>
      </div>

      <!-- Authenticated Admin CMS Workspace Shell -->
      <div v-else class="flex min-h-screen">
        <!-- Mobile Drawer Backdrop -->
        <div
          v-if="mobileMenuOpen"
          class="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-xs lg:hidden"
          aria-hidden="true"
          @click="mobileMenuOpen = false"
        />

        <!-- Admin Navigation Sidebar -->
        <aside
          aria-label="Admin workspace navigation"
          class="glass-panel-strong fixed inset-y-3 left-3 z-50 flex w-68 flex-col justify-between rounded-3xl p-4 transition-transform duration-200 lg:sticky lg:top-3 lg:z-30 lg:my-3 lg:ml-3 lg:h-[calc(100vh-1.5rem)] lg:w-64 lg:shrink-0 lg:translate-x-0"
          :class="mobileMenuOpen ? 'translate-x-0' : '-translate-x-[calc(100%+1.5rem)]'"
        >
          <div class="space-y-6 overflow-y-auto pr-1">
            <!-- Brand Header -->
            <div class="flex items-center justify-between border-b border-(--glass-border) pb-4">
              <NuxtLink
                to="/admin"
                class="inline-flex items-center gap-2.5 font-display text-sm font-bold tracking-[0.14em] text-(--ink-primary)"
              >
                <span
                  aria-hidden="true"
                  class="h-2.5 w-2.5 rotate-45 rounded-[2px] bg-gradient-to-br from-(--accent-primary) to-(--accent-secondary)"
                />
                <span>TARA CMS</span>
              </NuxtLink>

              <button
                type="button"
                aria-label="Close navigation menu"
                class="rounded-lg p-1.5 text-(--ink-secondary) hover:bg-(--glass-bg) hover:text-(--ink-primary) lg:hidden cursor-pointer"
                @click="mobileMenuOpen = false"
              >
                <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            <!-- Navigation Links -->
            <nav class="space-y-1.5">
              <p class="px-2.5 pb-1 font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-(--ink-muted)">
                Portfolio Workspace
              </p>

              <template v-for="item in primaryNavItems" :key="item.label">
                <NuxtLink
                  v-if="item.to"
                  :to="item.to"
                  class="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-all"
                  :class="
                    item.active
                      ? 'border border-(--glass-border-accent) bg-(--glass-bg-strong) text-(--accent-primary) shadow-[0_6px_18px_-10px_var(--accent-glow)]'
                      : 'text-(--ink-secondary) hover:bg-(--glass-bg) hover:text-(--ink-primary)'
                  "
                >
                  <span>{{ item.label }}</span>
                  <span class="h-1.5 w-1.5 rounded-full bg-(--accent-primary)" />
                </NuxtLink>

                <div
                  v-else
                  aria-disabled="true"
                  class="flex items-center justify-between rounded-xl px-3 py-2 text-xs text-(--ink-muted)/80 select-none"
                  :title="`Planned for Step ${item.badge}`"
                >
                  <span>{{ item.label }}</span>
                  <span
                    class="rounded-md border border-(--glass-border) bg-(--surface-subtle)/60 px-1.5 py-0.5 font-mono text-[10px] text-(--ink-muted)"
                  >
                    {{ item.badge }}
                  </span>
                </div>
              </template>
            </nav>
          </div>

          <!-- Signed-In User & Logout -->
          <div class="space-y-3 border-t border-(--glass-border) pt-4">
            <div v-if="user" class="rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/50 p-3">
              <div class="flex items-center justify-between gap-2">
                <p class="truncate font-display text-xs font-bold text-(--ink-primary)">
                  {{ user.name }}
                </p>
                <UiStatusBadge :label="user.role" tone="accent" />
              </div>
              <p class="mt-0.5 truncate font-mono text-[11px] text-(--ink-muted)">
                {{ user.email }}
              </p>
            </div>

            <UiCrystalButton
              variant="glass"
              size="sm"
              :loading="loggingOut"
              class="w-full"
              @click="handleLogout"
            >
              Sign Out
            </UiCrystalButton>
          </div>
        </aside>

        <!-- Main Workspace Column -->
        <div class="flex min-w-0 flex-1 flex-col">
          <header class="sticky top-0 z-20 px-4 pt-3 sm:px-6 lg:px-8">
            <div
              class="glass-panel-strong flex h-14 items-center justify-between gap-3 rounded-2xl px-4"
            >
              <div class="flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Open navigation menu"
                  class="rounded-xl border border-(--glass-border) bg-(--glass-bg) p-2 text-(--ink-primary) lg:hidden cursor-pointer"
                  @click="mobileMenuOpen = true"
                >
                  <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                </button>
                <div>
                  <p class="font-mono text-[10px] uppercase tracking-[0.18em] text-(--accent-primary)">
                    Admin Control Plane
                  </p>
                  <p class="font-display text-xs font-bold text-(--ink-primary) sm:text-sm">
                    Workspace Overview
                  </p>
                </div>
              </div>

              <div class="flex items-center gap-2">
                <UiThemeToggle />
                <UiCrystalButton to="/" variant="glass" size="sm">
                  Public Site
                </UiCrystalButton>
              </div>
            </div>
          </header>

          <main class="flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <div class="mx-auto max-w-5xl">
              <slot />
            </div>
          </main>
        </div>
      </div>
    </div>
  </UApp>
</template>
