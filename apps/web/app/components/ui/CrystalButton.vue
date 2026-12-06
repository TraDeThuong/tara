<script setup lang="ts">
import { computed, ref } from 'vue';

export type CrystalButtonVariant =
  | 'crystal'
  | 'primary'
  | 'glass'
  | 'hud'
  | 'chrome'
  | 'holo-outline'
  | 'ghost';

export type CrystalButtonShape = 'soft' | 'pill' | 'chamfer';

const props = withDefaults(
  defineProps<{
    variant?: CrystalButtonVariant;
    shape?: CrystalButtonShape;
    size?: 'sm' | 'md' | 'lg';
    to?: string;
    href?: string;
    external?: boolean;
    type?: 'button' | 'submit' | 'reset';
    disabled?: boolean;
    loading?: boolean;
    magnetic?: boolean;
  }>(),
  {
    variant: 'crystal',
    shape: 'soft',
    size: 'md',
    to: undefined,
    href: undefined,
    external: false,
    type: 'button',
    disabled: false,
    loading: false,
    magnetic: true,
  },
);

const btnRef = ref<HTMLElement | null>(null);
const mousePos = ref({ x: 50, y: 50 });
const magneticOffset = ref({ x: 0, y: 0 });
const isHovered = ref(false);

const normalizedVariant = computed(() =>
  props.variant === 'primary' ? 'crystal' : props.variant,
);

// Track cursor coordinates for Spotlight + subtle Magnetic Pull
function handleMouseMove(e: MouseEvent) {
  if (props.disabled || props.loading) return;
  const target = e.currentTarget as HTMLElement;
  if (!target) return;

  const rect = target.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;

  mousePos.value = { x, y };

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  if (props.magnetic && !reducedMotion && rect.width > 0 && rect.height > 0) {
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    // Gentle pull capped around ~4px to keep motion subtle
    magneticOffset.value = {
      x: ((x - centerX) / centerX) * 4,
      y: ((y - centerY) / centerY) * 3,
    };
  }
}

function handleMouseEnter() {
  isHovered.value = true;
}

function handleMouseLeave() {
  isHovered.value = false;
  magneticOffset.value = { x: 0, y: 0 };
}

const dynamicStyle = computed(() => ({
  '--mx': `${mousePos.value.x}px`,
  '--my': `${mousePos.value.y}px`,
  transform: isHovered.value
    ? `translate3d(${magneticOffset.value.x}px, ${magneticOffset.value.y}px, 0)`
    : 'translate3d(0, 0, 0)',
}));

const shapeClass = computed(() => {
  if (props.shape === 'pill') return 'rounded-full';
  if (props.shape === 'chamfer') return 'glass-chamfer-sm rounded-none';
  switch (props.size) {
    case 'sm':
      return 'rounded-xl';
    case 'lg':
      return 'rounded-2xl';
    case 'md':
    default:
      return 'rounded-xl';
  }
});

const sizeClass = computed(() => {
  switch (props.size) {
    case 'sm':
      return 'px-3.5 py-2 text-xs gap-1.5';
    case 'lg':
      return 'px-7 py-3.5 text-sm gap-2.5';
    case 'md':
    default:
      return 'px-5 py-2.5 text-sm gap-2';
  }
});

const variantClass = computed(() => {
  switch (normalizedVariant.value) {
    case 'glass':
      return [
        'text-(--ink-primary) backdrop-blur-xl',
        'border border-(--glass-border) bg-(--glass-bg)',
        'shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_10px_24px_-10px_rgba(15,27,45,0.16)]',
        'dark:border-white/15 dark:bg-white/[0.05]',
        'dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_10px_24px_-8px_rgba(2,6,23,0.55)]',
        'hover:border-(--glass-border-accent) hover:bg-(--glass-bg-strong) dark:hover:bg-white/[0.1]',
        'hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_0_30px_-5px_var(--accent-glow)]',
        'dark:hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_0_30px_-5px_var(--accent-glow)]',
      ].join(' ');

    case 'hud':
      return [
        'font-mono uppercase tracking-widest text-(--accent-primary)',
        'border border-(--accent-primary)/35 bg-(--accent-primary)/[0.08] backdrop-blur-md',
        'shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] dark:shadow-[inset_0_1px_0_rgba(125,211,252,0.18)]',
        'hover:border-(--accent-primary)/85 hover:bg-(--accent-primary)/[0.15]',
        'hover:shadow-[0_0_28px_-4px_var(--accent-glow),inset_0_0_14px_var(--accent-glow)]',
      ].join(' ');

    case 'chrome':
      return [
        'font-semibold text-slate-900 dark:text-slate-50',
        'bg-gradient-to-b from-white via-sky-50/95 to-sky-100/90 dark:from-slate-600/90 dark:via-slate-800/95 dark:to-slate-900',
        'border border-sky-200/80 dark:border-sky-200/25',
        'shadow-[inset_0_1.5px_0_rgba(255,255,255,0.95),0_10px_24px_-10px_rgba(15,27,45,0.22)]',
        'dark:shadow-[inset_0_1.5px_0_rgba(224,242,254,0.35),0_12px_26px_-8px_rgba(2,6,23,0.75)]',
        'hover:brightness-105 hover:border-sky-300 dark:hover:border-sky-300/45',
        'hover:shadow-[inset_0_1.5px_0_rgba(255,255,255,1),0_14px_30px_-6px_var(--accent-glow)]',
        'dark:hover:shadow-[inset_0_1.5px_0_rgba(224,242,254,0.55),0_14px_30px_-6px_var(--accent-glow)]',
      ].join(' ');

    case 'holo-outline':
      return [
        'bg-(--glass-bg)/60 backdrop-blur-xl text-(--ink-primary)',
        'hover:bg-(--glass-bg-strong) hover:shadow-[0_0_32px_-4px_var(--accent-glow)]',
      ].join(' ');

    case 'ghost':
      return [
        'border border-transparent text-(--ink-secondary)',
        'hover:text-(--ink-primary) hover:bg-(--glass-bg) hover:border-(--glass-border)',
      ].join(' ');

    case 'crystal':
    default:
      return [
        'bg-gradient-to-br from-(--accent-primary) via-(--accent-primary) to-(--accent-secondary) text-white',
        'border border-white/25',
        'shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_10px_30px_-6px_var(--accent-glow)]',
        'hover:brightness-110 hover:shadow-[inset_0_1px_1px_rgba(255,255,255,0.65),0_16px_38px_-4px_var(--accent-glow)]',
      ].join(' ');
  }
});

const baseClass = [
  'crystal-btn-root group relative isolate overflow-hidden',
  'inline-flex items-center justify-center font-medium tracking-tight',
  'cursor-pointer select-none',
  'transition-[box-shadow,border-color,background-color,filter,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
  'active:scale-[0.96] active:duration-100',
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent-primary)',
  'disabled:opacity-45 disabled:pointer-events-none',
].join(' ');

// Resolve render tag dynamically to avoid repeating template markup
const componentTag = computed(() => {
  if (props.to) return resolveComponent('NuxtLink');
  if (props.href) return 'a';
  return 'button';
});

const componentAttrs = computed(() => {
  if (props.to) return { to: props.to };
  if (props.href) {
    return {
      href: props.href,
      target: props.external ? '_blank' : undefined,
      rel: props.external ? 'noopener noreferrer' : undefined,
    };
  }
  return {
    type: props.type,
    disabled: props.disabled || props.loading,
  };
});
</script>

<template>
  <component
    :is="componentTag"
    ref="btnRef"
    v-bind="componentAttrs"
    :style="dynamicStyle"
    :class="[baseClass, shapeClass, sizeClass, variantClass]"
    @mousemove="handleMouseMove"
    @mouseenter="handleMouseEnter"
    @mouseleave="handleMouseLeave"
  >
    <!-- 1. Rotating holographic border ring (holo-outline only) -->
    <span
      v-if="normalizedVariant === 'holo-outline'"
      aria-hidden="true"
      class="crystal-holo-ring pointer-events-none absolute inset-0 z-0 rounded-[inherit]"
    />

    <!-- 2. Cursor-tracked spotlight reflection -->
    <span
      aria-hidden="true"
      class="crystal-spotlight pointer-events-none absolute inset-0 z-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
    />

    <!-- 3. Diagonal crystal shimmer sweep -->
    <span
      v-if="['crystal', 'chrome', 'glass'].includes(normalizedVariant)"
      aria-hidden="true"
      class="crystal-shimmer-sweep pointer-events-none absolute inset-0 z-0"
    />

    <!-- 4. Animated 4-corner targeting reticles (HUD variant only) -->
    <template v-if="normalizedVariant === 'hud'">
      <span
        aria-hidden="true"
        class="pointer-events-none absolute top-1 left-1 z-0 h-1.5 w-1.5 border-t border-l border-current opacity-60 transition-all duration-300 group-hover:top-0.5 group-hover:left-0.5 group-hover:h-2 group-hover:w-2 group-hover:opacity-100"
      />
      <span
        aria-hidden="true"
        class="pointer-events-none absolute top-1 right-1 z-0 h-1.5 w-1.5 border-t border-r border-current opacity-60 transition-all duration-300 group-hover:top-0.5 group-hover:right-0.5 group-hover:h-2 group-hover:w-2 group-hover:opacity-100"
      />
      <span
        aria-hidden="true"
        class="pointer-events-none absolute bottom-1 left-1 z-0 h-1.5 w-1.5 border-b border-l border-current opacity-60 transition-all duration-300 group-hover:bottom-0.5 group-hover:left-0.5 group-hover:h-2 group-hover:w-2 group-hover:opacity-100"
      />
      <span
        aria-hidden="true"
        class="pointer-events-none absolute right-1 bottom-1 z-0 h-1.5 w-1.5 border-r border-b border-current opacity-60 transition-all duration-300 group-hover:right-0.5 group-hover:bottom-0.5 group-hover:h-2 group-hover:w-2 group-hover:opacity-100"
      />
    </template>

    <!-- 5. Main slot content with subtle hover lift -->
    <span
      class="relative z-10 inline-flex items-center justify-center gap-[inherit] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-[0.5px]"
    >
      <span
        v-if="loading"
        aria-hidden="true"
        class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
      />
      <slot />
    </span>
  </component>
</template>

<style scoped>
/* Cursor-tracked radial reflection */
.crystal-spotlight {
  background: radial-gradient(
    110px circle at var(--mx, 50%) var(--my, 50%),
    rgba(255, 255, 255, 0.34),
    var(--accent-glow) 45%,
    transparent 80%
  );
}

/* Diagonal crystal shimmer sweep on hover */
.crystal-shimmer-sweep::before {
  content: '';
  position: absolute;
  top: 0;
  left: -120%;
  width: 65%;
  height: 100%;
  background: linear-gradient(
    105deg,
    transparent 20%,
    rgba(255, 255, 255, 0.32) 50%,
    transparent 80%
  );
  transform: skewX(-20deg);
  transition: left 0.65s cubic-bezier(0.22, 1, 0.36, 1);
}

.crystal-btn-root:hover .crystal-shimmer-sweep::before {
  left: 160%;
}

/* Rotating conic holographic outline ring */
.crystal-holo-ring {
  padding: 1.5px;
  background: conic-gradient(
    from var(--holo-angle, 0deg),
    var(--accent-primary),
    #38bdf8,
    #e879f9,
    var(--accent-secondary),
    var(--accent-primary)
  );
  -webkit-mask:
    linear-gradient(#fff 0 0) content-box,
    linear-gradient(#fff 0 0);
  mask:
    linear-gradient(#fff 0 0) content-box,
    linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  opacity: 0.78;
  transition: opacity 0.3s ease;
  animation: holo-spin 5s linear infinite;
}

.crystal-btn-root:hover .crystal-holo-ring {
  opacity: 1;
  animation-duration: 2.2s;
}
</style>

<style>
@property --holo-angle {
  syntax: '<angle>';
  initial-value: 0deg;
  inherits: false;
}

@keyframes holo-spin {
  to {
    --holo-angle: 360deg;
  }
}
</style>