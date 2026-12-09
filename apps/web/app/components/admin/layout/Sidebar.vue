<script setup lang="ts">
const route = useRoute();
const { user, logout } = useAuth();
const primaryNavItems = useAdminNav();
const isAccountActive = computed(() => route.path.startsWith('/admin/account'));
const loggingOut = ref(false);
const isCollapsed = ref(false);

function toggleCollapse() {
  isCollapsed.value = !isCollapsed.value;
}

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
  <!-- AI Silicon Sidebar Shell (desktop only; mobile uses AdminLayoutMobileNav) -->
  <aside
    aria-label="Admin workspace navigation"
    class="ai-chip-shell group/sidebar relative z-30 my-3 ml-3 hidden h-[calc(100dvh-1.5rem)] shrink-0 flex-col justify-between transition-all duration-350 ease-[cubic-bezier(0.16,1,0.3,1)] lg:flex"
    :class="isCollapsed ? 'w-[78px]' : 'w-66'"
  >
    <!-- Animated Conic Neural Border -->
    <div class="ai-chip-border" aria-hidden="true" />

    <!-- Hardware Gold-Finger Pins (Top & Bottom) -->
    <div class="pointer-events-none absolute -top-[1px] inset-x-8 z-20 flex justify-between" aria-hidden="true">
      <span class="chip-pin h-[2px] w-5" />
      <span class="chip-pin h-[2px] w-5" />
    </div>
    <div class="pointer-events-none absolute -bottom-[1px] inset-x-8 z-20 flex justify-between" aria-hidden="true">
      <span class="chip-pin h-[2px] w-5" />
      <span class="chip-pin h-[2px] w-5" />
    </div>

    <!-- =========================================================
         UPGRADED: CYBERNETIC SIDE-DOCK HANDLE (EXPAND / COLLAPSE)
         ========================================================= -->
    <button
      type="button"
      :aria-label="isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'"
      :title="isCollapsed ? 'Expand Dock [ ]' : 'Collapse Dock [ ]'"
      class="cyber-dock-handle group/handle absolute top-1/2 -right-[14px] z-40 hidden h-16 w-[14px] -translate-y-1/2 cursor-pointer flex-col items-center justify-center border-y border-r border-(--glass-border-accent) bg-slate-950/95 text-(--accent-primary) shadow-[4px_0_16px_-2px_var(--accent-glow)] backdrop-blur-xl transition-all duration-300 hover:w-[18px] hover:-right-[18px] hover:bg-(--accent-primary)/15 lg:flex"
      @click="toggleCollapse"
    >
      <!-- Top & Bottom Micro LED Ticks -->
      <span class="h-1 w-[2px] rounded-full bg-(--accent-primary)/50 transition-colors group-hover/handle:bg-(--accent-primary)" />

      <!-- Custom Cybernetic Double-Chevron / Grip Icon -->
      <svg
        class="my-1.5 h-3 w-3 shrink-0 transition-transform duration-300"
        :class="isCollapsed ? 'rotate-180' : ''"
        viewBox="0 0 16 16"
        fill="none"
      >
        <!-- Vertical Dock Line -->
        <path
          d="M3.5 3V13"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
          class="opacity-50 group-hover/handle:opacity-100"
        />
        <!-- Precision Directional Chevron -->
        <path
          d="M11 4.5L7.5 8L11 11.5"
          stroke="currentColor"
          stroke-width="1.75"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>

      <span class="h-1 w-[2px] rounded-full bg-(--accent-primary)/50 transition-colors group-hover/handle:bg-(--accent-primary)" />
    </button>

    <!-- Main Inner Chassis -->
    <div class="relative z-10 flex h-full flex-col justify-between overflow-hidden rounded-[22px] bg-(--glass-bg-strong)/92 p-3.5 backdrop-blur-2xl">
      <!-- Precision Corner Brackets -->
      <span class="pointer-events-none absolute top-2.5 left-2.5 h-2 w-2 border-t border-l border-(--accent-primary)/40" aria-hidden="true" />
      <span class="pointer-events-none absolute top-2.5 right-2.5 h-2 w-2 border-t border-r border-(--accent-primary)/40" aria-hidden="true" />
      <span class="pointer-events-none absolute bottom-2.5 left-2.5 h-2 w-2 border-b border-l border-(--accent-primary)/40" aria-hidden="true" />
      <span class="pointer-events-none absolute bottom-2.5 right-2.5 h-2 w-2 border-b border-r border-(--accent-primary)/40" aria-hidden="true" />

      <!-- Subtle Circuit Matrix Background -->
      <div class="circuit-grid pointer-events-none absolute inset-0 opacity-25" aria-hidden="true" />

      <!-- Top Section: Header & Navigation -->
      <div class="relative z-10 flex flex-col space-y-5 overflow-y-auto overflow-x-hidden pr-0.5 no-scrollbar">
        <!-- Brand Header + Integrated Dock Toggle -->
        <div
          class="flex items-center border-b border-(--glass-border) pb-3.5"
          :class="isCollapsed ? 'justify-center' : 'justify-between px-1'"
        >
          <!-- Logo / Expand Trigger when collapsed -->
          <div class="flex items-center gap-2.5">
            <button
              v-if="isCollapsed"
              type="button"
              title="Expand Navigation"
              class="group/logo relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-(--glass-border-accent) bg-slate-950/90 shadow-[inset_0_0_12px_var(--accent-glow)] transition-all hover:scale-105 hover:border-(--accent-primary)"
              @click="toggleCollapse"
            >
              <!-- Default Core Emblem (fades out on hover) -->
              <span
                class="h-2.5 w-2.5 rotate-45 rounded-[2px] bg-gradient-to-br from-(--accent-primary) to-(--accent-secondary) shadow-[0_0_10px_var(--accent-primary)] transition-all duration-200 group-hover/logo:scale-0 group-hover/logo:opacity-0"
              />
              <!-- Sidebar Expand Icon (fades in on hover) -->
              <svg
                class="absolute h-4 w-4 scale-75 text-(--accent-primary) opacity-0 transition-all duration-200 group-hover/logo:scale-100 group-hover/logo:opacity-100"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <rect width="18" height="18" x="3" y="3" rx="2" />
                <path d="M9 3v18" />
                <path d="m14 9 3 3-3 3" />
              </svg>
            </button>

            <NuxtLink
              v-else
              to="/admin"
              class="group/brand inline-flex items-center gap-3 font-display text-sm font-bold tracking-[0.16em] text-(--ink-primary)"
            >
              <!-- AI Processor Core Emblem -->
              <div class="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-(--glass-border-accent) bg-slate-950/85 shadow-[inset_0_0_10px_var(--accent-glow)]">
                <span
                  class="h-2.5 w-2.5 rotate-45 rounded-[2px] bg-gradient-to-br from-(--accent-primary) to-(--accent-secondary) shadow-[0_0_8px_var(--accent-primary)] transition-transform duration-500 group-hover/brand:rotate-135"
                />
                <span class="absolute top-1 left-1 h-0.5 w-0.5 rounded-full bg-(--accent-primary)" />
                <span class="absolute top-1 right-1 h-0.5 w-0.5 rounded-full bg-(--accent-primary)" />
                <span class="absolute bottom-1 left-1 h-0.5 w-0.5 rounded-full bg-(--accent-primary)" />
                <span class="absolute bottom-1 right-1 h-0.5 w-0.5 rounded-full bg-(--accent-primary)" />
              </div>

              <div class="flex flex-col leading-none">
                <span class="flex items-center gap-1.5">
                  TARA CMS
                  <span class="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
                </span>
                <span class="mt-1 font-mono text-[9px] font-normal tracking-[0.22em] text-(--accent-primary)/85">
                  AI.CORE // v3.4
                </span>
              </div>
            </NuxtLink>
          </div>

          <!-- Header Panel-Collapse Icon Button (Desktop Expanded) -->
          <button
            v-if="!isCollapsed"
            type="button"
            title="Collapse Sidebar"
            aria-label="Collapse sidebar"
            class="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-transparent text-(--ink-muted) transition-all hover:border-(--glass-border-accent) hover:bg-(--accent-primary)/10 hover:text-(--accent-primary)"
            @click="toggleCollapse"
          >
            <!-- Clean IDE Sidebar Layout Icon -->
            <svg
              class="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <rect width="18" height="18" x="3" y="3" rx="2.5" />
              <path d="M9 3v18" />
              <path d="m16 15-3-3 3-3" />
            </svg>
          </button>
        </div>

        <!-- Navigation Links -->
        <nav class="space-y-1">
          <div
            class="flex items-center px-2 pb-1.5"
            :class="isCollapsed ? 'justify-center' : 'justify-between'"
          >
            <p
              v-if="!isCollapsed"
              class="font-mono text-[9px] font-semibold uppercase tracking-[0.2em] text-(--ink-muted)"
            >
              // Neural Modules
            </p>
            <span v-else class="h-[1px] w-5 bg-(--glass-border-accent)/60" />
          </div>

          <template v-for="item in primaryNavItems" :key="item.label">
            <!-- Active / Available Link -->
            <NuxtLink
              v-if="item.to"
              :to="item.to"
              :title="isCollapsed ? item.label : undefined"
              class="group relative flex items-center rounded-xl py-2.5 text-xs font-medium transition-all duration-200"
              :class="[
                isCollapsed ? 'justify-center px-0' : 'justify-between px-3',
                item.active
                  ? 'border border-(--glass-border-accent) bg-(--accent-primary)/12 text-(--accent-primary) shadow-[inset_0_0_18px_-4px_var(--accent-glow)]'
                  : 'border border-transparent text-(--ink-secondary) hover:border-(--glass-border) hover:bg-(--glass-bg) hover:text-(--ink-primary)',
              ]"
            >
              <!-- Left Active Laser Bar -->
              <span
                v-if="item.active"
                class="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-(--accent-primary) shadow-[0_0_12px_var(--accent-primary)]"
              />

              <div class="flex items-center gap-3">
                <span class="relative inline-flex shrink-0">
                  <svg
                    class="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110"
                    :class="item.active ? 'text-(--accent-primary) drop-shadow-[0_0_6px_var(--accent-glow)]' : 'text-(--ink-muted) group-hover:text-(--ink-primary)'"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <path :d="item.icon" />
                  </svg>
                  <span
                    v-if="isCollapsed && item.count && item.count > 0"
                    class="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.85)]"
                  />
                </span>

                <span v-if="!isCollapsed" class="truncate tracking-wide">
                  {{ item.label }}
                </span>
              </div>

              <!-- Unread Counter Pill or Active Node Pulse -->
              <span
                v-if="!isCollapsed && item.count && item.count > 0"
                class="inline-flex min-w-5 items-center justify-center rounded-full border border-(--glass-border-accent) bg-(--accent-primary)/15 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-(--accent-primary)"
              >
                {{ item.count > 99 ? '99+' : item.count }}
              </span>
              <span v-else-if="!isCollapsed" class="flex h-2 w-2 items-center justify-center">
                <span class="h-1.5 w-1.5 rounded-full bg-(--accent-primary) shadow-[0_0_8px_var(--accent-primary)]" />
              </span>
            </NuxtLink>

            <!-- Upcoming / Locked Module -->
            <div
              v-else
              aria-disabled="true"
              :title="isCollapsed ? `${item.label} (Step ${item.badge})` : `Planned for Step ${item.badge}`"
              class="group relative flex select-none items-center rounded-xl border border-transparent py-2 text-xs text-(--ink-muted)/70 transition-colors hover:border-(--glass-border)/50 hover:bg-(--surface-subtle)/30"
              :class="isCollapsed ? 'justify-center px-0' : 'justify-between px-3'"
            >
              <div class="flex items-center gap-3">
                <svg
                  class="h-4 w-4 shrink-0 opacity-60"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path :d="item.icon" />
                </svg>
                <span v-if="!isCollapsed" class="truncate">{{ item.label }}</span>
              </div>

              <span
                v-if="!isCollapsed"
                class="rounded border border-(--glass-border) bg-(--surface-subtle)/70 px-1.5 py-0.5 font-mono text-[9px] tracking-wider text-(--ink-muted)"
              >
                v{{ item.badge }}
              </span>
            </div>
          </template>
        </nav>
      </div>

      <!-- Bottom Section: User Telemetry & Sign Out -->
      <div class="relative z-10 space-y-2.5 border-t border-(--glass-border) pt-3.5">
        <!-- User Card (links to Account & Security) -->
        <NuxtLink
          v-if="user"
          to="/admin/account"
          aria-label="Account & Security"
          class="relative block overflow-hidden rounded-xl border bg-(--surface-subtle)/70 transition-all hover:border-(--glass-border-accent)"
          :class="[
            isCollapsed ? 'flex justify-center p-2' : 'p-2.5',
            isAccountActive ? 'border-(--glass-border-accent) shadow-[inset_0_0_18px_-4px_var(--accent-glow)]' : 'border-(--glass-border)',
          ]"
          :title="isCollapsed ? `${user.name} — Account & Security` : 'Account & Security'"
        >
          <div
            v-if="isCollapsed"
            class="relative flex h-8 w-8 items-center justify-center rounded-lg border border-(--glass-border-accent) bg-(--accent-primary)/15 font-display text-xs font-bold text-(--accent-primary)"
          >
            {{ user.name?.charAt(0).toUpperCase() || 'A' }}
            <span class="absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full border border-(--surface-subtle) bg-(--status-success)" />
          </div>

          <div v-else class="flex items-center gap-2.5">
            <div
              class="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-(--glass-border-accent) bg-(--accent-primary)/12 font-display text-sm font-bold text-(--accent-primary)"
            >
              {{ user.name?.charAt(0).toUpperCase() || 'A' }}
              <span class="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-(--surface-subtle) bg-(--status-success)" />
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5">
                <p class="truncate font-display text-xs font-bold text-(--ink-primary)">
                  {{ user.name }}
                </p>
                <span
                  class="shrink-0 rounded border border-(--glass-border-accent) bg-(--accent-primary)/10 px-1.5 py-px font-mono text-[9px] font-semibold tracking-wider text-(--accent-primary) uppercase"
                >
                  {{ user.role }}
                </span>
              </div>
              <p class="mt-0.5 truncate font-mono text-[10px] text-(--ink-muted)">
                {{ user.email }}
              </p>
            </div>
          </div>
        </NuxtLink>

        <!-- Logout Button -->
        <UiCrystalButton
          variant="glass"
          size="sm"
          :loading="loggingOut"
          class="w-full justify-center"
          :title="isCollapsed ? 'Terminate Session' : undefined"
          @click="handleLogout"
        >
          <span class="inline-flex items-center gap-2">
            <svg
              class="h-3.5 w-3.5 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
            </svg>
            <span v-if="!isCollapsed">Terminate Session</span>
          </span>
        </UiCrystalButton>
      </div>
    </div>
  </aside>

</template>

<style scoped>
/* AI chip shell with an animated glowing border */
.ai-chip-shell {
  position: relative;
  border-radius: 24px;
  padding: 1.5px;
  background: var(--glass-border);
  box-shadow:
    0 20px 50px -15px rgba(0, 0, 0, 0.7),
    0 0 28px -8px var(--accent-glow);
}

/* Animated electron beam sweeping along the border (Conic Beam) */
.ai-chip-border {
  position: absolute;
  inset: 0;
  border-radius: 24px;
  padding: 1.5px;
  background: conic-gradient(
    from var(--chip-angle, 0deg),
    transparent 0%,
    transparent 62%,
    var(--accent-primary) 80%,
    var(--accent-secondary) 92%,
    transparent 100%
  );
  -webkit-mask:
    linear-gradient(#fff 0 0) content-box,
    linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  pointer-events: none;
  animation: chip-pulse-rotate 5.5s linear infinite;
}

/* Chamfered mechanical handle attached to the right edge of the sidebar */
.cyber-dock-handle {
  clip-path: polygon(0 0, 100% 14%, 100% 86%, 0 100%);
  border-top-right-radius: 6px;
  border-bottom-right-radius: 6px;
}

/* PCB gold-finger connector pins */
.chip-pin {
  background: linear-gradient(90deg, transparent, var(--accent-primary), transparent);
  opacity: 0.85;
}

/* Subtle inner circuit trace grid */
.circuit-grid {
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.04) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.04) 1px, transparent 1px);
  background-size: 18px 18px;
  mask-image: radial-gradient(circle at 50% 25%, black 25%, transparent 82%);
}

@property --chip-angle {
  syntax: '<angle>';
  initial-value: 0deg;
  inherits: false;
}

@keyframes chip-pulse-rotate {
  0% {
    --chip-angle: 0deg;
  }
  100% {
    --chip-angle: 360deg;
  }
}

.no-scrollbar::-webkit-scrollbar {
  display: none;
}
.no-scrollbar {
  -ms-overflow-style: none;
  scrollbar-width: none;
}
</style>