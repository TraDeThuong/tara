<script setup lang="ts">
definePageMeta({
  layout: 'admin',
  middleware: 'auth',
});

useSeoMeta({
  title: 'Admin Workspace — TARA',
  robots: 'noindex, nofollow',
});

const { user, fetchMe } = useAuth();
const isDev = import.meta.dev;

const verifying = ref(false);
const verifyStatus = ref<'idle' | 'verified' | 'failed'>('idle');
const lastVerifiedAt = ref<string | null>(null);

async function reverifySession() {
  if (verifying.value) return;
  verifying.value = true;
  try {
    const freshUser = await fetchMe(true);
    if (freshUser) {
      verifyStatus.value = 'verified';
      lastVerifiedAt.value = new Date().toLocaleTimeString();
    } else {
      verifyStatus.value = 'failed';
      await navigateTo('/admin/login');
    }
  } finally {
    verifying.value = false;
  }
}

const upcomingSlices = [
  {
    step: 'Step 3.3–3.4',
    title: 'Portfolio CMS & Revisions',
    description:
      'Profile, Skills, Work Experience, Projects, Education, Certifications, and append-only PortfolioRevision audit trail.',
  },
  {
    step: 'Step 3.5',
    title: 'Cloudflare R2 Media Upload',
    description:
      'Presigned URL uploads (Upload-on-Save), HeadObject verification, and automatic cleanup of replaced assets.',
  },
  {
    step: 'Step 3.6',
    title: 'Contact Inbox',
    description:
      'Manage incoming visitor messages with read/unread state and rate-limited public submission.',
  },
];
</script>

<template>
  <div class="space-y-6">
    <!-- Active Session Hero Card -->
    <UiGlassCard variant="crystal" padding="lg">
      <div class="flex flex-col justify-between gap-6 md:flex-row md:items-center">
        <div class="space-y-2.5">
          <UiStatusBadge label="SESSION ACTIVE" tone="success" pulse />
          <h1 class="font-display text-2xl font-extrabold tracking-tight text-(--ink-primary) sm:text-3xl">
            Welcome back, <span class="text-crystal">{{ user?.name }}</span>
          </h1>
          <p class="text-sm text-(--ink-secondary)">
            Your Admin CMS route is protected by <code class="font-mono text-xs">requireAuth</code> + SSR cookie forwarding.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <UiCrystalButton
            variant="glass"
            size="sm"
            :loading="verifying"
            @click="reverifySession"
          >
            Re-verify Session (/me)
          </UiCrystalButton>
          <UiCrystalButton
            v-if="isDev"
            to="/design-system/studio"
            variant="holo-outline"
            size="sm"
          >
            Open Design Studio
          </UiCrystalButton>
        </div>
      </div>

      <!-- Session Details Grid -->
      <div class="mt-6 grid gap-3 border-t border-(--glass-border) pt-5 sm:grid-cols-3">
        <div class="rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/50 p-3.5">
          <p class="font-mono text-[10px] uppercase tracking-wider text-(--ink-muted)">Email</p>
          <p class="mt-1 truncate text-sm font-medium text-(--ink-primary)">{{ user?.email }}</p>
        </div>

        <div class="rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/50 p-3.5">
          <p class="font-mono text-[10px] uppercase tracking-wider text-(--ink-muted)">Role</p>
          <p class="mt-1 font-mono text-sm font-semibold text-(--accent-primary)">{{ user?.role }}</p>
        </div>

        <div class="rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/50 p-3.5">
          <p class="font-mono text-[10px] uppercase tracking-wider text-(--ink-muted)">Session Check</p>
          <p class="mt-1 font-mono text-xs text-(--ink-secondary)">
            <template v-if="verifyStatus === 'verified' && lastVerifiedAt">
              Verified at {{ lastVerifiedAt }}
            </template>
            <template v-else>
              Hydrated via SSR / Middleware
            </template>
          </p>
        </div>
      </div>
    </UiGlassCard>

    <!-- Upcoming Admin CMS Slices -->
    <div class="space-y-3">
      <p class="font-mono text-xs uppercase tracking-[0.16em] text-(--ink-muted)">
        Stage 3 Workspace Roadmap
      </p>

      <div class="grid gap-4 md:grid-cols-3">
        <UiGlassCard
          v-for="slice in upcomingSlices"
          :key="slice.step"
          variant="hud"
          padding="md"
        >
          <div class="space-y-2">
            <span class="font-mono text-[11px] font-semibold text-(--accent-primary)">
              {{ slice.step }}
            </span>
            <h2 class="font-display text-base font-bold text-(--ink-primary)">
              {{ slice.title }}
            </h2>
            <p class="text-xs leading-relaxed text-(--ink-secondary)">
              {{ slice.description }}
            </p>
          </div>
        </UiGlassCard>
      </div>
    </div>
  </div>
</template>
