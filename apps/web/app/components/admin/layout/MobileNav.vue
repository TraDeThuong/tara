<script setup lang="ts">
const route = useRoute();
const { user, logout } = useAuth();
const navItems = useAdminNav();

const mobileItems = computed(() => navItems.value.filter((item) => item.mobile));

const accountOpen = ref(false);
const loggingOut = ref(false);
const isAccountActive = computed(() => route.path.startsWith('/admin/account'));

watch(
  () => route.fullPath,
  () => {
    accountOpen.value = false;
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
  <nav
    aria-label="Admin navigation"
    class="mobile-nav fixed inset-x-0 bottom-0 z-40 border-t border-(--glass-border) lg:hidden"
  >
    <ul class="mx-auto grid h-14 max-w-lg grid-cols-5">
      <li v-for="item in mobileItems" :key="item.label">
        <NuxtLink
          v-if="item.to"
          :to="item.to"
          :aria-current="item.active ? 'page' : undefined"
          class="flex h-full flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors"
          :class="item.active ? 'text-(--accent-primary)' : 'text-(--ink-muted) active:text-(--ink-primary)'"
        >
          <span class="relative inline-flex">
            <svg
              class="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path :d="item.icon" />
            </svg>
            <span
              v-if="item.count && item.count > 0"
              class="absolute -top-1.5 -right-2 inline-flex min-w-4 items-center justify-center rounded-full bg-(--accent-primary) px-1 py-0.5 font-mono text-[9px] font-bold leading-none text-white shadow-[0_0_8px_var(--accent-glow)]"
            >
              {{ item.count > 9 ? '9+' : item.count }}
            </span>
          </span>
          <span>{{ item.shortLabel ?? item.label }}</span>
        </NuxtLink>

        <span
          v-else
          aria-disabled="true"
          class="flex h-full flex-col items-center justify-center gap-1 text-[10px] font-medium text-(--ink-muted) opacity-40 select-none"
        >
          <span class="relative inline-flex">
            <svg
              class="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path :d="item.icon" />
            </svg>
            <span
              v-if="item.count && item.count > 0"
              class="absolute -top-1.5 -right-2 inline-flex min-w-4 items-center justify-center rounded-full bg-(--accent-primary) px-1 py-0.5 font-mono text-[9px] font-bold leading-none text-white shadow-[0_0_8px_var(--accent-glow)]"
            >
              {{ item.count > 9 ? '9+' : item.count }}
            </span>
          </span>
          <span>{{ item.shortLabel ?? item.label }}</span>
        </span>
      </li>

      <li>
        <button
          type="button"
          aria-label="Account"
          class="flex h-full w-full cursor-pointer flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors"
          :class="accountOpen || isAccountActive ? 'text-(--accent-primary)' : 'text-(--ink-muted) active:text-(--ink-primary)'"
          @click="accountOpen = true"
        >
          <span
            class="flex h-5 w-5 items-center justify-center rounded-full border border-current font-display text-[10px] font-bold"
            aria-hidden="true"
          >
            {{ user?.name?.charAt(0).toUpperCase() || 'A' }}
          </span>
          <span>Account</span>
        </button>
      </li>
    </ul>
  </nav>

  <UDrawer v-model:open="accountOpen" direction="bottom" title="Account" class="lg:hidden">
    <template #content>
      <div class="space-y-4 px-5 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <div v-if="user">
          <p class="font-display text-base font-bold text-(--ink-primary)">{{ user.name }}</p>
          <p class="truncate text-xs text-(--ink-muted)">{{ user.email }}</p>
        </div>

        <div class="divide-y divide-(--glass-border) border-y border-(--glass-border)">
          <NuxtLink
            to="/admin/insights"
            class="flex items-center justify-between py-3 text-sm text-(--ink-secondary) active:text-(--ink-primary)"
          >
            <span>Portfolio Insights</span>
            <span aria-hidden="true" class="text-(--ink-muted)">›</span>
          </NuxtLink>
          <NuxtLink
            to="/admin/journal"
            class="flex items-center justify-between py-3 text-sm text-(--ink-secondary) active:text-(--ink-primary)"
          >
            <span>Journal &amp; Blog</span>
            <span aria-hidden="true" class="text-(--ink-muted)">›</span>
          </NuxtLink>
          <NuxtLink
            to="/admin/account"
            class="flex items-center justify-between py-3 text-sm text-(--ink-secondary) active:text-(--ink-primary)"
          >
            <span>Account &amp; Security</span>
            <span aria-hidden="true" class="text-(--ink-muted)">›</span>
          </NuxtLink>
          <div class="flex items-center justify-between py-3">
            <span class="text-sm text-(--ink-secondary)">Theme</span>
            <UiThemeToggle />
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2.5">
          <UiCrystalButton to="/" variant="glass" size="sm" class="w-full justify-center">
            Public Site ↗
          </UiCrystalButton>
          <UiCrystalButton
            variant="glass"
            size="sm"
            :loading="loggingOut"
            class="w-full justify-center"
            @click="handleLogout"
          >
            Sign out
          </UiCrystalButton>
        </div>
      </div>
    </template>
  </UDrawer>
</template>

<style scoped>
.mobile-nav {
  padding-bottom: env(safe-area-inset-bottom);
  background: color-mix(in srgb, var(--glass-bg-strong) 92%, transparent);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
}
</style>
