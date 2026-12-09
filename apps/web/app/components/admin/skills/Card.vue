<script setup lang="ts">
import gsap from 'gsap';
import type { SkillDto } from '@tara/contracts';

const props = defineProps<{
  skill: SkillDto;
  busy: boolean;
  /** Core Stack is full and this skill is not in it. */
  featureLocked: boolean;
  featureBusy?: boolean;
}>();

const emit = defineEmits<{
  toggle: [];
  feature: [];
  edit: [];
  delete: [];
}>();

const meta = computed(() => proficiencyMeta(props.skill.proficiency));
const isPublished = computed(() => props.skill.status === 'PUBLISHED');

// Template Refs
const cardRef = ref<HTMLElement | null>(null);
const glareRef = ref<HTMLElement | null>(null);
const gridRef = ref<HTMLElement | null>(null);
const titleRef = ref<HTMLElement | null>(null);
const barRefs = ref<HTMLElement[]>([]);

// GSAP QuickTo setters for smooth 60fps motion
let rotateXTo: gsap.QuickToFunc;
let rotateYTo: gsap.QuickToFunc;
let glareXTo: gsap.QuickToFunc;
let glareYTo: gsap.QuickToFunc;
let ctx: gsap.Context;

const isHovered = ref(false);

onMounted(() => {
  if (!cardRef.value) return;

  ctx = gsap.context(() => {
    // 1. Entrance Animation: card lands like a hardware module
    gsap.from(cardRef.value, {
      y: 28,
      opacity: 0,
      scale: 0.94,
      rotationX: 8,
      duration: 0.75,
      ease: 'expo.out',
      clearProps: 'transform,opacity',
    });

    // 2. Energy Bars Ignition: sequential charge-up
    if (barRefs.value.length) {
      gsap.from(barRefs.value, {
        scaleX: 0,
        transformOrigin: 'left center',
        duration: 0.6,
        stagger: 0.1,
        delay: 0.25,
        ease: 'back.out(1.7)',
      });
    }

    // 3. Initialize QuickTo for 3D tilt & glare lighting
    rotateXTo = gsap.quickTo(cardRef.value, 'rotationX', { duration: 0.45, ease: 'power3.out' });
    rotateYTo = gsap.quickTo(cardRef.value, 'rotationY', { duration: 0.45, ease: 'power3.out' });

    if (glareRef.value) {
      glareXTo = gsap.quickTo(glareRef.value, 'x', { duration: 0.35, ease: 'power2.out' });
      glareYTo = gsap.quickTo(glareRef.value, 'y', { duration: 0.35, ease: 'power2.out' });
    }
  }, cardRef.value);
});

onUnmounted(() => {
  ctx?.revert();
});

// Physical feedback when Published / Draft status changes
watch(isPublished, () => {
  if (!cardRef.value) return;
  gsap.fromTo(
    cardRef.value,
    { scale: 0.975 },
    { scale: 1, duration: 0.45, ease: 'elastic.out(1.2, 0.5)' },
  );
});

function handlePointerEnter() {
  isHovered.value = true;
  if (!cardRef.value) return;

  // Depth Z-lift separation effect
  gsap.to(cardRef.value, {
    y: -6,
    scale: 1.015,
    duration: 0.4,
    ease: 'power3.out',
  });

  if (glareRef.value) {
    gsap.to(glareRef.value, { opacity: 0.85, duration: 0.3 });
  }
  if (gridRef.value) {
    gsap.to(gridRef.value, { opacity: 1, duration: 0.4 });
  }
}

function handlePointerMove(event: MouseEvent) {
  if (!cardRef.value) return;
  const rect = cardRef.value.getBoundingClientRect();
  const relX = event.clientX - rect.left;
  const relY = event.clientY - rect.top;

  // Normalize coordinates from -0.5 to 0.5
  const normX = relX / rect.width - 0.5;
  const normY = relY / rect.height - 0.5;

  // Max tilt angle +-9 deg
  rotateXTo?.(-normY * 18);
  rotateYTo?.(normX * 18);

  // Move specular glare center
  glareXTo?.(relX - rect.width / 2);
  glareYTo?.(relY - rect.height / 2);
}

function handlePointerLeave() {
  isHovered.value = false;
  if (!cardRef.value) return;

  // Return card to neutral balance with spring easing
  gsap.to(cardRef.value, {
    y: 0,
    scale: 1,
    rotationX: 0,
    rotationY: 0,
    duration: 0.7,
    ease: 'elastic.out(1, 0.65)',
  });

  if (glareRef.value) {
    gsap.to(glareRef.value, { opacity: 0, duration: 0.4 });
  }
  if (gridRef.value) {
    gsap.to(gridRef.value, { opacity: 0, duration: 0.4 });
  }
}

// Subtle micro-shake on Delete click for tactile warning
function handleDeleteClick(e: MouseEvent) {
  const btn = e.currentTarget as HTMLElement;
  gsap.fromTo(
    btn,
    { x: -3 },
    { x: 0, duration: 0.35, ease: 'elastic.out(2, 0.3)' },
  );
  emit('delete');
}
</script>

<template>
  <!-- Perspective wrapper for accurate 3D space -->
  <div class="[perspective:1100px]">
    <div
      ref="cardRef"
      class="skill-card group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-(--glass-border) bg-(--glass-bg) p-5 backdrop-blur-2xl transition-colors duration-300 will-change-transform [transform-style:preserve-3d]"
      :class="[
        isPublished
          ? 'hover:border-(--status-success)/40 shadow-(--glass-shadow)'
          : 'hover:border-(--status-warning)/40 shadow-(--glass-shadow)',
        busy ? 'pointer-events-none opacity-80' : '',
      ]"
      @pointerenter="handlePointerEnter"
      @pointermove="handlePointerMove"
      @pointerleave="handlePointerLeave"
    >
      <!-- 1. Background cyber micro-grid revealed on hover -->
      <div
        ref="gridRef"
        class="pointer-events-none absolute inset-0 opacity-0"
        style="
          background-image: linear-gradient(to right, color-mix(in srgb, var(--ink-primary) 6%, transparent) 1px, transparent 1px),
            linear-gradient(to bottom, color-mix(in srgb, var(--ink-primary) 6%, transparent) 1px, transparent 1px);
          background-size: 20px 20px;
          mask-image: radial-gradient(circle at center, black 35%, transparent 85%);
        "
      />

      <!-- 2. Cursor-tracking holographic glare layer -->
      <div
        ref="glareRef"
        class="pointer-events-none absolute -inset-24 opacity-0 mix-blend-screen will-change-transform"
        :style="{
          background: `radial-gradient(280px circle at center, ${meta.glowColor}, transparent 70%)`,
        }"
      />

      <!-- 3. Top Edge Specular Highlight -->
      <div
        class="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-(--glass-highlight) to-transparent opacity-60 transition-opacity duration-300 group-hover:opacity-100"
      />

      <!-- 4. Tactical Corner Brackets -->
      <span
        class="pointer-events-none absolute top-2.5 left-2.5 h-2 w-2 border-t border-l border-(--glass-border) transition-all duration-300 group-hover:top-2 group-hover:left-2 group-hover:border-(--accent-primary)"
      />
      <span
        class="pointer-events-none absolute top-2.5 right-2.5 h-2 w-2 border-t border-r border-(--glass-border) transition-all duration-300 group-hover:top-2 group-hover:right-2 group-hover:border-(--accent-primary)"
      />
      <span
        class="pointer-events-none absolute bottom-2.5 left-2.5 h-2 w-2 border-b border-l border-(--glass-border) transition-all duration-300 group-hover:bottom-2 group-hover:left-2 group-hover:border-(--accent-primary)"
      />
      <span
        class="pointer-events-none absolute right-2.5 bottom-2.5 h-2 w-2 border-r border-b border-(--glass-border) transition-all duration-300 group-hover:right-2 group-hover:bottom-2 group-hover:border-(--accent-primary)"
      />

      <!-- TOP ROW: Category Badge & Live Telemetry Status -->
      <div class="relative z-10 flex items-center justify-between gap-2 [transform:translateZ(16px)]">
        <span
          class="inline-flex items-center gap-1.5 rounded-lg border border-(--glass-border) bg-(--surface-subtle)/70 px-2.5 py-1 font-mono text-[11px] font-medium text-(--ink-secondary) shadow-inner backdrop-blur-md transition-colors group-hover:border-(--glass-border-accent) group-hover:text-(--ink-primary)"
        >
          <UIcon
            name="i-lucide-cpu"
            class="h-3.5 w-3.5 text-(--accent-primary) transition-transform duration-500 group-hover:rotate-90"
          />
          {{ skill.category }}
        </span>

        <div class="flex items-center gap-2">
          <AdminSkillsFeatureStar
            :featured="skill.featured"
            :locked="featureLocked"
            :busy="featureBusy"
            @toggle="emit('feature')"
          />
          <span
            class="rounded bg-(--surface-subtle) px-1.5 py-0.5 font-mono text-[10px] tracking-wider text-(--ink-muted)"
          >
            IDX·{{ String(skill.sortOrder).padStart(2, '0') }}
          </span>

          <button
            type="button"
            :disabled="busy"
            class="group/status relative inline-flex cursor-pointer items-center gap-1.5 overflow-hidden rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider uppercase transition-all duration-200 hover:scale-105 active:scale-95"
            :class="
              isPublished
                ? 'border-(--status-success)/40 bg-(--status-success)/15 text-(--status-success)'
                : 'border-(--status-warning)/40 bg-(--status-warning)/15 text-(--status-warning)'
            "
            :title="isPublished ? 'Click to Unpublish' : 'Click to Publish'"
            @click="emit('toggle')"
          >
            <!-- Radar Ping Dot -->
            <span class="relative flex h-2 w-2">
              <span
                v-if="isPublished"
                class="absolute inline-flex h-full w-full animate-ping rounded-full bg-(--status-success) opacity-75"
              />
              <span
                class="relative inline-flex h-2 w-2 rounded-full"
                :class="isPublished ? 'bg-(--status-success)' : 'bg-(--status-warning)'"
              />
            </span>
            <span>{{ busy ? 'SYNCING' : skill.status }}</span>
          </button>
        </div>
      </div>

      <!-- CENTER: Skill Title & Segmented Reactor Bars -->
      <div class="relative z-10 my-6 space-y-4 [transform:translateZ(26px)]">
        <div class="space-y-1">
          <h3
            ref="titleRef"
            class="font-display text-xl font-extrabold tracking-tight text-(--ink-primary) transition-all duration-300 group-hover:tracking-normal"
          >
            {{ skill.name }}
          </h3>
        </div>

        <!-- Power Core Meter -->
        <div class="rounded-xl border border-(--glass-border) bg-(--surface-subtle)/60 p-3 backdrop-blur-sm">
          <div class="mb-2 flex items-center justify-between">
            <span class="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.16em] text-(--ink-muted) uppercase">
              <span class="inline-block h-1 w-1 rounded-full bg-(--accent-primary)" />
              {{ meta.label }}
            </span>
            <UBadge :color="meta.color" variant="subtle" size="xs" class="font-mono font-bold">
              {{ skill.proficiency }}
            </UBadge>
          </div>

          <!-- 3 energy cores with light-flow shimmer effect -->
          <div class="grid grid-cols-3 gap-2">
            <div
              v-for="bar in 3"
              :key="bar"
              ref="barRefs"
              class="relative h-2 overflow-hidden rounded-full bg-(--ink-muted)/15 p-[1px]"
            >
              <div
                class="h-full w-full rounded-full transition-all duration-500"
                :class="[
                  bar <= meta.level
                    ? meta.barClass
                    : 'bg-transparent',
                ]"
              />
              <!-- Horizontal light sweep inside active cores -->
              <div
                v-if="bar <= meta.level"
                class="energy-shimmer pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-(--glass-highlight) to-transparent"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- BOTTOM ROW: Tactical Action Deck -->
      <div
        class="relative z-10 flex items-center justify-between border-t border-(--glass-border) pt-3.5 [transform:translateZ(14px)]"
      >
        <UButton
          size="xs"
          variant="ghost"
          :color="isPublished ? 'warning' : 'success'"
          :icon="isPublished ? 'i-lucide-eye-off' : 'i-lucide-rocket'"
          :loading="busy"
          class="font-mono text-[11px] font-semibold tracking-wide transition-transform duration-200 hover:translate-x-0.5"
          @click="emit('toggle')"
        >
          {{ isPublished ? 'Move to Draft' : 'Publish Live' }}
        </UButton>

        <div class="flex items-center gap-1.5">
          <UButton
            size="xs"
            variant="soft"
            color="neutral"
            icon="i-lucide-sliders-horizontal"
            class="border border-(--glass-border) bg-(--glass-bg) font-mono text-[11px] transition-all duration-200 hover:border-(--glass-border-accent) hover:bg-(--glass-bg-strong)"
            @click="emit('edit')"
          >
            Configure
          </UButton>

          <UButton
            size="xs"
            variant="ghost"
            color="error"
            icon="i-lucide-trash-2"
            aria-label="Delete skill"
            class="opacity-60 transition-all duration-200 hover:bg-(--status-danger)/15 hover:opacity-100"
            @click="handleDeleteClick"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
@keyframes shimmer-flow {
  0% {
    transform: translateX(-120%);
  }
  60%,
  100% {
    transform: translateX(140%);
  }
}

.group:hover .energy-shimmer {
  animation: shimmer-flow 1.8s cubic-bezier(0.4, 0, 0.2, 1) infinite;
}
</style>