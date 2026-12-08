<script setup lang="ts">
import type { CertificationDto } from '@tara/contracts';
import gsap from 'gsap';
import { prefersReducedMotion } from '~/composables/useGsap';
import { formatMonthYear } from '~/utils/format';

const props = defineProps<{
  item: CertificationDto;
  busy: boolean;
}>();

const emit = defineEmits<{
  toggle: [];
  edit: [];
  delete: [];
  previewImage: [];
}>();

const rowRef = ref<HTMLElement | null>(null);
const spotlightRef = ref<HTMLElement | null>(null);
const edgeBarRef = ref<HTMLElement | null>(null);
const busyScanRef = ref<HTMLElement | null>(null);

const proofUrl = computed(() => props.item.image?.publicUrl ?? null);

const validityMeta = computed<{
  label: string;
  color: 'error' | 'success' | 'primary';
  icon: string;
}>(() => {
  if (!props.item.expiryDate) {
    return { label: 'No Expiry', color: 'primary', icon: 'i-lucide-infinity' };
  }
  const expired = Date.parse(props.item.expiryDate) < Date.now();
  return expired
    ? { label: 'Expired', color: 'error', icon: 'i-lucide-clock-alert' }
    : { label: 'Valid', color: 'success', icon: 'i-lucide-badge-check' };
});

let ctx: gsap.Context | null = null;
let busyTween: gsap.core.Tween | null = null;

watch(
  () => props.busy,
  (isBusy) => {
    busyTween?.kill();
    if (isBusy && busyScanRef.value && !prefersReducedMotion()) {
      busyTween = gsap.fromTo(
        busyScanRef.value,
        { xPercent: -100 },
        { xPercent: 100, duration: 1.05, repeat: -1, ease: 'power1.inOut' },
      );
    }
  },
);

onMounted(() => {
  if (prefersReducedMotion()) return;

  ctx = gsap.context(() => {
    const row = rowRef.value;
    const spot = spotlightRef.value;
    const edge = edgeBarRef.value;
    if (!row) return;

    gsap.from(row, {
      x: -16,
      opacity: 0,
      duration: 0.55,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    });

    const spotX = spot ? gsap.quickTo(spot, 'x', { duration: 0.25, ease: 'power2.out' }) : null;
    const spotY = spot ? gsap.quickTo(spot, 'y', { duration: 0.25, ease: 'power2.out' }) : null;

    row.addEventListener('mouseenter', () => {
      if (props.busy) return;

      if (edge) {
        gsap.to(edge, {
          scaleY: 1,
          opacity: 1,
          duration: 0.35,
          ease: 'back.out(2)',
          overwrite: 'auto',
        });
      }

      gsap.fromTo(
        row.querySelectorAll('.row-chip-pop'),
        { y: 3, scale: 0.96 },
        { y: 0, scale: 1, duration: 0.3, stagger: 0.03, ease: 'back.out(1.8)', overwrite: 'auto' },
      );
    });

    row.addEventListener('mousemove', (e: MouseEvent) => {
      if (props.busy || !spot || !spotX || !spotY) return;
      const rect = row.getBoundingClientRect();
      spotX(e.clientX - rect.left - 160);
      spotY(e.clientY - rect.top - 90);
      gsap.to(spot, { opacity: 1, duration: 0.25, overwrite: 'auto' });
    });

    row.addEventListener('mouseleave', () => {
      if (edge) {
        gsap.to(edge, {
          scaleY: 0.25,
          opacity: 0,
          duration: 0.3,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      }
      if (spot) {
        gsap.to(spot, { opacity: 0, duration: 0.35, overwrite: 'auto' });
      }
    });
  }, rowRef.value || undefined);
});

onUnmounted(() => {
  busyTween?.kill();
  ctx?.revert();
});
</script>

<template>
  <div
    ref="rowRef"
    class="group relative my-2.5 overflow-hidden rounded-2xl border border-(--glass-border) bg-(--glass-bg) px-4 py-3.5 shadow-sm backdrop-blur-xl transition-all duration-300 first:mt-0 last:mb-0 sm:px-5"
    :class="
      busy
        ? 'pointer-events-none opacity-80'
        : 'hover:translate-x-1 hover:border-(--glass-border-accent) hover:shadow-(--glass-shadow)'
    "
  >
    <!-- Left Tactical Neon Indicator Bar -->
    <div
      ref="edgeBarRef"
      class="pointer-events-none absolute top-2 bottom-2 left-0 w-1 origin-center scale-y-25 rounded-r-full bg-gradient-to-b from-primary-400 via-cyan-400 to-emerald-400 opacity-0 shadow-[0_0_12px_var(--color-primary-400)]"
    />

    <!-- Cursor Horizontal Spotlight -->
    <div
      ref="spotlightRef"
      class="pointer-events-none absolute top-0 left-0 z-0 h-44 w-80 rounded-full bg-radial from-primary-400/15 via-cyan-400/5 to-transparent opacity-0 blur-xl"
    />

    <!-- Busy Horizontal Energy Scanner -->
    <div
      v-show="busy"
      class="pointer-events-none absolute inset-0 z-20 overflow-hidden bg-(--surface-base)/15 backdrop-blur-[1px]"
    >
      <div
        ref="busyScanRef"
        class="h-full w-full bg-gradient-to-r from-transparent via-primary-400/25 to-transparent"
      />
    </div>

    <!-- Main Row Layout -->
    <div class="relative z-10 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
      <!-- Left Cluster: Index + Micro Proof Thumbnail + Metadata -->
      <div class="flex min-w-0 flex-1 items-start gap-3.5 sm:items-center">
        <!-- Tactical Sort Index + Micro Proof Thumbnail -->
        <div class="flex shrink-0 items-center gap-2.5">
          <div
            class="flex h-11 w-11 flex-col items-center justify-center rounded-xl border border-(--glass-border) bg-(--surface-subtle)/80 font-mono transition-colors group-hover:border-primary-500/35"
          >
            <span class="text-[8px] tracking-widest text-(--ink-muted) uppercase">ORD</span>
            <span class="text-xs font-bold text-(--ink-primary) group-hover:text-(--accent-primary)">
              {{ String(item.sortOrder).padStart(2, '0') }}
            </span>
          </div>

          <div
            class="relative hidden h-12 w-20 overflow-hidden rounded-xl border border-(--glass-border) bg-(--surface-subtle) sm:block"
          >
            <button
              v-if="proofUrl"
              type="button"
              class="block h-full w-full cursor-pointer focus:outline-none"
              :aria-label="`Inspect certificate proof image for ${item.name}`"
              @click="emit('previewImage')"
            >
              <img
                :src="proofUrl"
                :alt="`${item.name} certificate`"
                loading="lazy"
                class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
              />
            </button>
            <div v-else class="flex h-full w-full items-center justify-center">
              <UIcon
                name="i-lucide-award"
                class="size-4 text-(--ink-muted)/60 transition-colors group-hover:text-(--accent-primary)"
              />
            </div>
          </div>
        </div>

        <!-- Content Details -->
        <div class="min-w-0 flex-1 space-y-1.5">
          <div class="flex flex-wrap items-center gap-2">
            <h2
              class="font-display truncate text-base font-bold tracking-tight text-(--ink-primary) transition-colors group-hover:text-(--accent-primary)"
            >
              {{ item.name }}
            </h2>

            <div class="row-chip-pop">
              <AdminStatusBadge :status="item.status" />
            </div>

            <UBadge
              :color="validityMeta.color"
              variant="soft"
              size="xs"
              :icon="validityMeta.icon"
              class="row-chip-pop"
            >
              {{ validityMeta.label }}
            </UBadge>

            <UBadge
              v-if="proofUrl"
              color="info"
              variant="soft"
              size="xs"
              icon="i-lucide-image"
              class="row-chip-pop"
            >
              Photo
            </UBadge>
          </div>

          <!-- Issuer, Dates & Credential ID -->
          <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
            <span class="font-medium text-(--accent-primary)">{{ item.issuer }}</span>
            <span class="font-mono text-(--ink-muted) opacity-40">•</span>
            <span class="font-mono text-(--ink-muted)">
              Issued {{ formatMonthYear(item.issueDate) }}
              <template v-if="item.expiryDate"> · Exp {{ formatMonthYear(item.expiryDate) }}</template>
            </span>
            <template v-if="item.credentialId">
              <span class="font-mono text-(--ink-muted) opacity-40">•</span>
              <span class="font-mono text-(--ink-secondary)">ID: {{ item.credentialId }}</span>
            </template>
          </div>

          <!-- Micro Proof Telemetry -->
          <div class="flex flex-wrap items-center gap-3 font-mono text-[11px] text-(--ink-muted)">
            <span
              class="inline-flex items-center gap-1"
              :class="proofUrl ? 'text-cyan-400' : 'opacity-45'"
            >
              <UIcon name="i-lucide-image" class="size-3" />
              {{ proofUrl ? 'Proof Photo' : 'No Photo' }}
            </span>

            <a
              v-if="item.credentialUrl"
              :href="item.credentialUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1 text-(--accent-primary) underline-offset-4 hover:underline"
            >
              <span>Verify ↗</span>
            </a>
            <span v-else class="opacity-40">No Verification URL</span>
          </div>
        </div>
      </div>

      <!-- Right Cluster: Row Actions -->
      <div
        class="flex shrink-0 items-center justify-end border-t border-(--glass-border) pt-3 lg:border-t-0 lg:pt-0"
      >
        <AdminRowActions
          :status="item.status"
          :busy="busy"
          delete-label="Delete certification"
          @toggle="emit('toggle')"
          @edit="emit('edit')"
          @delete="emit('delete')"
        />
      </div>
    </div>
  </div>
</template>
