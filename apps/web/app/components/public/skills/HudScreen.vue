<script setup lang="ts">
import gsap from 'gsap';
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { computeTierBreakdown, type HudRole, type HudSlotContent } from '~/components/public/skills/types';

/**
 * One recycled HUD screen. Always laid out at the focused size (470×292);
 * the 3D rig scales it down for side slots and crossfades `[data-layer]`
 * opacity directly — never bind or animate opacity/transform on `[data-layer]`.
 */
const props = defineProps<{
  content: HudSlotContent | null;
  role: HudRole;
}>();

const emit = defineEmits<{
  select: [];
  /** How long (ms) the focused list needs to auto-scroll to its end; 0 when it fits. */
  autoscroll: [durationMs: number];
}>();

const rootRef = ref<HTMLElement | null>(null);
let ctx: gsap.Context | null = null;
let stopOffscreenPause: (() => void) | null = null;

const group = computed(() => props.content?.group ?? null);
const breakdown = computed(() =>
  group.value ? computeTierBreakdown(group.value.items) : { core: 0, proficient: 0, exploring: 0 },
);
const totalCount = computed(() => group.value?.items.length ?? 0);

const previewItems = computed(() => group.value?.items.slice(0, 2) ?? []);
const extraCount = computed(() => Math.max(0, totalCount.value - 2));

const moduleLabel = computed(() =>
  props.content ? String(props.content.index + 1).padStart(2, '0') : '--',
);
const totalModulesLabel = computed(() =>
  props.content ? String(props.content.total).padStart(2, '0') : '--',
);

const isFocused = computed(() => props.role === 'center');
const isSide = computed(() => props.role === 'left' || props.role === 'right');

function playFocusEntrance() {
  if (!ctx || !rootRef.value) return;

  ctx.add(() => {
    const tl = gsap.timeline({ defaults: { overwrite: 'auto' } });

    tl.fromTo(
      '[data-hud-trace]',
      { strokeDashoffset: 100, opacity: 0.2 },
      { strokeDashoffset: 0, opacity: 1, duration: 0.55, stagger: 0.04, ease: 'power3.out' },
      0,
    )
      .fromTo(
        '[data-focus-reticle]',
        { scale: 1.35, opacity: 0 },
        { scale: 1, opacity: 1, duration: 0.38, stagger: 0.03, ease: 'back.out(1.8)' },
        0.02,
      )
      .fromTo(
        '[data-focus-header]',
        { y: -6, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.3, ease: 'power3.out' },
        0.06,
      )
      .fromTo(
        '[data-focus-title]',
        { y: 8, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.36, ease: 'power3.out' },
        0.1,
      )
      .fromTo(
        '[data-bar-seg]',
        { scaleX: 0 },
        { scaleX: 1, duration: 0.5, stagger: 0.06, ease: 'expo.out' },
        0.15,
      )
      .fromTo(
        '[data-chip-item]',
        { y: 8, scale: 0.94, opacity: 0 },
        { y: 0, scale: 1, opacity: 1, duration: 0.32, stagger: 0.02, ease: 'power2.out' },
        0.18,
      );
  });
}

function onPreviewEnter() {
  if (!ctx || !isSide.value) return;
  ctx.add(() => {
    gsap.to('[data-preview-tl]', { x: -3, y: -3, duration: 0.24, ease: 'power2.out', overwrite: 'auto' });
    gsap.to('[data-preview-tr]', { x: 3, y: -3, duration: 0.24, ease: 'power2.out', overwrite: 'auto' });
    gsap.to('[data-preview-bl]', { x: -3, y: 3, duration: 0.24, ease: 'power2.out', overwrite: 'auto' });
    gsap.to('[data-preview-br]', { x: 3, y: 3, duration: 0.24, ease: 'power2.out', overwrite: 'auto' });
    gsap.to('[data-preview-arrow]', { x: 4, duration: 0.24, ease: 'power2.out', overwrite: 'auto' });
  });
}

function onPreviewLeave() {
  if (!ctx) return;
  ctx.add(() => {
    gsap.to('[data-preview-corner]', { x: 0, y: 0, duration: 0.3, ease: 'power2.out', overwrite: 'auto' });
    gsap.to('[data-preview-arrow]', { x: 0, duration: 0.3, ease: 'power2.out', overwrite: 'auto' });
  });
}

// --- Auto-scroll of long skill lists (focused screen only) ------------------
// Waits for the entrance animation, glides to the end at a reading pace, pauses
// while hovered, and hands control to the visitor on wheel/touch.
const AUTOSCROLL_SPEED_PX_PER_S = 26;
const AUTOSCROLL_START_DELAY_S = 1;
const AUTOSCROLL_END_HOLD_S = 1;

const listRef = ref<HTMLElement | null>(null);
/** The list is taller than the screen: edges fade so chips never look cut off. */
const listOverflows = ref(false);
let scrollTween: gsap.core.Tween | null = null;
let listHovered = false;

function stopAutoScroll() {
  scrollTween?.kill();
  scrollTween = null;
}

async function startAutoScroll() {
  stopAutoScroll();
  await nextTick();
  const list = listRef.value;
  if (!list) return;
  list.scrollTop = 0;
  if (!isFocused.value) return;

  const distance = list.scrollHeight - list.clientHeight;
  listOverflows.value = distance > 4;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (distance <= 4 || reducedMotion) {
    emit('autoscroll', 0);
    return;
  }

  const duration = distance / AUTOSCROLL_SPEED_PX_PER_S;
  emit('autoscroll', Math.round((AUTOSCROLL_START_DELAY_S + duration + AUTOSCROLL_END_HOLD_S) * 1000));
  scrollTween = gsap.to(list, {
    scrollTop: distance,
    duration,
    delay: AUTOSCROLL_START_DELAY_S,
    ease: 'none',
  });
  if (listHovered) scrollTween.pause();
}

function onListPointerEnter(event: PointerEvent) {
  if (event.pointerType !== 'mouse') return;
  listHovered = true;
  scrollTween?.pause();
}

function onListPointerLeave() {
  listHovered = false;
  scrollTween?.resume();
}

/** The visitor scrolls the list themselves: stop gliding for this screen. */
function onListManualScroll() {
  stopAutoScroll();
}

watch(
  () => [isFocused.value, props.content?.index, group.value?.category, totalCount.value] as const,
  async ([focused]) => {
    if (!focused) {
      stopAutoScroll();
      return;
    }
    await nextTick();
    playFocusEntrance();
    void startAutoScroll();
  },
);

onMounted(() => {
  if (!rootRef.value) return;

  ctx = gsap.context(() => {
    gsap.to('[data-laser-top]', {
      opacity: 0.35,
      scaleX: 0.78,
      duration: 2.2,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
    });
  }, rootRef.value);
  // The laser shimmer loops forever; keep it from ticking (and repainting) while Skills is offscreen.
  stopOffscreenPause = pauseLoopsWhenOffscreen(rootRef.value, ctx);

  if (isFocused.value) {
    playFocusEntrance();
    void startAutoScroll();
  }
});

onUnmounted(() => {
  stopAutoScroll();
  stopOffscreenPause?.();
  ctx?.revert();
});
</script>

<template>
  <div
    ref="rootRef"
    class="hud-screen relative h-[292px] w-[470px] overflow-hidden rounded-2xl border border-(--glass-border) bg-(--glass-bg)/70 backdrop-blur-md [backface-visibility:hidden] [contain:layout_paint] dark:border-(--glass-border-accent)/60 dark:bg-(--glass-bg-strong)/85"
    :class="{ 'pointer-events-none': role === 'hidden' }"
  >
    <!-- Focused-screen glow frame: opacity follows the rig's `--hud-focus` (0 side → 1 center) -->
    <span aria-hidden="true" class="hud-focus-frame pointer-events-none absolute inset-0 z-20 rounded-2xl">
      <span class="hud-focus-frame-pulse absolute inset-0 rounded-2xl" />
    </span>
    <!-- =====================================================================
         PREVIEW LAYER (Màn hình kính trong suốt ở 2 bên + viền line HUD)
         ===================================================================== -->
    <button
      data-layer="preview"
      type="button"
      class="group absolute inset-0 flex cursor-pointer flex-col justify-between p-7 text-left"
      :class="{ 'pointer-events-none': !isSide }"
      :tabindex="isSide ? 0 : -1"
      :aria-hidden="!isSide"
      :aria-label="group ? `Focus ${group.category} skills` : undefined"
      @mouseenter="onPreviewEnter"
      @mouseleave="onPreviewLeave"
      @focus="onPreviewEnter"
      @blur="onPreviewLeave"
      @click="emit('select')"
    >
      <!-- Hoạ tiết khung viền kỹ thuật (SVG Vector Hairlines) -->
      <svg
        viewBox="0 0 470 292"
        fill="none"
        class="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <!-- Khung vát góc đứt đoạn tinh tế -->
        <path
          d="M 10 38 L 10 20 L 20 10 L 140 10 M 330 10 L 450 10 L 460 20 L 460 38 M 10 254 L 10 272 L 20 282 L 140 282 M 330 282 L 450 282 L 460 272 L 460 254"
          stroke="var(--glass-border-accent)"
          stroke-opacity="0.45"
          stroke-width="1"
        />
        <!-- Vạch chia tâm cạnh trên & dưới -->
        <path
          d="M 215 10 L 255 10 M 235 6 L 235 10 M 220 282 L 250 282 M 235 282 L 235 286"
          stroke="var(--accent-primary)"
          stroke-opacity="0.45"
          stroke-width="1"
        />
        <!-- Ngàm định vị 2 cạnh bên -->
        <path
          d="M 13 128 L 10 132 L 10 160 L 13 164 M 457 128 L 460 132 L 460 160 L 457 164"
          stroke="var(--glass-border-accent)"
          stroke-opacity="0.55"
          stroke-width="1"
        />
      </svg>

      <!-- 4 góc ngắm bung khi hover -->
      <span
        data-preview-corner
        data-preview-tl
        class="pointer-events-none absolute top-3.5 left-3.5 h-2.5 w-2.5 border-t-2 border-l-2 border-(--glass-border-accent)/70 transition-colors group-hover:border-(--accent-primary)"
      />
      <span
        data-preview-corner
        data-preview-tr
        class="pointer-events-none absolute top-3.5 right-3.5 h-2.5 w-2.5 border-t-2 border-r-2 border-(--glass-border-accent)/70 transition-colors group-hover:border-(--accent-primary)"
      />
      <span
        data-preview-corner
        data-preview-bl
        class="pointer-events-none absolute bottom-3.5 left-3.5 h-2.5 w-2.5 border-b-2 border-l-2 border-(--glass-border-accent)/70 transition-colors group-hover:border-(--accent-primary)"
      />
      <span
        data-preview-corner
        data-preview-br
        class="pointer-events-none absolute bottom-3.5 right-3.5 h-2.5 w-2.5 border-b-2 border-r-2 border-(--glass-border-accent)/70 transition-colors group-hover:border-(--accent-primary)"
      />

      <template v-if="group">
        <div class="flex items-center justify-between font-mono text-xs tracking-[0.16em]">
          <span class="flex items-center gap-2 text-(--ink-muted)">
            <span class="h-1.5 w-1.5 rounded-full bg-(--accent-primary)/80 group-hover:bg-(--accent-primary)" />
            {{ moduleLabel }}
          </span>
          <span class="text-(--accent-primary)">
            {{ totalCount }} {{ totalCount === 1 ? 'SKILL' : 'SKILLS' }}
          </span>
        </div>

        <div class="my-auto py-2">
          <h3 class="truncate font-display text-[26px] leading-tight font-bold tracking-tight text-(--ink-primary) transition-colors group-hover:text-(--accent-primary)">
            {{ group.category }}
          </h3>

          <div v-if="totalCount > 0" class="mt-3.5 flex h-1.5 w-full gap-1 overflow-hidden rounded-full bg-(--glass-bg)/40 p-[1px]">
            <div
              v-if="breakdown.core"
              class="h-full rounded-full bg-(--accent-primary)"
              :style="{ width: `${(breakdown.core / totalCount) * 100}%` }"
            />
            <div
              v-if="breakdown.proficient"
              class="h-full rounded-full bg-(--status-success)"
              :style="{ width: `${(breakdown.proficient / totalCount) * 100}%` }"
            />
            <div
              v-if="breakdown.exploring"
              class="h-full rounded-full bg-(--accent-secondary)"
              :style="{ width: `${(breakdown.exploring / totalCount) * 100}%` }"
            />
          </div>
        </div>

        <div class="flex items-center justify-between gap-3 border-t border-(--glass-border)/50 pt-3.5">
          <div class="flex min-w-0 items-center gap-1.5">
            <span
              v-for="skill in previewItems"
              :key="skill.id"
              class="truncate rounded-md border border-(--glass-border) bg-(--glass-bg)/75 px-2.5 py-1 text-sm font-medium text-(--ink-secondary)"
            >
              {{ skill.name }}
            </span>
            <span
              v-if="extraCount > 0"
              class="shrink-0 rounded-md border border-dashed border-(--glass-border-accent)/60 px-2 py-1 font-mono text-xs text-(--ink-muted)"
            >
              +{{ extraCount }}
            </span>
          </div>

          <span class="inline-flex shrink-0 items-center gap-1 font-mono text-xs tracking-wider text-(--accent-primary) uppercase">
            Inspect
            <span data-preview-arrow aria-hidden="true">→</span>
          </span>
        </div>
      </template>
    </button>

    <!-- =====================================================================
         FOCUS LAYER (Kính HUD trong suốt + Hệ thống đường line công nghệ động)
         ===================================================================== -->
    <div
      data-layer="focus"
      class="absolute inset-0 flex flex-col rounded-2xl border border-(--glass-border-accent) bg-(--glass-bg)/25 px-6 py-4.5 shadow-[inset_0_0_32px_-18px_var(--accent-glow)] dark:bg-(--surface-canvas)/40"
      :class="{ 'pointer-events-none': !isFocused }"
      :aria-hidden="!isFocused"
    >
      <!-- Hệ thống đường line border HUD vẽ bằng GSAP -->
      <svg
        viewBox="0 0 470 292"
        fill="none"
        class="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <!-- 4 đoạn khung vát góc tự vẽ khi focus -->
        <path
          data-hud-trace
          pathLength="100"
          stroke-dasharray="100"
          d="M 10 42 L 10 20 L 20 10 L 155 10"
          stroke="var(--accent-primary)"
          stroke-opacity="0.55"
          stroke-width="1"
        />
        <path
          data-hud-trace
          pathLength="100"
          stroke-dasharray="100"
          d="M 460 42 L 460 20 L 450 10 L 315 10"
          stroke="var(--accent-primary)"
          stroke-opacity="0.55"
          stroke-width="1"
        />
        <path
          data-hud-trace
          pathLength="100"
          stroke-dasharray="100"
          d="M 10 250 L 10 272 L 20 282 L 155 282"
          stroke="var(--accent-secondary)"
          stroke-opacity="0.5"
          stroke-width="1"
        />
        <path
          data-hud-trace
          pathLength="100"
          stroke-dasharray="100"
          d="M 460 250 L 460 272 L 450 282 L 315 282"
          stroke="var(--accent-secondary)"
          stroke-opacity="0.5"
          stroke-width="1"
        />

        <!-- Thước chia micro-ticks chính xác ở cạnh trên & dưới -->
        <path
          d="M 195 10 L 275 10 M 205 6 L 205 10 M 220 7 L 220 10 M 235 5 L 235 10 M 250 7 L 250 10 M 265 6 L 265 10"
          stroke="var(--accent-primary)"
          stroke-opacity="0.55"
          stroke-width="1"
        />
        <path
          d="M 205 282 L 265 282 M 220 282 L 220 285 M 235 282 L 235 287 M 250 282 L 250 285"
          stroke="var(--accent-secondary)"
          stroke-opacity="0.5"
          stroke-width="1"
        />

        <!-- Ngàm kẹp 2 cạnh trái/phải -->
        <path
          d="M 14 118 L 10 122 L 10 170 L 14 174 M 6 136 L 6 156"
          stroke="var(--accent-primary)"
          stroke-opacity="0.5"
          stroke-width="1"
        />
        <path
          d="M 456 118 L 460 122 L 460 170 L 456 174 M 464 136 L 464 156"
          stroke="var(--accent-primary)"
          stroke-opacity="0.5"
          stroke-width="1"
        />

        <!-- Chấm node đầu mút đường line -->
        <circle cx="155" cy="10" r="1.5" fill="var(--accent-primary)" fill-opacity="0.8" />
        <circle cx="315" cy="10" r="1.5" fill="var(--accent-primary)" fill-opacity="0.8" />
        <circle cx="155" cy="282" r="1.5" fill="var(--accent-secondary)" fill-opacity="0.75" />
        <circle cx="315" cy="282" r="1.5" fill="var(--accent-secondary)" fill-opacity="0.75" />
      </svg>

      <!-- Thanh laser viền trên/dưới -->
      <div
        data-laser-top
        class="pointer-events-none absolute inset-x-14 top-0 h-[1.5px] origin-center bg-gradient-to-r from-transparent via-(--accent-primary) to-transparent opacity-90"
      />
      <div
        class="pointer-events-none absolute inset-x-16 bottom-0 h-px bg-gradient-to-r from-transparent via-(--accent-secondary)/70 to-transparent"
      />

      <!-- 4 góc ngắm khóa mục tiêu -->
      <span data-focus-reticle class="pointer-events-none absolute top-2.5 left-2.5 h-2.5 w-2.5 border-t-[1.5px] border-l-[1.5px] border-(--accent-primary)" />
      <span data-focus-reticle class="pointer-events-none absolute top-2.5 right-2.5 h-2.5 w-2.5 border-t-[1.5px] border-r-[1.5px] border-(--accent-primary)" />
      <span data-focus-reticle class="pointer-events-none absolute bottom-2.5 left-2.5 h-2.5 w-2.5 border-b-[1.5px] border-l-[1.5px] border-(--accent-secondary)" />
      <span data-focus-reticle class="pointer-events-none absolute bottom-2.5 right-2.5 h-2.5 w-2.5 border-b-[1.5px] border-r-[1.5px] border-(--accent-secondary)" />

      <!-- Scan line từ 3D rig -->
      <div
        data-scan
        class="pointer-events-none absolute inset-x-0 -top-8 h-8 bg-gradient-to-b from-transparent via-(--accent-primary)/25 to-transparent opacity-0"
      />

      <template v-if="group && content">
        <!-- Row 1: Vị trí slide & Phân bổ trình độ -->
        <div
          data-focus-header
          class="flex items-center justify-between border-b border-(--glass-border)/60 pb-2.5"
        >
          <div class="flex items-center gap-2">
            <span class="relative flex h-2 w-2 shrink-0">
              <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-(--accent-primary) opacity-60" />
              <span class="relative inline-flex h-2 w-2 rounded-full bg-(--accent-primary) shadow-[0_0_8px_var(--accent-primary)]" />
            </span>
            <span class="font-mono text-[11px] font-medium tracking-[0.16em] text-(--accent-primary)">
              {{ moduleLabel }}<span class="text-(--ink-muted)"> / {{ totalModulesLabel }}</span>
            </span>
          </div>

          <div class="flex items-center gap-3 font-mono text-[11px]">
            <span v-if="breakdown.core" class="flex items-center gap-1.5 text-(--ink-secondary)">
              <span class="h-1.5 w-1.5 rounded-full bg-(--accent-primary)" />
              Core <strong class="font-semibold text-(--ink-primary)">{{ breakdown.core }}</strong>
            </span>
            <span v-if="breakdown.proficient" class="flex items-center gap-1.5 text-(--ink-secondary)">
              <span class="h-1.5 w-1.5 rounded-full bg-(--status-success)" />
              Prof <strong class="font-semibold text-(--ink-primary)">{{ breakdown.proficient }}</strong>
            </span>
            <span v-if="breakdown.exploring" class="flex items-center gap-1.5 text-(--ink-secondary)">
              <span class="h-1.5 w-1.5 rounded-full bg-(--accent-secondary)" />
              Exp <strong class="font-semibold text-(--ink-primary)">{{ breakdown.exploring }}</strong>
            </span>
          </div>
        </div>

        <!-- Row 2: Tên danh mục + Thanh tiến trình phân đoạn -->
        <div data-focus-title class="mt-3">
          <h3 class="truncate font-display text-xl font-bold tracking-tight text-(--ink-primary)">
            {{ group.category }}
          </h3>

          <div v-if="totalCount > 0" class="mt-2 flex h-1.5 w-full gap-1 overflow-hidden rounded-full bg-(--glass-bg)/40">
            <div
              v-if="breakdown.core"
              data-bar-seg
              class="h-full origin-left rounded-full bg-(--accent-primary) shadow-[0_0_8px_var(--accent-primary)]"
              :style="{ width: `${(breakdown.core / totalCount) * 100}%` }"
            />
            <div
              v-if="breakdown.proficient"
              data-bar-seg
              class="h-full origin-left rounded-full bg-(--status-success)"
              :style="{ width: `${(breakdown.proficient / totalCount) * 100}%` }"
            />
            <div
              v-if="breakdown.exploring"
              data-bar-seg
              class="h-full origin-left rounded-full bg-(--accent-secondary)"
              :style="{ width: `${(breakdown.exploring / totalCount) * 100}%` }"
            />
          </div>
        </div>

        <!-- Row 3: Danh sách Skill Chips -->
        <div
          ref="listRef"
          :class="{ 'hud-list-fade': listOverflows }"
          class="mt-3.5 flex-1 overflow-y-auto pr-1.5 pb-1 [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-(--glass-border-accent)/60 [&::-webkit-scrollbar-track]:bg-transparent"
          @pointerenter="onListPointerEnter"
          @pointerleave="onListPointerLeave"
          @wheel.passive="onListManualScroll"
          @touchstart.passive="onListManualScroll"
        >
          <div data-chips class="flex flex-wrap gap-2">
            <div
              v-for="skill in group.items"
              :key="skill.id"
              data-chip-item
            >
              <UiSkillChip
                :name="skill.name"
                :proficiency="skill.proficiency"
                nested
              />
            </div>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
/* Outer glow + accent rim scale with `--hud-focus`, so only the center screen is lit. */
.hud-screen {
  box-shadow:
    0 0 0 1px color-mix(in srgb, var(--accent-primary) calc(var(--hud-focus, 0) * 75%), transparent),
    0 0 42px -6px color-mix(in srgb, var(--accent-primary) calc(var(--hud-focus, 0) * 60%), transparent),
    0 20px 50px -16px rgba(0, 0, 0, 0.45),
    inset 0 1px 0 0 var(--glass-highlight);
}

.hud-focus-frame {
  opacity: var(--hud-focus, 0);
  border: 1.5px solid color-mix(in srgb, var(--accent-primary) 85%, transparent);
  box-shadow:
    inset 0 0 18px -4px var(--accent-glow),
    inset 0 0 0 1px color-mix(in srgb, white 25%, transparent);
}

/* Slow breathing rim; opacity-only so it stays on the compositor. */
.hud-focus-frame-pulse {
  box-shadow: inset 0 0 26px -2px var(--accent-primary);
  opacity: 0.25;
  animation: hud-focus-breathe 2.8s ease-in-out infinite;
}

.hud-list-fade {
  padding-top: 6px;
  padding-bottom: 10px;
  mask-image: linear-gradient(to bottom, transparent 0, #000 12px, #000 calc(100% - 16px), transparent 100%);
}

@keyframes hud-focus-breathe {
  0%,
  100% {
    opacity: 0.18;
  }
  50% {
    opacity: 0.5;
  }
}

@media (prefers-reduced-motion: reduce) {
  .hud-focus-frame-pulse {
    animation: none;
  }
}
</style>

