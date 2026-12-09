<script setup lang="ts">
import type { ProjectDto } from '@tara/contracts';
import gsap from 'gsap';
import {
  PROJECT_CONTEXT_ICONS,
  PROJECT_CONTEXT_LABELS,
  isTeamProject,
  projectPeriodLabel,
  projectTeamLabel,
} from '~/utils/project-meta';

const props = defineProps<{
  project: ProjectDto;
  busy: boolean;
}>();

const emit = defineEmits<{
  toggle: [];
  delete: [];
}>();

const MAX_TECH = 4;

const cardRef = ref<HTMLElement | null>(null);
const spotlightRef = ref<HTMLElement | null>(null);
const scanlineRef = ref<HTMLElement | null>(null);
const busyOverlayRef = ref<HTMLElement | null>(null);

const cover = computed(
  () => props.project.thumbnail?.publicUrl ?? props.project.videoThumbnail?.publicUrl ?? null,
);
const visibleTech = computed(() => props.project.techStack.slice(0, MAX_TECH));
const hiddenTechCount = computed(() => Math.max(props.project.techStack.length - MAX_TECH, 0));

const period = computed(() => projectPeriodLabel(props.project));

let ctx: gsap.Context | null = null;
let busyTween: gsap.core.Tween | null = null;

// Energy sweep effect while card is busy
watch(
  () => props.busy,
  (isBusy) => {
    busyTween?.kill();
    if (isBusy && busyOverlayRef.value) {
      busyTween = gsap.fromTo(
        busyOverlayRef.value,
        { xPercent: -100 },
        { xPercent: 100, duration: 1.1, repeat: -1, ease: 'power1.inOut' },
      );
    }
  },
);

onMounted(() => {
  ctx = gsap.context(() => {
    const card = cardRef.value;
    const spot = spotlightRef.value;
    const scanline = scanlineRef.value;

    if (!card) return;

    // 1. Smooth entrance animation when card mounts into grid
    gsap.from(card, {
      y: 22,
      opacity: 0,
      scale: 0.97,
      duration: 0.65,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    });

    // 2. Smooth 60fps 3D Tilt & cursor spotlight via quickTo
    const rotX = gsap.quickTo(card, 'rotationX', { duration: 0.4, ease: 'power3.out' });
    const rotY = gsap.quickTo(card, 'rotationY', { duration: 0.4, ease: 'power3.out' });
    const spotX = spot ? gsap.quickTo(spot, 'x', { duration: 0.25, ease: 'power2.out' }) : null;
    const spotY = spot ? gsap.quickTo(spot, 'y', { duration: 0.25, ease: 'power2.out' }) : null;

    card.addEventListener('mouseenter', () => {
      if (props.busy) return;

      // Subtle bounce for badges & tech tags on card hover
      gsap.fromTo(
        card.querySelectorAll('.card-badge-pop'),
        { y: -4, scale: 0.92 },
        { y: 0, scale: 1, duration: 0.35, stagger: 0.04, ease: 'back.out(2)' },
      );

      gsap.fromTo(
        card.querySelectorAll('.tech-chip-wave'),
        { y: 3 },
        { y: 0, duration: 0.35, stagger: 0.03, ease: 'back.out(1.8)' },
      );

      // Laser scanline sweeping across the cover image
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
      class="group relative flex h-full flex-col overflow-hidden rounded-2xl border bg-(--glass-bg) shadow-(--glass-shadow) backdrop-blur-2xl transition-colors duration-300"
      :class="[
        busy ? 'pointer-events-none opacity-85' : 'hover:border-(--glass-border-accent)',
        project.featured
          ? 'border-primary-500/40 shadow-[0_0_28px_-10px_var(--color-primary-500)]'
          : 'border-(--glass-border)',
      ]"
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

      <!-- Cover Viewport -->
      <div
        class="relative aspect-video overflow-hidden border-b border-(--glass-border) bg-(--surface-subtle)"
      >
        <img
          v-if="cover"
          :src="cover"
          :alt="`${project.title} thumbnail`"
          loading="lazy"
          class="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-108"
        />
        <div
          v-else
          class="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-(--surface-base)/60"
        >
          <div
            class="absolute inset-0 bg-[radial-gradient(#ffffff10_1px,transparent_1px)] [background-size:14px_14px]"
          />
          <div
            class="relative flex h-11 w-11 items-center justify-center rounded-xl border border-(--glass-border) bg-(--surface-subtle)/80 text-(--ink-muted)/70 transition-transform duration-300 group-hover:scale-110 group-hover:text-primary-400"
          >
            <UIcon name="i-lucide-layers" class="size-5" />
          </div>
          <span class="relative mt-2 font-mono text-[10px] tracking-widest text-(--ink-muted)/70 uppercase">
            NO PREVIEW ASSET
          </span>
        </div>

        <!-- Subtle Gradient Vignette -->
        <div
          class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent opacity-70 transition-opacity duration-300 group-hover:opacity-85"
        />

        <!-- Cyber Scanline (Animated by GSAP on hover) -->
        <div
          ref="scanlineRef"
          class="pointer-events-none absolute right-0 left-0 z-10 h-0.5 bg-gradient-to-r from-transparent via-cyan-300 to-transparent opacity-0 shadow-[0_0_12px_2px_rgba(34,211,238,0.8)]"
        />

        <!-- Top Left Status & Feature Badges -->
        <div class="absolute top-2.5 left-2.5 z-10 flex flex-wrap items-center gap-1.5">
          <div class="card-badge-pop">
            <AdminStatusBadge :status="project.status" />
          </div>
          <UBadge
            v-if="project.featured"
            color="primary"
            variant="solid"
            size="xs"
            icon="i-lucide-star"
            class="card-badge-pop shadow-sm shadow-primary-500/40"
          >
            Featured
          </UBadge>
          <UBadge
            v-if="project.videoUrl"
            color="info"
            variant="solid"
            size="xs"
            icon="i-lucide-clapperboard"
            class="card-badge-pop"
          >
            Video
          </UBadge>
        </div>

        <!-- Top Right Tactical Index -->
        <span
          class="absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 rounded-md border border-white/15 bg-black/55 px-2 py-0.5 font-mono text-[10px] font-medium tracking-wider text-white/90 backdrop-blur-md"
        >
          <span class="h-1 w-1 rounded-full bg-primary-400" />
          IDX·{{ String(project.sortOrder).padStart(2, '0') }}
        </span>

        <!-- Bottom Overlay: Quick Endpoint Telemetry Pills -->
        <div class="absolute right-2.5 bottom-2 left-2.5 z-10 flex items-center justify-between">
          <span
            v-if="project.role"
            class="max-w-[65%] truncate rounded-md border border-white/10 bg-black/50 px-2 py-0.5 font-mono text-[10px] text-cyan-200 backdrop-blur-md"
          >
            {{ project.role }}
          </span>
          <span v-else />

          <div class="flex items-center gap-1.5">
            <span
              class="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] backdrop-blur-md transition-colors"
              :class="
                project.repoUrl
                  ? 'border-white/20 bg-black/55 text-white'
                  : 'border-white/5 bg-black/30 text-white/35'
              "
              title="Repository URL"
            >
              <UIcon name="i-lucide-github" class="size-3" />
            </span>
            <span
              class="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] backdrop-blur-md transition-colors"
              :class="
                project.liveUrl
                  ? 'border-emerald-400/35 bg-emerald-950/65 text-emerald-300'
                  : 'border-white/5 bg-black/30 text-white/35'
              "
              title="Live Deployment URL"
            >
              <UIcon name="i-lucide-globe" class="size-3" />
            </span>
          </div>
        </div>
      </div>

      <!-- Body -->
      <div class="relative z-10 flex flex-1 flex-col gap-3 p-4">
        <div class="space-y-1">
          <div class="flex items-start justify-between gap-2">
            <h2
              class="font-display line-clamp-1 text-base font-bold tracking-tight text-(--ink-primary) transition-colors group-hover:text-primary-400"
            >
              {{ project.title }}
            </h2>
            <UIcon
              name="i-lucide-arrow-up-right"
              class="mt-0.5 size-4 shrink-0 text-(--ink-muted) opacity-0 transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary-400 group-hover:opacity-100"
            />
          </div>

          <p class="truncate font-mono text-[11px] text-(--ink-muted)">
            <span class="text-primary-400/80">/projects/</span>{{ project.slug }}
          </p>
        </div>

        <!-- Context, Team & Timeline -->
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-(--ink-muted)">
          <span class="inline-flex items-center gap-1">
            <UIcon :name="PROJECT_CONTEXT_ICONS[project.context]" class="size-3" />
            {{ PROJECT_CONTEXT_LABELS[project.context] }}
          </span>
          <span class="opacity-40">•</span>
          <span class="inline-flex items-center gap-1">
            <UIcon :name="isTeamProject(project.teamSize) ? 'i-lucide-users' : 'i-lucide-user'" class="size-3" />
            {{ projectTeamLabel(project.teamSize) }}
          </span>
          <span class="opacity-40">•</span>
          <span v-if="period" class="font-mono">{{ period }}</span>
          <span v-else class="inline-flex items-center gap-1 text-amber-400" title="Edit the project to add its timeline">
            <UIcon name="i-lucide-alert-triangle" class="size-3" /> No timeline
          </span>
        </div>

        <p class="line-clamp-3 text-xs leading-relaxed text-(--ink-secondary)">
          {{ project.summary }}
        </p>

        <!-- Tech Stack Chips -->
        <div v-if="project.techStack.length" class="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
          <span
            v-for="tech in visibleTech"
            :key="tech"
            class="tech-chip-wave rounded-md border border-(--glass-border) bg-(--surface-subtle)/75 px-2 py-0.5 font-mono text-[10px] font-medium text-(--ink-secondary) transition-colors group-hover:border-primary-500/25 group-hover:text-(--ink-primary)"
          >
            {{ tech }}
          </span>
          <span
            v-if="hiddenTechCount"
            :title="project.techStack.slice(MAX_TECH).join(', ')"
            class="rounded-md border border-primary-500/25 bg-primary-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary-400"
          >
            +{{ hiddenTechCount }}
          </span>
        </div>
      </div>

      <!-- Actions Dock -->
      <div
        class="relative z-10 border-t border-(--glass-border) bg-(--surface-subtle)/35 px-4 py-3 backdrop-blur-md"
      >
        <AdminRowActions
          :status="project.status"
          :busy="busy"
          :view-to="`/projects/${project.slug}`"
          :edit-to="`/admin/projects/${project.id}`"
          delete-label="Delete project"
          @toggle="emit('toggle')"
          @delete="emit('delete')"
        />
      </div>
    </article>
  </div>
</template>