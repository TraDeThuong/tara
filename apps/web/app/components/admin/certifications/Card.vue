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

const cardRef = ref<HTMLElement | null>(null);
const spotlightRef = ref<HTMLElement | null>(null);
const scanlineRef = ref<HTMLElement | null>(null);
const busyOverlayRef = ref<HTMLElement | null>(null);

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
    if (isBusy && busyOverlayRef.value && !prefersReducedMotion()) {
      busyTween = gsap.fromTo(
        busyOverlayRef.value,
        { xPercent: -100 },
        { xPercent: 100, duration: 1.1, repeat: -1, ease: 'power1.inOut' },
      );
    }
  },
);

onMounted(() => {
  if (prefersReducedMotion()) return;

  ctx = gsap.context(() => {
    const card = cardRef.value;
    const spot = spotlightRef.value;
    const scanline = scanlineRef.value;
    if (!card) return;

    gsap.from(card, {
      y: 22,
      opacity: 0,
      scale: 0.97,
      duration: 0.65,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    });

    const rotX = gsap.quickTo(card, 'rotationX', { duration: 0.4, ease: 'power3.out' });
    const rotY = gsap.quickTo(card, 'rotationY', { duration: 0.4, ease: 'power3.out' });
    const spotX = spot ? gsap.quickTo(spot, 'x', { duration: 0.25, ease: 'power2.out' }) : null;
    const spotY = spot ? gsap.quickTo(spot, 'y', { duration: 0.25, ease: 'power2.out' }) : null;

    card.addEventListener('mouseenter', () => {
      if (props.busy) return;

      gsap.fromTo(
        card.querySelectorAll('.card-badge-pop'),
        { y: -4, scale: 0.92 },
        { y: 0, scale: 1, duration: 0.35, stagger: 0.04, ease: 'back.out(2)' },
      );

      if (scanline) {
        gsap.fromTo(
          scanline,
          { top: '-10%', opacity: 0.85 },
          { top: '110%', opacity: 0, duration: 0.85, ease: 'power2.inOut' },
        );
      }
    });

    card.addEventListener('mousemove', (e: MouseEvent) => {
      if (props.busy) return;
      const rect = card.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const relY = e.clientY - rect.top;
      const normX = (relX / rect.width - 0.5) * 2;
      const normY = (relY / rect.height - 0.5) * 2;

      rotX(-normY * 4.5);
      rotY(normX * 4.5);

      if (spot && spotX && spotY) {
        spotX(relX - 130);
        spotY(relY - 130);
        gsap.to(spot, { opacity: 1, duration: 0.25, overwrite: 'auto' });
      }
    });

    card.addEventListener('mouseleave', () => {
      rotX(0);
      rotY(0);
      if (spot) {
        gsap.to(spot, { opacity: 0, duration: 0.35, overwrite: 'auto' });
      }
    });
  }, cardRef.value || undefined);
});

onUnmounted(() => {
  busyTween?.kill();
  ctx?.revert();
});
</script>

<template>
  <div style="perspective: 1000px" class="h-full">
    <article
      ref="cardRef"
      class="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-(--glass-border) bg-(--glass-bg) shadow-(--glass-shadow) backdrop-blur-2xl transition-colors duration-300"
      :class="busy ? 'pointer-events-none opacity-85' : 'hover:border-(--glass-border-accent)'"
      style="transform-style: preserve-3d"
    >
      <!-- Cursor Holographic Spotlight -->
      <div
        ref="spotlightRef"
        class="pointer-events-none absolute top-0 left-0 z-20 h-64 w-64 rounded-full bg-radial from-primary-400/20 via-cyan-400/8 to-transparent opacity-0 blur-xl"
      />

      <!-- Busy Shimmer Scan Bar -->
      <div
        v-show="busy"
        class="pointer-events-none absolute inset-0 z-30 overflow-hidden bg-(--surface-base)/20 backdrop-blur-[1px]"
      >
        <div
          ref="busyOverlayRef"
          class="h-full w-full bg-gradient-to-r from-transparent via-primary-400/25 to-transparent"
        />
      </div>

      <!-- Proof Image Viewport -->
      <div class="relative aspect-[16/10] overflow-hidden border-b border-(--glass-border) bg-(--surface-subtle)">
        <button
          v-if="proofUrl"
          type="button"
          class="group/img relative block h-full w-full cursor-pointer text-left focus:outline-none"
          :aria-label="`Inspect certificate proof image for ${item.name}`"
          @click="emit('previewImage')"
        >
          <img
            :src="proofUrl"
            :alt="`${item.name} certificate`"
            loading="lazy"
            class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <span
            class="absolute right-2.5 bottom-2.5 z-10 inline-flex items-center gap-1 rounded-md border border-white/20 bg-black/65 px-2 py-0.5 font-mono text-[10px] font-medium text-white opacity-85 backdrop-blur-md transition-opacity group-hover/img:opacity-100"
          >
            <UIcon name="i-lucide-zoom-in" class="size-3 text-cyan-300" />
            Inspect Proof
          </span>
        </button>

        <div
          v-else
          class="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-(--surface-base)/60 px-4 text-center"
        >
          <div
            class="absolute inset-0 bg-[radial-gradient(#ffffff10_1px,transparent_1px)] [background-size:14px_14px]"
          />
          <div
            class="relative flex h-11 w-11 items-center justify-center rounded-xl border border-(--glass-border) bg-(--surface-subtle)/80 text-(--ink-muted)/70 transition-transform duration-300 group-hover:scale-110 group-hover:text-(--accent-primary)"
          >
            <UIcon name="i-lucide-shield-check" class="size-5" />
          </div>
          <span class="relative mt-2 font-mono text-[10px] tracking-widest text-(--ink-muted)/75 uppercase">
            NO PROOF IMAGE · STEP 3.5 R2 VAULT
          </span>
        </div>

        <!-- Gradient Vignette -->
        <div
          class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent opacity-65 transition-opacity duration-300 group-hover:opacity-80"
        />

        <!-- Cyber Scanline -->
        <div
          ref="scanlineRef"
          class="pointer-events-none absolute right-0 left-0 z-10 h-0.5 bg-gradient-to-r from-transparent via-cyan-300 to-transparent opacity-0 shadow-[0_0_12px_2px_rgba(34,211,238,0.8)]"
        />

        <!-- Top Left Status & Validity Badges -->
        <div class="pointer-events-none absolute top-2.5 left-2.5 z-10 flex flex-wrap items-center gap-1.5">
          <div class="card-badge-pop">
            <AdminStatusBadge :status="item.status" />
          </div>
          <UBadge
            :color="validityMeta.color"
            variant="solid"
            size="xs"
            :icon="validityMeta.icon"
            class="card-badge-pop shadow-sm"
          >
            {{ validityMeta.label }}
          </UBadge>
        </div>

        <!-- Top Right Order Pill -->
        <span
          class="pointer-events-none absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 rounded-md border border-white/15 bg-black/55 px-2 py-0.5 font-mono text-[10px] font-medium tracking-wider text-white/90 backdrop-blur-md"
        >
          <span class="h-1 w-1 rounded-full bg-primary-400" />
          ORD #{{ String(item.sortOrder).padStart(2, '0') }}
        </span>
      </div>

      <!-- Body -->
      <div class="relative z-10 flex flex-1 flex-col gap-3 p-4">
        <div class="space-y-1">
          <h2
            class="font-display line-clamp-2 text-base font-bold tracking-tight text-(--ink-primary) transition-colors group-hover:text-(--accent-primary)"
          >
            {{ item.name }}
          </h2>
          <p class="truncate text-sm font-medium text-(--accent-primary)">
            {{ item.issuer }}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2 font-mono text-[11px] text-(--ink-muted)">
          <span class="inline-flex items-center gap-1">
            <UIcon name="i-lucide-calendar-check" class="size-3 text-(--accent-primary)" />
            Issued {{ formatMonthYear(item.issueDate) }}
          </span>
          <template v-if="item.expiryDate">
            <span class="opacity-40">•</span>
            <span>Exp {{ formatMonthYear(item.expiryDate) }}</span>
          </template>
        </div>

        <div v-if="item.credentialId" class="flex flex-wrap items-center gap-1.5">
          <span
            class="inline-flex max-w-full items-center gap-1 truncate rounded-md border border-(--glass-border) bg-(--surface-subtle)/80 px-2 py-0.5 font-mono text-[10px] text-(--ink-secondary)"
            :title="item.credentialId"
          >
            <UIcon name="i-lucide-hash" class="size-3 shrink-0 text-(--ink-muted)" />
            <span class="truncate">{{ item.credentialId }}</span>
          </span>
        </div>

        <!-- Proof Telemetry Row -->
        <div
          class="mt-auto flex items-center justify-between gap-2 border-t border-(--glass-border) pt-2.5 font-mono text-[11px]"
        >
          <span
            class="inline-flex items-center gap-1"
            :class="proofUrl ? 'text-cyan-400' : 'text-(--ink-muted) opacity-55'"
          >
            <UIcon name="i-lucide-image" class="size-3.5" />
            {{ proofUrl ? 'Photo Attached' : 'No Photo' }}
          </span>

          <a
            v-if="item.credentialUrl"
            :href="item.credentialUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1 text-(--accent-primary) underline-offset-4 transition-opacity hover:underline hover:opacity-85"
          >
            <span>Verify</span>
            <UIcon name="i-lucide-arrow-up-right" class="size-3.5" />
          </a>
          <span v-else class="text-(--ink-muted) opacity-45">No URL</span>
        </div>
      </div>

      <!-- Actions Dock -->
      <div class="relative z-10 border-t border-(--glass-border) bg-(--surface-subtle)/35 px-4 py-3 backdrop-blur-md">
        <AdminRowActions
          :status="item.status"
          :busy="busy"
          delete-label="Delete certification"
          @toggle="emit('toggle')"
          @edit="emit('edit')"
          @delete="emit('delete')"
        />
      </div>
    </article>
  </div>
</template>
