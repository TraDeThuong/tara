<script setup lang="ts">
import type { CertificationDto } from '@tara/contracts';
import gsap from 'gsap';
import { formatMonthYear } from '~/utils/format';

/**
 * Left half of the Certifications section: full detail "screen" for the active folder.
 * Swaps smoothly with GSAP crossfade + horizontal scan sweep when another folder opens.
 */
const props = defineProps<{
  cert: CertificationDto;
  index: number;
  total: number;
}>();

const emit = defineEmits<{
  preview: [cert: CertificationDto];
}>();

const scanEl = ref<HTMLElement | null>(null);

const counter = computed(
  () => `${String(props.index + 1).padStart(2, '0')} / ${String(props.total).padStart(2, '0')}`,
);

const isExpired = computed(() => {
  if (!props.cert.expiryDate) return false;
  const expiry = new Date(props.cert.expiryDate);
  return !Number.isNaN(expiry.getTime()) && expiry.getTime() < Date.now();
});

const statusBadge = computed(() => {
  if (isExpired.value) {
    return { label: 'Expired', tone: 'warning' as const };
  }
  return { label: 'Verified Credential', tone: 'success' as const };
});

function onLeave(el: Element, done: () => void) {
  if (prefersReducedMotion()) return done();
  gsap.to(el, {
    opacity: 0,
    x: -16,
    duration: 0.2,
    ease: 'power2.in',
    onComplete: done,
  });
}

function onEnter(el: Element, done: () => void) {
  if (prefersReducedMotion()) return done();
  const items = el.querySelectorAll('[data-cert-item]');
  const tl = gsap.timeline({ onComplete: done });
  tl.fromTo(el, { opacity: 0, x: 24 }, { opacity: 1, x: 0, duration: 0.45, ease: 'power3.out' });
  if (items.length > 0) {
    tl.fromTo(
      items,
      { opacity: 0, y: 12 },
      {
        opacity: 1,
        y: 0,
        duration: 0.42,
        stagger: 0.05,
        ease: 'power3.out',
        clearProps: 'transform',
      },
      '<0.05',
    );
  }
  if (scanEl.value) {
    tl.fromTo(
      scanEl.value,
      { top: '0%', opacity: 1 },
      { top: '100%', opacity: 0, duration: 0.68, ease: 'power2.inOut' },
      0,
    );
  }
}
</script>

<template>
  <div class="cert-detail-screen glass-panel glass-hud-frame relative flex flex-col overflow-hidden rounded-2xl">
    <!-- Top HUD Strip -->
    <div class="flex items-center justify-between gap-3 border-b border-(--glass-border) px-5 py-3">
      <span class="font-mono text-[11px] uppercase tracking-[0.22em] text-(--accent-primary)">
        Credential Dossier // {{ counter }}
      </span>
      <span class="flex items-center gap-1.5" aria-hidden="true">
        <span class="h-1.5 w-1.5 rounded-full bg-(--accent-primary) shadow-[0_0_8px_var(--accent-glow)]" />
        <span class="h-1.5 w-1.5 rounded-full bg-(--accent-primary)/50" />
        <span class="h-1.5 w-1.5 rounded-full bg-(--accent-primary)/25" />
      </span>
    </div>

    <span
      ref="scanEl"
      class="detail-scan pointer-events-none absolute inset-x-0 z-10 h-px opacity-0"
      aria-hidden="true"
    />

    <div class="relative min-h-0 flex-1">
      <Transition mode="out-in" :css="false" @leave="onLeave" @enter="onEnter">
        <article :key="cert.id" class="flex h-full flex-col">
          <div class="min-h-0 flex-1 space-y-5 px-5 py-5 sm:px-6 sm:py-6">
            <!-- Proof Image Showcase OR Sleek Credential Header Strip -->
            <div v-if="cert.image?.publicUrl" data-cert-item>
              <button
                type="button"
                class="group relative flex h-56 w-full items-center justify-center overflow-hidden rounded-xl border border-(--glass-border) bg-(--surface-media) transition hover:border-(--accent-primary) sm:h-64"
                :aria-label="`Preview ${cert.name} certificate image`"
                @click="emit('preview', cert)"
              >
                <img
                  :src="cert.image.publicUrl"
                  :alt="`${cert.name} certificate`"
                  class="h-full w-full object-contain p-3 transition duration-500 group-hover:scale-[1.03]"
                />
                <span
                  class="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-(--overlay-scrim) px-3 py-1 font-mono text-[11px] text-(--ink-on-media) backdrop-blur-md transition group-hover:border-(--accent-primary)"
                >
                  Zoom Proof ↗
                </span>
              </button>
            </div>

            <div
              v-else
              data-cert-item
              class="flex items-center justify-between rounded-xl border border-(--glass-border) bg-(--surface-subtle)/60 px-4 py-3.5"
            >
              <div class="flex items-center gap-3">
                <span
                  class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-(--glass-border-accent) bg-(--glass-bg) font-display text-sm font-bold text-(--accent-primary)"
                  aria-hidden="true"
                >
                  {{ String(index + 1).padStart(2, '0') }}
                </span>
                <div class="min-w-0">
                  <p class="font-mono text-[10px] uppercase tracking-[0.2em] text-(--ink-muted)">
                    Digital Record
                  </p>
                  <p class="truncate text-xs font-medium text-(--ink-secondary)">
                    {{ cert.issuer }}
                  </p>
                </div>
              </div>
              <span class="font-mono text-[11px] text-(--ink-muted)">
                {{ cert.credentialUrl ? 'Online Verification Ready' : 'Archived Record' }}
              </span>
            </div>

            <!-- Title & Issuer -->
            <header data-cert-item class="space-y-2.5">
              <div class="flex flex-wrap items-center gap-2">
                <UiStatusBadge
                  :label="statusBadge.label"
                  :tone="statusBadge.tone"
                  style-variant="hud-bracket"
                />
                <span
                  v-if="cert.credentialUrl"
                  class="rounded-full border border-(--glass-border) bg-(--glass-bg) px-2.5 py-0.5 font-mono text-[11px] text-(--ink-secondary)"
                >
                  Publicly Verifiable
                </span>
              </div>

              <h3 class="font-display text-2xl font-bold tracking-tight text-(--ink-primary) sm:text-3xl">
                {{ cert.name }}
              </h3>

              <p class="text-base font-medium text-(--accent-primary)">
                {{ cert.issuer }}
              </p>
            </header>

            <!-- Credential Metadata Grid -->
            <dl data-cert-item class="grid gap-3 sm:grid-cols-3">
              <div class="rounded-xl border border-(--glass-border) bg-(--surface-subtle)/50 px-3.5 py-3">
                <dt class="font-mono text-[10px] uppercase tracking-[0.18em] text-(--ink-muted)">
                  Issued
                </dt>
                <dd class="mt-1 font-mono text-xs font-medium text-(--ink-primary)">
                  {{ formatMonthYear(cert.issueDate) || '—' }}
                </dd>
              </div>

              <div class="rounded-xl border border-(--glass-border) bg-(--surface-subtle)/50 px-3.5 py-3">
                <dt class="font-mono text-[10px] uppercase tracking-[0.18em] text-(--ink-muted)">
                  Expiration
                </dt>
                <dd
                  class="mt-1 font-mono text-xs font-medium"
                  :class="isExpired ? 'text-(--status-warning)' : 'text-(--ink-primary)'"
                >
                  {{ cert.expiryDate ? formatMonthYear(cert.expiryDate) : 'No Expiration' }}
                </dd>
              </div>

              <div class="rounded-xl border border-(--glass-border) bg-(--surface-subtle)/50 px-3.5 py-3">
                <dt class="font-mono text-[10px] uppercase tracking-[0.18em] text-(--ink-muted)">
                  Credential ID
                </dt>
                <dd class="mt-1 truncate font-mono text-xs font-medium text-(--ink-primary)" :title="cert.credentialId ?? undefined">
                  {{ cert.credentialId || 'N/A' }}
                </dd>
              </div>
            </dl>
          </div>

          <!-- Footer Actions -->
          <footer
            v-if="cert.image?.publicUrl || cert.credentialUrl"
            class="flex flex-wrap items-center justify-between gap-3 border-t border-(--glass-border) px-5 py-3.5 sm:px-6"
          >
            <div class="flex flex-wrap items-center gap-3">
              <UiCrystalButton
                v-if="cert.image?.publicUrl"
                variant="glass"
                size="sm"
                @click="emit('preview', cert)"
              >
                View Proof
              </UiCrystalButton>

              <UiCrystalButton
                v-if="cert.credentialUrl"
                :href="cert.credentialUrl"
                variant="primary"
                size="sm"
                external
              >
                Verify Credential ↗
              </UiCrystalButton>
            </div>

            <span class="font-mono text-[11px] text-(--ink-muted)">
              FOLDER_{{ String(index + 1).padStart(2, '0') }}
            </span>
          </footer>
        </article>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.detail-scan {
  background: linear-gradient(90deg, transparent, var(--accent-primary), transparent);
  box-shadow: 0 0 12px var(--accent-glow);
}
</style>
