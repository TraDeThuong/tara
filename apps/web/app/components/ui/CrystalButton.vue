<script lang="ts">
export type { CrystalButtonShape, CrystalButtonVariant } from '~/utils/crystal-button-styles';
</script>

<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  CRYSTAL_BUTTON_BASE_CLASS,
  crystalButtonShapeClass,
  crystalButtonSizeClass,
  crystalButtonVariantClass,
  resolveCrystalButtonVariant,
  type CrystalButtonShape,
  type CrystalButtonSize,
  type CrystalButtonVariant,
} from '~/utils/crystal-button-styles';

/**
 * Shared button. Class strings live in `utils/crystal-button-styles.ts`,
 * decorative layers in `CrystalButtonEffects.vue`; this file only handles behaviour.
 */
const props = withDefaults(
  defineProps<{
    variant?: CrystalButtonVariant;
    shape?: CrystalButtonShape;
    size?: CrystalButtonSize;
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

const normalizedVariant = computed(() => resolveCrystalButtonVariant(props.variant));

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

const shapeClass = computed(() => crystalButtonShapeClass(props.shape, props.size));
const sizeClass = computed(() => crystalButtonSizeClass(props.size));
const variantClass = computed(() => crystalButtonVariantClass(normalizedVariant.value));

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
    :class="[CRYSTAL_BUTTON_BASE_CLASS, shapeClass, sizeClass, variantClass]"
    @mousemove="handleMouseMove"
    @mouseenter="handleMouseEnter"
    @mouseleave="handleMouseLeave"
  >
    <UiCrystalButtonEffects :variant="normalizedVariant" />

    <!-- Main slot content with subtle hover lift -->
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
