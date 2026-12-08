<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch, nextTick } from 'vue';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export type StatMetricStyle = 'glass-strip' | 'hud-counter' | 'floating-tile';

export interface StatMetricItem {
  value: string;
  label: string;
  meta?: string;
}

const props = withDefaults(
  defineProps<{
    items: StatMetricItem[];
    styleVariant?: StatMetricStyle;
  }>(),
  {
    styleVariant: 'glass-strip',
  },
);

const containerRef = ref<HTMLElement | null>(null);
const numberRefs = ref<HTMLElement[]>([]);
let ctx: gsap.Context | null = null;

// Hàm phân tích chuỗi giá trị (VD: "$1,250.5K+" -> prefix: "$", num: 1250.5, decimals: 1, hasComma: true, suffix: "K+")
function parseMetricValue(raw: string) {
  const match = raw.trim().match(/^([^\d.-]*)(-?[\d,.]+)(.*)$/);
  if (!match) {
    return { isNumeric: false, raw };
  }

  const prefix = match[1] || '';
  const numStr = match[2] ?? '';
  const suffix = match[3] || '';
  const hasComma = numStr.includes(',');
  const cleanNumStr = numStr.replace(/,/g, '');
  const target = parseFloat(cleanNumStr);

  if (isNaN(target)) {
    return { isNumeric: false, raw };
  }

  const decimalPart = cleanNumStr.split('.')[1];
  const decimals = decimalPart ? decimalPart.length : 0;

  return {
    isNumeric: true,
    prefix,
    target,
    decimals,
    hasComma,
    suffix,
    raw,
  };
}

function formatNumber(val: number, decimals: number, hasComma: boolean) {
  const fixed = val.toFixed(decimals);
  if (!hasComma) return fixed;
  const parts = fixed.split('.');
  parts[0] = (parts[0] ?? '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return parts.join('.');
}

// Hiệu ứng Spotlight theo chuột cho glass-strip & hud-counter
function handleMouseMove(e: MouseEvent) {
  const card = e.currentTarget as HTMLElement;
  const rect = card.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  card.style.setProperty('--mouse-x', `${x}px`);
  card.style.setProperty('--mouse-y', `${y}px`);
}

// Hiệu ứng nghiêng 3D (3D Tilt) cho floating-tile
function handleTileTilt(e: MouseEvent) {
  const card = e.currentTarget as HTMLElement;
  const rect = card.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const centerX = rect.width / 2;
  const centerY = rect.height / 2;

  const rotateX = ((y - centerY) / centerY) * -6; // Max 6 deg
  const rotateY = ((x - centerX) / centerX) * 6;

  card.style.setProperty('--mouse-x', `${x}px`);
  card.style.setProperty('--mouse-y', `${y}px`);

  gsap.to(card, {
    rotateX,
    rotateY,
    transformPerspective: 800,
    duration: 0.35,
    ease: 'power2.out',
  });
}

function handleTileLeave(e: MouseEvent) {
  const card = e.currentTarget as HTMLElement;
  gsap.to(card, {
    rotateX: 0,
    rotateY: 0,
    duration: 0.6,
    ease: 'elastic.out(1, 0.5)',
  });
}

function initAnimations() {
  if (!containerRef.value) return;
  ctx?.revert();

  ctx = gsap.context(() => {
    const cards = gsap.utils.toArray<HTMLElement>('.stat-card', containerRef.value);

    // 1. Stagger Entrance Animation tùy biến theo từng variant
    if (props.styleVariant === 'glass-strip') {
      gsap.fromTo(
        containerRef.value,
        { opacity: 0, y: 24, scale: 0.98 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.7,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: containerRef.value,
            start: 'top 88%',
            once: true,
          },
        },
      );

      gsap.fromTo(
        cards,
        { opacity: 0, y: 16 },
        {
          opacity: 1,
          y: 0,
          duration: 0.6,
          stagger: 0.1,
          delay: 0.15,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: containerRef.value,
            start: 'top 88%',
            once: true,
          },
        },
      );
    } else if (props.styleVariant === 'hud-counter') {
      gsap.fromTo(
        cards,
        { opacity: 0, x: -16, scale: 0.96 },
        {
          opacity: 1,
          x: 0,
          scale: 1,
          duration: 0.5,
          stagger: 0.09,
          ease: 'expo.out',
          scrollTrigger: {
            trigger: containerRef.value,
            start: 'top 88%',
            once: true,
          },
        },
      );
    } else {
      // floating-tile
      gsap.fromTo(
        cards,
        { opacity: 0, y: 32, scale: 0.94 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.75,
          stagger: 0.1,
          ease: 'back.out(1.4)',
          scrollTrigger: {
            trigger: containerRef.value,
            start: 'top 88%',
            once: true,
          },
        },
      );
    }

    // 2. Number Rolling Counter Animation
    numberRefs.value.forEach((el, idx) => {
      if (!el || !props.items[idx]) return;
      const parsed = parseMetricValue(props.items[idx].value);

      if (!parsed.isNumeric) {
        el.textContent = parsed.raw;
        return;
      }

      const counter = { val: 0 };
      // Đặt giá trị khởi đầu là 0
      el.textContent = `${parsed.prefix}${formatNumber(0, parsed.decimals!, parsed.hasComma!)}${parsed.suffix}`;

      gsap.to(counter, {
        val: parsed.target,
        duration: 1.8,
        delay: idx * 0.1,
        ease: 'expo.out',
        scrollTrigger: {
          trigger: containerRef.value,
          start: 'top 88%',
          once: true,
        },
        onUpdate: () => {
          el.textContent = `${parsed.prefix}${formatNumber(
            counter.val,
            parsed.decimals!,
            parsed.hasComma!,
          )}${parsed.suffix}`;
        },
      });
    });
  }, containerRef.value);
}

onMounted(() => {
  initAnimations();
});

watch(
  () => [props.items, props.styleVariant],
  async () => {
    numberRefs.value = [];
    await nextTick();
    initAnimations();
  },
  { deep: true },
);

onUnmounted(() => {
  ctx?.revert();
});
</script>

<template>
  <!-- VARIANT 1: GLASS-STRIP -->
  <div
    v-if="styleVariant === 'glass-strip'"
    ref="containerRef"
    class="glass-crystal stat-strip-wrapper relative grid divide-y divide-(--glass-border) overflow-hidden rounded-3xl sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4"
  >
    <!-- Tia sáng chạy ngang viền trên cùng -->
    <div class="stat-top-beam pointer-events-none absolute inset-x-0 top-0 h-[1px]" />

    <div
      v-for="(item, idx) in items"
      :key="item.label"
      class="stat-card group relative flex flex-col justify-between gap-1.5 overflow-hidden p-5 transition-colors duration-300"
      @mousemove="handleMouseMove"
    >
      <!-- Radial Spotlight bám chuột -->
      <div
        class="stat-spotlight pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />

      <p
        :ref="(el) => { if (el) numberRefs[idx] = el as HTMLElement; }"
        class="relative z-10 font-display text-2xl font-extrabold tracking-tight tabular-nums text-crystal transition-transform duration-300 group-hover:translate-x-0.5 sm:text-3xl"
      >
        {{ item.value }}
      </p>

      <p class="relative z-10 text-xs font-medium text-(--ink-primary)">
        {{ item.label }}
      </p>

      <div v-if="item.meta" class="relative z-10 flex items-center gap-1.5">
        <span class="h-1 w-1 rounded-full bg-(--accent-primary) opacity-70 transition-all duration-300 group-hover:scale-150 group-hover:opacity-100" />
        <p class="font-mono text-[10px] text-(--ink-muted)">{{ item.meta }}</p>
      </div>
    </div>
  </div>

  <!-- VARIANT 2: HUD-COUNTER -->
  <div
    v-else-if="styleVariant === 'hud-counter'"
    ref="containerRef"
    class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
  >
    <div
      v-for="(item, idx) in items"
      :key="item.label"
      class="stat-card glass-panel glass-hud-frame group relative overflow-hidden rounded-xl p-4 transition-all duration-300 hover:border-(--accent-primary)/50"
      @mousemove="handleMouseMove"
    >
      <!-- Hiệu ứng tia quét dọc HUD khi hover -->
      <div class="hud-scanline pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100" />

      <!-- 4 góc ngắm kỹ thuật (HUD Brackets) -->
      <span class="pointer-events-none absolute top-1.5 left-1.5 h-2 w-2 border-t border-l border-(--accent-primary)/40 transition-all duration-300 group-hover:h-3 group-hover:w-3 group-hover:border-(--accent-primary)" />
      <span class="pointer-events-none absolute top-1.5 right-1.5 h-2 w-2 border-t border-r border-(--accent-primary)/40 transition-all duration-300 group-hover:h-3 group-hover:w-3 group-hover:border-(--accent-primary)" />
      <span class="pointer-events-none absolute bottom-1.5 left-1.5 h-2 w-2 border-b border-l border-(--accent-primary)/40 transition-all duration-300 group-hover:h-3 group-hover:w-3 group-hover:border-(--accent-primary)" />
      <span class="pointer-events-none absolute bottom-1.5 right-1.5 h-2 w-2 border-b border-r border-(--accent-primary)/40 transition-all duration-300 group-hover:h-3 group-hover:w-3 group-hover:border-(--accent-primary)" />

      <div class="relative z-10 flex items-center justify-between font-mono text-[10px] text-(--accent-primary)">
        <span class="flex items-center gap-1.5">
          <span class="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-(--accent-primary)" />
          SYS // 0{{ idx + 1 }}
        </span>
        <span v-if="item.meta" class="rounded bg-(--accent-primary)/10 px-1.5 py-0.5">
          {{ item.meta }}
        </span>
      </div>

      <p
        :ref="(el) => { if (el) numberRefs[idx] = el as HTMLElement; }"
        class="relative z-10 mt-2 font-display text-2xl font-bold tracking-tight tabular-nums text-(--ink-primary) transition-all duration-300 group-hover:text-(--accent-primary)"
      >
        {{ item.value }}
      </p>

      <p class="relative z-10 mt-1 text-xs text-(--ink-secondary)">
        {{ item.label }}
      </p>
    </div>
  </div>

  <!-- VARIANT 3: FLOATING-TILE -->
  <div
    v-else
    ref="containerRef"
    class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
  >
    <div
      v-for="(item, idx) in items"
      :key="item.label"
      class="stat-card glass-elevated group relative overflow-hidden rounded-2xl p-5 will-change-transform"
      @mousemove="handleTileTilt"
      @mouseleave="handleTileLeave"
    >
      <!-- Ánh sáng phản chiếu 3D khi nghiêng thẻ -->
      <div
        class="stat-tile-glare pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />

      <!-- Vệt sáng nhấn dưới đáy -->
      <div
        class="pointer-events-none absolute inset-x-6 bottom-0 h-[2px] scale-x-0 bg-gradient-to-r from-transparent via-(--accent-primary) to-transparent transition-transform duration-500 group-hover:scale-x-100"
      />

      <p
        :ref="(el) => { if (el) numberRefs[idx] = el as HTMLElement; }"
        class="relative z-10 font-display text-2xl font-extrabold tabular-nums text-(--accent-primary) transition-transform duration-300 group-hover:scale-[1.03] origin-left"
      >
        {{ item.value }}
      </p>

      <p class="relative z-10 mt-1.5 text-xs font-semibold text-(--ink-primary)">
        {{ item.label }}
      </p>

      <p v-if="item.meta" class="relative z-10 mt-1 font-mono text-[11px] text-(--ink-muted)">
        {{ item.meta }}
      </p>
    </div>
  </div>
</template>

<style scoped>
/* Spotlight bám chuột cho glass-strip */
.stat-spotlight {
  background: radial-gradient(
    260px circle at var(--mouse-x, 50%) var(--mouse-y, 50%),
    color-mix(in srgb, var(--accent-primary) 14%, transparent),
    transparent 75%
  );
}

/* Ánh sáng glare khi nghiêng 3D cho floating-tile */
.stat-tile-glare {
  background: radial-gradient(
    300px circle at var(--mouse-x, 50%) var(--mouse-y, 50%),
    rgba(255, 255, 255, 0.14),
    transparent 70%
  );
}

/* Tia sáng chạy ngang viền trên của glass-strip */
.stat-top-beam {
  background: linear-gradient(
    90deg,
    transparent 0%,
    var(--accent-primary) 50%,
    transparent 100%
  );
  opacity: 0.45;
  animation: beam-slide 4.5s ease-in-out infinite;
}

@keyframes beam-slide {
  0%, 100% {
    transform: translateX(-60%);
    opacity: 0.15;
  }
  50% {
    transform: translateX(60%);
    opacity: 0.65;
  }
}

/* Tia quét dọc HUD cho hud-counter */
.hud-scanline {
  background: linear-gradient(
    180deg,
    transparent 0%,
    color-mix(in srgb, var(--accent-primary) 12%, transparent) 50%,
    transparent 100%
  );
  background-size: 100% 200%;
  animation: hud-scan 2.2s linear infinite;
}

@keyframes hud-scan {
  0% {
    background-position: 0% -100%;
  }
  100% {
    background-position: 0% 200%;
  }
}
</style>