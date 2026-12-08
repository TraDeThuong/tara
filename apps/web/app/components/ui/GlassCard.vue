<script setup lang="ts">
export type GlassCardVariant =
  | 'crystal'
  | 'soft'
  | 'hud'
  | 'prism'
  | 'chamfer'
  | 'elevated'
  | 'wire'
  | 'subtle';

const props = withDefaults(
  defineProps<{
    variant?: GlassCardVariant;
    padding?: 'none' | 'sm' | 'md' | 'lg';
    interactive?: boolean;
    tilt?: boolean;
    as?: string;
  }>(),
  {
    variant: 'crystal',
    padding: 'md',
    interactive: false,
    tilt: false,
    as: 'div',
  },
);

const cardRef = ref<HTMLElement | null>(null);
const glowRef = ref<HTMLElement | null>(null);
const pointerActive = ref(false);

let unmounted = false;
let gsapModule: typeof import('gsap')['default'] | null = null;
let tiltLoading = false;
let tiltXTo: ((value: number) => void) | null = null;
let tiltYTo: ((value: number) => void) | null = null;

const normalizedVariant = computed(() => {
  if (props.variant === 'soft') {
    return 'crystal';
  }
  if (props.variant === 'subtle') {
    return 'wire';
  }
  return props.variant;
});

const variantClass = computed(() => {
  switch (normalizedVariant.value) {
    case 'hud':
      return 'glass-panel glass-hud-frame rounded-2xl';
    case 'prism':
      return 'glass-crystal glass-prism-border rounded-3xl';
    case 'chamfer':
      return 'glass-crystal glass-chamfer rounded-none border-(--glass-border-accent)';
    case 'elevated':
      return 'glass-elevated rounded-3xl';
    case 'wire':
      return 'rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/45 backdrop-blur-md';
    case 'crystal':
    default:
      return 'glass-crystal rounded-3xl';
  }
});

const paddingClass = computed(() => {
  switch (props.padding) {
    case 'none':
      return '';
    case 'sm':
      return 'p-4';
    case 'lg':
      return 'p-7 sm:p-8';
    case 'md':
    default:
      return 'p-5 sm:p-6';
  }
});

async function ensureTiltController() {
  if (tiltXTo || tiltLoading || unmounted || !cardRef.value) {
    return;
  }
  tiltLoading = true;
  try {
    const { default: gsap } = await import('gsap');
    if (unmounted || !cardRef.value) {
      return;
    }
    gsapModule = gsap;
    gsap.set(cardRef.value, { transformPerspective: 900 });
    tiltXTo = gsap.quickTo(cardRef.value, 'rotateX', { duration: 0.35, ease: 'power2.out' });
    tiltYTo = gsap.quickTo(cardRef.value, 'rotateY', { duration: 0.35, ease: 'power2.out' });
  } finally {
    tiltLoading = false;
  }
}

function handlePointerMove(event: PointerEvent) {
  if ((!props.interactive && !props.tilt) || !cardRef.value) {
    return;
  }
  if (prefersReducedMotion()) {
    return;
  }

  const rect = cardRef.value.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    return;
  }

  const relX = (event.clientX - rect.left) / rect.width;
  const relY = (event.clientY - rect.top) / rect.height;

  if (props.interactive) {
    // Written straight to the glow layer: no reactive state, so no re-render per pointer event
    glowRef.value?.style.setProperty('--glow-x', `${relX * 100}%`);
    glowRef.value?.style.setProperty('--glow-y', `${relY * 100}%`);
    pointerActive.value = true;
  }

  if (props.tilt) {
    if (!tiltXTo) {
      void ensureTiltController();
    }
    const rotateX = Math.max(-4, Math.min(4, (0.5 - relY) * 8));
    const rotateY = Math.max(-4, Math.min(4, (relX - 0.5) * 8));
    tiltXTo?.(rotateX);
    tiltYTo?.(rotateY);
  }
}

function handlePointerLeave() {
  pointerActive.value = false;
  tiltXTo?.(0);
  tiltYTo?.(0);
}

watch(
  () => props.tilt,
  (enabled) => {
    if (!enabled) {
      tiltXTo?.(0);
      tiltYTo?.(0);
    }
  },
);

onUnmounted(() => {
  unmounted = true;
  if (gsapModule && cardRef.value) {
    gsapModule.killTweensOf(cardRef.value);
  }
  tiltXTo = null;
  tiltYTo = null;
});
</script>

<template>
  <component
    :is="as"
    ref="cardRef"
    class="relative overflow-hidden transition-[border-color,box-shadow] duration-300"
    :class="[
      variantClass,
      paddingClass,
      interactive ? 'hover:border-(--glass-border-accent)' : '',
    ]"
    @pointermove="handlePointerMove"
    @pointerleave="handlePointerLeave"
  >
    <span
      v-if="interactive"
      ref="glowRef"
      aria-hidden="true"
      class="pointer-events-none absolute inset-0 transition-opacity duration-300"
      :style="{
        opacity: pointerActive ? 1 : 0,
        background: 'radial-gradient(380px circle at var(--glow-x, 50%) var(--glow-y, 50%), var(--accent-glow), transparent 65%)',
      }"
    />
    <div class="relative z-10">
      <slot />
    </div>
  </component>
</template>
