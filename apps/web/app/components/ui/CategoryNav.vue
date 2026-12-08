<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted, nextTick } from 'vue';
import gsap from 'gsap';

export type CategoryNavStyle =
  | 'hud-dock'
  | 'crystal-pill'
  | 'magnetic-rail'
  | 'glass-cards';

/**
 * Two modes, per item:
 * - Link mode: give `to` → renders a NuxtLink, active state follows the current route.
 * - Selection mode: give `value` and bind `v-model` → renders a button, active state follows `modelValue`
 *   (e.g. in-page filters).
 */
export interface CategoryNavItem {
  label: string;
  to?: string;
  value?: string;
  icon: string;
  /** Short telemetry code (e.g. 'SKL', 'EXP') used in HUD & card variants. */
  code?: string;
  /** Optional short subtitle shown in the glass-cards variant. */
  description?: string;
  /** Optional pill badge (e.g. count or status). */
  badge?: string | number;
}

const props = withDefaults(
  defineProps<{
    items: CategoryNavItem[];
    styleVariant?: CategoryNavStyle;
    activePath?: string;
    /** Selected `value` in selection mode. */
    modelValue?: string;
    ariaLabel?: string;
  }>(),
  {
    styleVariant: 'hud-dock',
    activePath: undefined,
    modelValue: undefined,
    ariaLabel: 'Category navigation',
  },
);

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

const NuxtLinkComponent = resolveComponent('NuxtLink');
const route = useRoute();
const navRef = ref<HTMLElement | null>(null);
const indicatorRef = ref<HTMLElement | null>(null);
const itemRefs = ref<HTMLElement[]>([]);

let ctx: gsap.Context | null = null;
let resizeObserver: ResizeObserver | null = null;

function setItemRef(el: unknown, idx: number) {
  const domEl = (el as { $el?: HTMLElement })?.$el ?? (el as HTMLElement | null);
  if (domEl) {
    itemRefs.value[idx] = domEl;
  }
}

function isActive(item: CategoryNavItem): boolean {
  if (item.value !== undefined) {
    return item.value === props.modelValue;
  }
  const to = item.to;
  if (!to) return false;
  const current = props.activePath ?? route.path;
  if (to === '/admin') {
    return current === '/admin';
  }
  return current === to || current.startsWith(`${to}/`);
}

function itemKey(item: CategoryNavItem): string {
  return item.to ?? item.value ?? item.label;
}

function select(item: CategoryNavItem) {
  if (item.value !== undefined) {
    emit('update:modelValue', item.value);
  }
}

function getActiveIndex(): number {
  return props.items.findIndex((item) => isActive(item));
}

function formatIndex(idx: number): string {
  return String(idx + 1).padStart(2, '0');
}

/**
 * Di chuyển thanh/khối nền Active bằng GSAP tới đúng vị trí item hiện tại
 */
function syncActiveIndicator(immediate = false) {
  const indicator = indicatorRef.value;
  const activeIdx = getActiveIndex();
  const target = activeIdx >= 0 ? itemRefs.value[activeIdx] : null;

  if (!indicator) return;

  if (!target) {
    gsap.to(indicator, { opacity: 0, duration: 0.2 });
    return;
  }

  const vars: gsap.TweenVars = {
    x: target.offsetLeft,
    y: target.offsetTop,
    width: target.offsetWidth,
    height: target.offsetHeight,
    opacity: 1,
    duration: immediate ? 0 : 0.45,
    ease: 'expo.out',
    overwrite: 'auto',
  };

  gsap.to(indicator, vars);
}

/**
 * Hiệu ứng xuất hiện đồng bộ (Stagger Entrance) khi mount hoặc đổi variant
 */
function playEntranceAnimation() {
  ctx?.revert();
  if (!navRef.value) return;

  ctx = gsap.context(() => {
    const cards = navRef.value?.querySelectorAll('.cat-nav-item');
    if (!cards?.length) return;

    gsap.fromTo(
      cards,
      {
        opacity: 0,
        y: 12,
        scale: 0.97,
      },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: 0.45,
        stagger: 0.045,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      },
    );
  }, navRef.value);

  nextTick(() => syncActiveIndicator(true));
}

/**
 * Tương tác chuột: Spotlight + 3D Tilt (cho dạng lưới) hoặc Magnetic Pull (cho dạng thanh)
 */
function handleItemMove(e: MouseEvent, idx: number) {
  const el = itemRefs.value[idx];
  if (!el) return;

  const rect = el.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;

  el.style.setProperty('--mouse-x', `${x}px`);
  el.style.setProperty('--mouse-y', `${y}px`);

  const normX = (x - rect.width / 2) / (rect.width / 2);
  const normY = (y - rect.height / 2) / (rect.height / 2);

  if (props.styleVariant === 'glass-cards' || props.styleVariant === 'hud-dock') {
    gsap.to(el, {
      rotateX: normY * -4.5,
      rotateY: normX * 4.5,
      transformPerspective: 900,
      duration: 0.3,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  } else {
    // Magnetic pull nhẹ cho nội dung bên trong pill/rail
    const inner = el.querySelector('.cat-magnetic-inner');
    if (inner) {
      gsap.to(inner, {
        x: normX * 3.5,
        y: normY * 2,
        duration: 0.25,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    }
  }
}

function handleItemLeave(idx: number) {
  const el = itemRefs.value[idx];
  if (!el) return;

  if (props.styleVariant === 'glass-cards' || props.styleVariant === 'hud-dock') {
    gsap.to(el, {
      rotateX: 0,
      rotateY: 0,
      duration: 0.6,
      ease: 'elastic.out(1, 0.5)',
      overwrite: 'auto',
    });
  } else {
    const inner = el.querySelector('.cat-magnetic-inner');
    if (inner) {
      gsap.to(inner, {
        x: 0,
        y: 0,
        duration: 0.45,
        ease: 'elastic.out(1, 0.5)',
        overwrite: 'auto',
      });
    }
  }
}

watch(
  () => [props.activePath, route.path, props.items, props.modelValue],
  async () => {
    await nextTick();
    syncActiveIndicator(false);
  },
  { deep: true },
);

watch(
  () => props.styleVariant,
  async () => {
    itemRefs.value = [];
    await nextTick();
    playEntranceAnimation();
  },
);

onMounted(async () => {
  await nextTick();
  playEntranceAnimation();

  if (navRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => syncActiveIndicator(true));
    resizeObserver.observe(navRef.value);
  }
});

onUnmounted(() => {
  ctx?.revert();
  resizeObserver?.disconnect();
});
</script>

<template>
  <!-- =====================================================================
       VARIANT 1: HUD-DOCK (Unified Cybernetic Chassis + Sliding Active Frame)
       ===================================================================== -->
  <nav
    v-if="styleVariant === 'hud-dock'"
    ref="navRef"
    :aria-label="ariaLabel"
    class="glass-panel relative overflow-hidden rounded-2xl border border-(--glass-border) p-1.5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]"
  >
    <!-- Top system hairline -->
    <div class="cat-top-beam pointer-events-none absolute inset-x-6 top-0 h-[1px]" />

    <div class="relative grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
      <!-- GSAP Sliding Active Highlight -->
      <div
        ref="indicatorRef"
        aria-hidden="true"
        class="pointer-events-none absolute top-0 left-0 z-0 rounded-xl border border-(--accent-primary)/70 bg-(--accent-primary)/12 opacity-0 shadow-[0_0_24px_-6px_var(--accent-glow)]"
      >
        <span class="absolute top-1.5 left-1.5 h-2 w-2 border-t-2 border-l-2 border-(--accent-primary)" />
        <span class="absolute top-1.5 right-1.5 h-2 w-2 border-t-2 border-r-2 border-(--accent-primary)" />
        <span class="absolute bottom-1.5 left-1.5 h-2 w-2 border-b-2 border-l-2 border-(--accent-primary)" />
        <span class="absolute bottom-1.5 right-1.5 h-2 w-2 border-b-2 border-r-2 border-(--accent-primary)" />
      </div>

      <component
        v-for="(item, idx) in items"
        :is="item.to ? NuxtLinkComponent : 'button'"
      :key="itemKey(item)"
        :ref="(el: unknown) => setItemRef(el, idx)"
        :to="item.to"
      :type="item.to ? undefined : 'button'"
      @click="select(item)"
        :aria-current="item.to && isActive(item) ? 'page' : undefined"
      :aria-pressed="item.to ? undefined : isActive(item)"
        class="cat-nav-item group relative z-10 flex flex-col justify-between gap-2.5 overflow-hidden rounded-xl border p-3 will-change-transform transition-colors duration-250"
        :class="
          isActive(item)
            ? 'border-transparent'
            : 'border-(--glass-border)/50 bg-(--glass-bg)/35 hover:border-(--accent-primary)/40 hover:bg-(--glass-bg)/60'
        "
        @mousemove="(e: MouseEvent) => handleItemMove(e, idx)"
        @mouseleave="() => handleItemLeave(idx)"
      >
        <div class="cat-spotlight pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

        <!-- Subtle corner ticks on inactive hover -->
        <span
          v-if="!isActive(item)"
          class="pointer-events-none absolute top-1.5 left-1.5 h-1.5 w-1.5 border-t border-l border-(--accent-primary)/35 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
        />
        <span
          v-if="!isActive(item)"
          class="pointer-events-none absolute right-1.5 bottom-1.5 h-1.5 w-1.5 border-r border-b border-(--accent-primary)/35 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
        />

        <!-- Top telemetry row -->
        <div class="relative z-10 flex items-center justify-between font-mono text-[10px]">
          <span
            class="flex items-center gap-1.5 transition-colors"
            :class="isActive(item) ? 'font-semibold text-(--accent-primary)' : 'text-(--ink-muted) group-hover:text-(--accent-primary)'"
          >
            <span
              class="inline-block h-1.5 w-1.5 rounded-full transition-transform duration-300"
              :class="isActive(item) ? 'scale-110 animate-pulse bg-(--accent-primary)' : 'bg-(--accent-primary)/40 group-hover:bg-(--accent-primary)'"
            />
            {{ item.code ?? `0${idx + 1}` }}
          </span>

          <span
            v-if="item.badge !== undefined"
            class="rounded-md border border-(--accent-primary)/25 bg-(--accent-primary)/15 px-1.5 py-0.5 text-[9px] font-semibold text-(--accent-primary)"
          >
            {{ item.badge }}
          </span>
          <span v-else class="text-[9px] text-(--ink-muted)/60">{{ formatIndex(idx) }}</span>
        </div>

        <!-- Icon + Label -->
        <div class="relative z-10 flex items-center gap-2.5">
          <div
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-all duration-300"
            :class="
              isActive(item)
                ? 'border-(--accent-primary)/55 bg-(--accent-primary)/20 text-(--accent-primary) shadow-[0_0_12px_-3px_var(--accent-glow)]'
                : 'border-(--glass-border) bg-(--glass-bg)/70 text-(--ink-secondary) group-hover:border-(--accent-primary)/40 group-hover:text-(--accent-primary)'
            "
          >
            <UIcon :name="item.icon" class="h-4 w-4 transition-transform duration-300 group-hover:scale-110" />
          </div>

          <span
            class="truncate text-xs font-semibold tracking-tight transition-colors duration-200"
            :class="isActive(item) ? 'text-(--ink-primary)' : 'text-(--ink-secondary) group-hover:text-(--ink-primary)'"
          >
            {{ item.label }}
          </span>
        </div>
      </component>
    </div>
  </nav>

  <!-- =====================================================================
       VARIANT 2: CRYSTAL-PILL (Unified Floating Dock + Gliding Crystal Capsule)
       ===================================================================== -->
  <nav
    v-else-if="styleVariant === 'crystal-pill'"
    ref="navRef"
    :aria-label="ariaLabel"
    class="glass-crystal relative inline-flex w-full flex-wrap items-center gap-1 overflow-hidden rounded-2xl border border-(--glass-border) p-1.5 sm:w-auto"
  >
    <div class="cat-top-beam pointer-events-none absolute inset-x-0 top-0 h-[1px]" />

    <!-- GSAP Sliding Crystal Pill -->
    <div
      ref="indicatorRef"
      aria-hidden="true"
      class="pointer-events-none absolute top-0 left-0 z-0 rounded-xl border border-(--accent-primary)/55 bg-(--accent-primary)/16 opacity-0 shadow-[0_0_20px_-4px_var(--accent-glow)]"
    />

    <component
      v-for="(item, idx) in items"
      :is="item.to ? NuxtLinkComponent : 'button'"
      :key="itemKey(item)"
      :ref="(el: unknown) => setItemRef(el, idx)"
      :to="item.to"
      :type="item.to ? undefined : 'button'"
      @click="select(item)"
      :aria-current="item.to && isActive(item) ? 'page' : undefined"
      :aria-pressed="item.to ? undefined : isActive(item)"
      class="cat-nav-item group relative z-10 flex flex-1 items-center justify-center overflow-hidden rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors duration-250 sm:flex-initial"
      :class="isActive(item) ? 'text-(--ink-primary)' : 'text-(--ink-secondary) hover:text-(--ink-primary)'"
      @mousemove="(e: MouseEvent) => handleItemMove(e, idx)"
      @mouseleave="() => handleItemLeave(idx)"
    >
      <div class="cat-spotlight pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      <span class="cat-magnetic-inner relative z-10 flex items-center gap-2 will-change-transform">
        <UIcon
          :name="item.icon"
          class="h-4 w-4 shrink-0 transition-transform duration-300 group-hover:scale-110"
          :class="isActive(item) ? 'text-(--accent-primary)' : 'text-(--ink-muted) group-hover:text-(--accent-primary)'"
        />
        <span>{{ item.label }}</span>
        <span
          v-if="item.badge !== undefined"
          class="rounded-full bg-(--accent-primary)/18 px-1.5 py-0.5 font-mono text-[10px] text-(--accent-primary)"
        >
          {{ item.badge }}
        </span>
      </span>
    </component>
  </nav>

  <!-- =====================================================================
       VARIANT 3: MAGNETIC-RAIL (Continuous Track + Gliding Bottom Laser Beam)
       ===================================================================== -->
  <nav
    v-else-if="styleVariant === 'magnetic-rail'"
    ref="navRef"
    :aria-label="ariaLabel"
    class="glass-panel relative flex items-center gap-1 overflow-x-auto rounded-xl border border-(--glass-border) p-1 no-scrollbar"
  >
    <!-- Continuous baseline track -->
    <div class="pointer-events-none absolute inset-x-2 bottom-0 h-[1px] bg-(--glass-border)/60" />

    <!-- GSAP Sliding Active Segment + Laser Underline -->
    <div
      ref="indicatorRef"
      aria-hidden="true"
      class="pointer-events-none absolute top-0 left-0 z-0 rounded-lg bg-(--glass-bg-strong)/95 opacity-0 shadow-sm"
    >
      <span class="absolute inset-x-2.5 bottom-0 h-[2px] rounded-full bg-gradient-to-r from-transparent via-(--accent-primary) to-transparent shadow-[0_0_10px_var(--accent-primary)]" />
    </div>

    <component
      v-for="(item, idx) in items"
      :is="item.to ? NuxtLinkComponent : 'button'"
      :key="itemKey(item)"
      :ref="(el: unknown) => setItemRef(el, idx)"
      :to="item.to"
      :type="item.to ? undefined : 'button'"
      @click="select(item)"
      :aria-current="item.to && isActive(item) ? 'page' : undefined"
      :aria-pressed="item.to ? undefined : isActive(item)"
      class="cat-nav-item group relative z-10 flex shrink-0 items-center rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors duration-200"
      :class="isActive(item) ? 'text-(--ink-primary)' : 'text-(--ink-secondary) hover:text-(--ink-primary)'"
      @mousemove="(e: MouseEvent) => handleItemMove(e, idx)"
      @mouseleave="() => handleItemLeave(idx)"
    >
      <span class="cat-magnetic-inner flex items-center gap-2 will-change-transform">
        <UIcon
          :name="item.icon"
          class="h-3.5 w-3.5 shrink-0 transition-colors"
          :class="isActive(item) ? 'text-(--accent-primary)' : 'text-(--ink-muted) group-hover:text-(--accent-primary)'"
        />
        <span>{{ item.label }}</span>
        <span
          v-if="item.badge !== undefined"
          class="rounded bg-(--accent-primary)/15 px-1.5 py-0.5 font-mono text-[10px] text-(--accent-primary)"
        >
          {{ item.badge }}
        </span>
      </span>
    </component>
  </nav>

  <!-- =====================================================================
       VARIANT 4: GLASS-CARDS (Unified Bento Matrix + 3D Tilt & Gliding Glow)
       ===================================================================== -->
  <nav
    v-else
    ref="navRef"
    :aria-label="ariaLabel"
    class="glass-panel relative rounded-2xl border border-(--glass-border) p-2"
  >
    <div class="relative grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
      <!-- GSAP Sliding Active Card Aura -->
      <div
        ref="indicatorRef"
        aria-hidden="true"
        class="pointer-events-none absolute top-0 left-0 z-0 rounded-xl border border-(--accent-primary)/65 bg-(--accent-primary)/10 opacity-0 shadow-[0_8px_28px_-8px_var(--accent-glow)]"
      >
        <span class="absolute inset-x-4 bottom-0 h-[2px] bg-gradient-to-r from-transparent via-(--accent-primary) to-transparent" />
      </div>

      <component
        v-for="(item, idx) in items"
        :is="item.to ? NuxtLinkComponent : 'button'"
      :key="itemKey(item)"
        :ref="(el: unknown) => setItemRef(el, idx)"
        :to="item.to"
      :type="item.to ? undefined : 'button'"
      @click="select(item)"
        :aria-current="item.to && isActive(item) ? 'page' : undefined"
      :aria-pressed="item.to ? undefined : isActive(item)"
        class="cat-nav-item glass-elevated group relative z-10 flex flex-col justify-between gap-2.5 overflow-hidden rounded-xl border p-3.5 will-change-transform transition-colors duration-250"
        :class="
          isActive(item)
            ? 'border-transparent bg-transparent'
            : 'border-(--glass-border)/60 hover:border-(--accent-primary)/40'
        "
        @mousemove="(e: MouseEvent) => handleItemMove(e, idx)"
        @mouseleave="() => handleItemLeave(idx)"
      >
        <div class="cat-tile-glare pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

        <div class="relative z-10 flex items-center justify-between">
          <div
            class="flex h-8 w-8 items-center justify-center rounded-xl border transition-all duration-300"
            :class="
              isActive(item)
                ? 'border-(--accent-primary)/55 bg-(--accent-primary)/20 text-(--accent-primary)'
                : 'border-(--glass-border) bg-(--glass-bg)/65 text-(--accent-primary) group-hover:scale-105'
            "
          >
            <UIcon :name="item.icon" class="h-4 w-4" />
          </div>

          <div class="flex items-center gap-1.5">
            <span
              v-if="item.badge !== undefined"
              class="rounded-md bg-(--accent-primary)/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-(--accent-primary)"
            >
              {{ item.badge }}
            </span>
            <span class="font-mono text-[10px] text-(--ink-muted)">
              {{ item.code ?? formatIndex(idx) }}
            </span>
          </div>
        </div>

        <div class="relative z-10">
          <p class="truncate text-xs font-semibold text-(--ink-primary)">
            {{ item.label }}
          </p>
          <p v-if="item.description" class="mt-0.5 truncate text-[11px] text-(--ink-muted)">
            {{ item.description }}
          </p>
        </div>
      </component>
    </div>
  </nav>
</template>

<style scoped>
.cat-spotlight {
  background: radial-gradient(
    220px circle at var(--mouse-x, 50%) var(--mouse-y, 50%),
    color-mix(in srgb, var(--accent-primary) 16%, transparent),
    transparent 75%
  );
}

.cat-tile-glare {
  background: radial-gradient(
    260px circle at var(--mouse-x, 50%) var(--mouse-y, 50%),
    rgba(255, 255, 255, 0.14),
    transparent 70%
  );
}

.cat-top-beam {
  background: linear-gradient(
    90deg,
    transparent 0%,
    var(--accent-primary) 50%,
    transparent 100%
  );
  opacity: 0.5;
}
</style>