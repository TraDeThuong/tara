<script setup lang="ts">
const route = useRoute();
const { isAuthenticated } = useAuth();
const { refreshUnreadCount } = useContact();

const isLoginScreen = computed(() => route.path === '/admin/login' || !isAuthenticated.value);

onMounted(() => {
  if (!isLoginScreen.value) {
    void refreshUnreadCount();
  }
});

watch(isLoginScreen, (loginMode) => {
  if (!loginMode && import.meta.client) {
    void refreshUnreadCount();
  }
});

useHead({
  // viewport-fit=cover enables env(safe-area-inset-*) for the mobile bottom nav on iOS
  meta: [{ name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' }],
  htmlAttrs: {
    class: computed(() => (!isLoginScreen.value ? 'h-dvh overflow-hidden' : '')),
  },
  bodyAttrs: {
    class: computed(() => (!isLoginScreen.value ? 'h-dvh overflow-hidden' : '')),
  },
});
</script>

<template>
  <UApp>
    <div
      class="crystal-ambient-bg relative isolate text-(--ink-primary)"
      :class="isLoginScreen ? 'min-h-dvh' : 'h-dvh overflow-hidden'"
    >
      <!-- Minimal Full-Bleed Login Shell -->
      <div v-if="isLoginScreen" class="relative flex min-h-dvh flex-col">
        <AdminLayoutLoginHeader />

        <main class="relative flex min-h-dvh flex-1 flex-col">
          <slot />
        </main>
      </div>

      <!-- Authenticated Admin CMS Workspace Shell (Viewport-locked, fixed sidebar & topbar) -->
      <div v-else class="flex h-dvh overflow-hidden">
        <AdminLayoutSidebar />

        <!-- Main Workspace Column -->
        <div class="flex min-w-0 flex-1 flex-col overflow-hidden">
          <AdminLayoutTopbar class="shrink-0" />

          <main
            data-admin-scroller
            class="flex-1 overflow-y-auto px-3 pt-4 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 lg:py-5"
          >
            <div class="w-full">
              <slot />
            </div>
          </main>
        </div>

        <AdminLayoutMobileNav />
      </div>

      <UiSystemFeedback />
    </div>
  </UApp>
</template>
