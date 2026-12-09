<script setup lang="ts">
import type { ProjectDto } from '@tara/contracts';
import gsap from 'gsap';
import {
  PROJECT_CONTEXT_ICONS,
  PROJECT_CONTEXT_LABELS,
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

const rowRef = ref<HTMLElement | null>(null);
const spotlightRef = ref<HTMLElement | null>(null);
const edgeBarRef = ref<HTMLElement | null>(null);
const busyScanRef = ref<HTMLElement | null>(null);

const cover = computed(
  () => props.project.thumbnail?.publicUrl ?? props.project.videoThumbnail?.publicUrl ?? null,
);
const visibleTech = computed(() => props.project.techStack.slice(0, 3));
const hiddenTechCount = computed(() => Math.max(props.project.techStack.length - 3, 0));

const period = computed(() => projectPeriodLabel(props.project));

let ctx: gsap.Context | null = null;
let busyTween: gsap.core.Tween | null = null;

watch(
  () => props.busy,
  (isBusy) => {
    busyTween?.kill();
    if (isBusy && busyScanRef.value) {
      busyTween = gsap.fromTo(
        busyScanRef.value,
        { xPercent: -100 },
        { xPercent: 100, duration: 1.05, repeat: -1, ease: 'power1.inOut' },
      );
    }
  },
);

onMounted(() => {
  ctx = gsap.context(() => {
    const row = rowRef.value;
    const spot = spotlightRef.value;
    const edge = edgeBarRef.value;

    if (!row) return;

    // 1. Subtle horizontal slide-in entrance when rendering list
    gsap.from(row, {
      x: -16,
      opacity: 0,
      duration: 0.55,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    });

    // 2. Cursor spotlight tracking across the row
    const spotX = spot ? gsap.quickTo(spot, 'x', { duration: 0.25, ease: 'power2.out' }) : null;
    const spotY = spot ? gsap.quickTo(spot, 'y', { duration: 0.25, ease: 'power2.out' }) : null;

    row.addEventListener('mouseenter', () => {
      if (props.busy) return;

      // Illuminate left-edge energy bar
      if (edge) {
        gsap.to(edge, {
          scaleY: 1,
          opacity: 1,
          duration: 0.35,
          ease: 'back.out(2)',
          overwrite: 'auto',
        });
      }

      // Subtle ripple for badges & tech tags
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
    class="group relative my-2.5 overflow-hidden rounded-2xl border bg-(--glass-bg) px-4 py-3.5 shadow-sm backdrop-blur-xl transition-all duration-300 first:mt-0 last:mb-0 sm:px-5"
    :class="[
      busy
        ? 'pointer-events-none opacity-80'
        : 'hover:translate-x-1 hover:border-(--glass-border-accent) hover:shadow-(--glass-shadow)',
      project.featured
        ? 'border-primary-500/35 bg-gradient-to-r from-primary-500/[0.04] via-(--glass-bg) to-(--glass-bg)'
        : 'border-(--glass-border)',
    ]"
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
    <div
      class="relative z-10 flex flex-col justify-between gap-4 lg:flex-row lg:items-center"
    >
      <!-- Left Cluster: Index + Micro Cover + Metadata -->
      <div class="flex min-w-0 flex-1 items-start gap-3.5 sm:items-center">
        <!-- Tactical Sort Index + Micro Thumbnail -->
        <div class="flex shrink-0 items-center gap-2.5">
          <div
            class="flex h-11 w-11 flex-col items-center justify-center rounded-xl border border-(--glass-border) bg-(--surface-subtle)/80 font-mono transition-colors group-hover:border-primary-500/35"
          >
            <span class="text-[8px] tracking-widest text-(--ink-muted) uppercase">ORD</span>
            <span class="text-xs font-bold text-(--ink-primary) group-hover:text-primary-400">
              {{ String(project.sortOrder).padStart(2, '0') }}
            </span>
          </div>

          <div
            class="relative hidden h-12 w-20 overflow-hidden rounded-xl border border-(--glass-border) bg-(--surface-subtle) sm:block"
          >
            <img
              v-if="cover"
              :src="cover"
              :alt="`${project.title} preview`"
              loading="lazy"
              class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
            />
            <div v-else class="flex h-full w-full items-center justify-center">
              <UIcon
                name="i-lucide-layers"
                class="size-4 text-(--ink-muted)/60 transition-colors group-hover:text-primary-400"
              />
            </div>
          </div>
        </div>

        <!-- Content Details -->
        <div class="min-w-0 flex-1 space-y-1.5">
          <!-- Title & Status Badges -->
          <div class="flex flex-wrap items-center gap-2">
            <h2
              class="font-display truncate text-base font-bold tracking-tight text-(--ink-primary) transition-colors group-hover:text-primary-400"
            >
              {{ project.title }}
            </h2>

            <div class="row-chip-pop">
              <AdminStatusBadge :status="project.status" />
            </div>

            <UBadge
              v-if="project.featured"
              color="primary"
              variant="soft"
              size="xs"
              icon="i-lucide-star"
              class="row-chip-pop"
            >
              Featured
            </UBadge>

            <UBadge
              v-if="project.videoUrl"
              color="info"
              variant="soft"
              size="xs"
              icon="i-lucide-clapperboard"
              class="row-chip-pop"
            >
              Video
            </UBadge>
          </div>

          <!-- Slug, Role & Endpoint Indicators -->
          <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-xs text-(--ink-muted)">
            <span class="truncate">
              <span class="text-primary-400/80">/projects/</span>{{ project.slug }}
            </span>

            <template v-if="project.role">
              <span class="opacity-40">•</span>
              <span class="font-medium text-cyan-400/90">{{ project.role }}</span>
            </template>

            <span class="opacity-40">•</span>
            <span class="inline-flex items-center gap-1 text-[11px]">
              <UIcon :name="PROJECT_CONTEXT_ICONS[project.context]" class="size-3" />
              {{ PROJECT_CONTEXT_LABELS[project.context] }} ·
              {{ projectTeamLabel(project.teamSize) }}
            </span>

            <span class="opacity-40">•</span>
            <span v-if="period" class="text-[11px]">{{ period }}</span>
            <span
              v-else
              class="inline-flex items-center gap-1 text-[11px] text-amber-400"
              title="Edit the project to add its timeline"
            >
              <UIcon name="i-lucide-alert-triangle" class="size-3" /> No timeline
            </span>

            <span class="opacity-40">•</span>

            <!-- Endpoint Micro Telemetry -->
            <span class="inline-flex items-center gap-2 text-[11px]">
              <span
                class="inline-flex items-center gap-1"
                :class="project.repoUrl ? 'text-(--ink-secondary)' : 'opacity-35'"
                title="Repository URL"
              >
                <UIcon name="i-lucide-github" class="size-3" /> Repo
              </span>
              <span
                class="inline-flex items-center gap-1"
                :class="project.liveUrl ? 'text-emerald-400' : 'opacity-35'"
                title="Live URL"
              >
                <UIcon name="i-lucide-globe" class="size-3" /> Live
              </span>
            </span>
          </div>

          <!-- Summary + Compact Tech Stack Chips -->
          <div class="flex flex-col gap-2 pt-0.5 xl:flex-row xl:items-center xl:justify-between">
            <p class="line-clamp-1 max-w-2xl text-xs leading-relaxed text-(--ink-secondary)">
              {{ project.summary }}
            </p>

            <div v-if="visibleTech.length" class="flex shrink-0 flex-wrap items-center gap-1">
              <span
                v-for="tech in visibleTech"
                :key="tech"
                class="row-chip-pop rounded-md border border-(--glass-border) bg-(--surface-subtle)/75 px-1.5 py-0.5 font-mono text-[10px] text-(--ink-secondary)"
              >
                {{ tech }}
              </span>
              <span
                v-if="hiddenTechCount"
                :title="project.techStack.slice(3).join(', ')"
                class="rounded-md bg-primary-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-primary-400"
              >
                +{{ hiddenTechCount }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- Right Cluster: Row Actions -->
      <div
        class="flex shrink-0 items-center justify-end border-t border-(--glass-border) pt-3 lg:border-t-0 lg:pt-0"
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
    </div>
  </div>
</template>