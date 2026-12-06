<script setup lang="ts">
import type { LoginPayload } from '@tara/contracts';
import type { HolographicAuthStatus } from '~/components/three/InteractiveCosmicOrb.vue';
import { ApiClientError } from '~/types/api';

definePageMeta({
  layout: 'admin',
  middleware: 'auth',
});

useSeoMeta({
  title: 'Sign In — TARA Admin',
  robots: 'noindex, nofollow',
});

const route = useRoute();
const { login } = useAuth();

const submitting = ref(false);
const visualState = ref<HolographicAuthStatus>('idle');
const isShaking = ref(false);
const isFormFocused = ref(false);
const isDraggingOrb = ref(false);
const reducedMotion = ref(false);
const errorTitle = ref('');
const errorMessage = ref('');

const stageRef = ref<HTMLElement | null>(null);
const pointer = reactive({ x: 0, y: 0, pctX: 50, pctY: 50 });

let shakeTimer: ReturnType<typeof setTimeout> | null = null;
let errorResetTimer: ReturnType<typeof setTimeout> | null = null;
let successNavTimer: ReturnType<typeof setTimeout> | null = null;

function clearTimers() {
  if (shakeTimer) {
    clearTimeout(shakeTimer);
    shakeTimer = null;
  }
  if (errorResetTimer) {
    clearTimeout(errorResetTimer);
    errorResetTimer = null;
  }
  if (successNavTimer) {
    clearTimeout(successNavTimer);
    successNavTimer = null;
  }
}

onMounted(() => {
  reducedMotion.value = prefersReducedMotion();
});

onUnmounted(() => {
  clearTimers();
});

function handleStagePointerMove(event: PointerEvent) {
  if (reducedMotion.value || isDraggingOrb.value) return;
  const el = stageRef.value;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  const relX = (event.clientX - rect.left) / rect.width;
  const relY = (event.clientY - rect.top) / rect.height;

  pointer.pctX = Math.max(0, Math.min(100, relX * 100));
  pointer.pctY = Math.max(0, Math.min(100, relY * 100));
  pointer.x = Math.max(-1, Math.min(1, relX * 2 - 1));
  pointer.y = Math.max(-1, Math.min(1, relY * 2 - 1));
}

function handleStagePointerLeave() {
  if (isDraggingOrb.value) return;
  pointer.x = 0;
  pointer.y = 0;
  pointer.pctX = 50;
  pointer.pctY = 50;
}

const screenTiltStyle = computed(() => {
  if (reducedMotion.value) {
    return undefined;
  }
  const damp = isFormFocused.value || isDraggingOrb.value ? 0.22 : 1;
  const rotateY = pointer.x * 4.5 * damp;
  const rotateX = -pointer.y * 2.6 * damp + 1.8;
  return {
    transform: `perspective(1600px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`,
    '--glare-x': `${pointer.pctX.toFixed(1)}%`,
    '--glare-y': `${pointer.pctY.toFixed(1)}%`,
  } as Record<string, string>;
});

const telemetryCoords = computed(() => {
  const az = (pointer.x * 180).toFixed(0).padStart(4, ' ');
  const el = (-pointer.y * 90).toFixed(0).padStart(3, ' ');
  return `AZ ${az}° · EL ${el}°`;
});

const statusBadgeConfig = computed(() => {
  switch (visualState.value) {
    case 'submitting':
      return {
        label: 'VERIFYING KEY',
        dotClass: 'bg-amber-400 shadow-[0_0_10px_#fbbf24] animate-pulse',
        textClass: 'text-amber-600 dark:text-amber-300',
      };
    case 'error':
      return {
        label: 'ACCESS DENIED',
        dotClass: 'bg-red-500 shadow-[0_0_10px_#ef4444]',
        textClass: 'text-red-600 dark:text-red-400',
      };
    case 'success':
      return {
        label: 'IDENTITY VERIFIED',
        dotClass: 'bg-emerald-400 shadow-[0_0_10px_#34d399]',
        textClass: 'text-emerald-600 dark:text-cyan-200',
      };
    default:
      return {
        label: 'CORE STANDBY',
        dotClass: 'bg-sky-400 shadow-[0_0_8px_#38bdf8]',
        textClass: 'text-(--ink-muted)',
      };
  }
});

function clearInlineError() {
  if (errorMessage.value) {
    errorTitle.value = '';
    errorMessage.value = '';
  }
}

function resolveSafeRedirect(): string {
  const candidate = route.query.redirect;
  if (
    typeof candidate === 'string' &&
    candidate.startsWith('/admin') &&
    !candidate.startsWith('//') &&
    candidate !== '/admin/login'
  ) {
    return candidate;
  }
  return '/admin';
}

function triggerErrorEffect(title: string, message: string) {
  clearTimers();
  visualState.value = 'error';
  isShaking.value = true;
  errorTitle.value = title;
  errorMessage.value = message;

  shakeTimer = setTimeout(() => {
    isShaking.value = false;
  }, 540);

  errorResetTimer = setTimeout(() => {
    if (visualState.value === 'error') {
      visualState.value = 'idle';
    }
  }, 2400);
}

async function handleLoginSubmit(payload: LoginPayload) {
  if (submitting.value || visualState.value === 'success') return;

  clearTimers();
  submitting.value = true;
  visualState.value = 'submitting';
  errorTitle.value = '';
  errorMessage.value = '';

  try {
    await login(payload);

    visualState.value = 'success';
    const delayMs = reducedMotion.value ? 120 : 650;

    await new Promise<void>((resolve) => {
      successNavTimer = setTimeout(resolve, delayMs);
    });

    await navigateTo(resolveSafeRedirect());
  } catch (error) {
    if (error instanceof ApiClientError) {
      if (error.code === 'INVALID_CREDENTIALS') {
        triggerErrorEffect(
          'Authentication Failed',
          'Invalid email or password, or account is inactive.',
        );
      } else if (error.code === 'RATE_LIMITED') {
        triggerErrorEffect(
          'Rate Limit Exceeded',
          error.message || 'Too many login attempts. Please wait before trying again.',
        );
      } else {
        triggerErrorEffect('Authentication Failed', error.message);
      }
    } else {
      triggerErrorEffect(
        'Connection Unreachable',
        'Unable to reach the API server. Please ensure the backend is running.',
      );
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <section
    ref="stageRef"
    aria-label="Holographic 3D Admin Login Stage"
    class="holo-login-stage relative flex flex-1 flex-col items-center justify-center overflow-hidden px-4 pt-20 pb-6 sm:px-6 sm:pt-24 lg:px-8"
    @pointermove="handleStagePointerMove"
    @pointerleave="handleStagePointerLeave"
  >
    <!-- Studio / Cosmic Background Atmosphere + Subtle Architectural Grid -->
    <div aria-hidden="true" class="holo-stage-backdrop pointer-events-none absolute inset-0" />
    <div aria-hidden="true" class="holo-stage-grid pointer-events-none absolute inset-0" />

    <!-- Wide 2-Half Floating Holographic Console + Reflection + Compact Pedestal -->
    <div class="relative z-10 flex w-full max-w-[1060px] flex-col items-center">
      <div
        class="relative z-20 w-full transition-transform duration-300 ease-out"
        :class="[
          !reducedMotion && !isShaking ? 'holo-float' : '',
          isShaking ? 'holo-shake' : '',
        ]"
      >
        <div
          :style="screenTiltStyle"
          class="holo-screen-frame relative w-full overflow-hidden rounded-[30px] transition-[border-color,box-shadow] duration-300"
          :data-state="visualState"
        >
          <!-- Dark-Mode Only: Bottom-up Projector Illumination & Top-Dark Gradient -->
          <div aria-hidden="true" class="holo-dark-uplight pointer-events-none absolute inset-0 z-0" />

          <!-- Dynamic Specular Glare following cursor -->
          <div aria-hidden="true" class="holo-cursor-glare pointer-events-none absolute inset-0 z-20" />

          <!-- Inner HUD hairline border + Precision Corner Brackets -->
          <div
            aria-hidden="true"
            class="holo-inner-hairline pointer-events-none absolute inset-3 z-20 rounded-[20px]"
          >
            <span class="holo-corner holo-corner--tl" />
            <span class="holo-corner holo-corner--tr" />
            <span class="holo-corner holo-corner--bl" />
            <span class="holo-corner holo-corner--br" />
          </div>

          <div class="relative z-10 grid grid-cols-1 lg:grid-cols-[1.15fr_1fr]">
            <AdminLoginOrbChamber
              :visual-state="visualState"
              :submitting="submitting"
              :telemetry-coords="telemetryCoords"
              :status-dot-class="statusBadgeConfig.dotClass"
              @drag-change="isDraggingOrb = $event"
            />

            <AdminLoginFormPanel
              :visual-state="visualState"
              :submitting="submitting"
              :error-title="errorTitle"
              :error-message="errorMessage"
              :status-label="statusBadgeConfig.label"
              :status-text-class="statusBadgeConfig.textClass"
              @submit="handleLoginSubmit"
              @clear-error="clearInlineError"
              @focus-change="isFormFocused = $event"
            />
          </div>
        </div>
      </div>

      <AdminLoginPedestalBase
        :visual-state="visualState"
        :pointer-x="pointer.x"
        :pointer-y="pointer.y"
      />
    </div>
  </section>
</template>

<style scoped>
/* Atmospheric iridescent prism-crystal backdrop (Crystal Light) */
.holo-stage-backdrop {
  overflow: hidden;
  background:
    radial-gradient(50% 42% at 50% 46%, rgba(255, 255, 255, 0.58) 0%, transparent 70%),
    radial-gradient(56% 48% at 14% 16%, rgba(167, 139, 250, 0.34) 0%, rgba(196, 181, 253, 0.14) 46%, transparent 74%),
    radial-gradient(54% 48% at 86% 18%, rgba(56, 189, 248, 0.34) 0%, rgba(125, 211, 252, 0.14) 48%, transparent 74%),
    radial-gradient(48% 44% at 24% 82%, rgba(244, 182, 224, 0.3) 0%, rgba(233, 213, 255, 0.12) 48%, transparent 72%),
    radial-gradient(52% 44% at 78% 84%, rgba(103, 232, 249, 0.32) 0%, rgba(165, 243, 252, 0.12) 48%, transparent 74%),
    linear-gradient(135deg, #d6e4f8 0%, #ebf2ff 28%, #f4ecfb 54%, #e1f1fc 78%, #c6dcf2 100%);
}

.holo-stage-backdrop::after {
  content: '';
  position: absolute;
  inset: -12%;
  background: linear-gradient(
    120deg,
    transparent 20%,
    rgba(125, 211, 252, 0.24) 38%,
    rgba(232, 121, 249, 0.16) 52%,
    rgba(165, 180, 252, 0.22) 66%,
    transparent 84%
  );
  filter: blur(42px);
  opacity: 0.75;
  animation: prism-drift 18s ease-in-out infinite alternate;
}

@keyframes prism-drift {
  0% {
    transform: translate3d(-3%, -2%, 0) scale(1);
  }
  100% {
    transform: translate3d(3%, 2%, 0) scale(1.06);
  }
}

/* Subtle perspective architectural grid */
.holo-stage-grid {
  background-image:
    linear-gradient(to right, rgba(56, 189, 248, 0.1) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(99, 102, 241, 0.08) 1px, transparent 1px);
  background-size: 48px 48px;
  mask-image: radial-gradient(ellipse 75% 65% at 50% 48%, #000 20%, transparent 80%);
  -webkit-mask-image: radial-gradient(ellipse 75% 65% at 50% 48%, #000 20%, transparent 80%);
}

/* Outer Floating Holographic Frame */
.holo-screen-frame {
  --glare-x: 50%;
  --glare-y: 50%;
  transform-style: preserve-3d;
  border: 1.5px solid rgba(186, 230, 253, 0.92);
  box-shadow:
    0 28px 68px -18px rgba(15, 27, 45, 0.25),
    0 0 34px -4px rgba(56, 189, 248, 0.38),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.95),
    inset 0 -1px 0 rgba(125, 211, 252, 0.5);
}

/* Cursor-reactive optical glass sheen */
.holo-cursor-glare {
  background: radial-gradient(
    420px circle at var(--glare-x) var(--glare-y),
    rgba(255, 255, 255, 0.24),
    transparent 65%
  );
  mix-blend-mode: overlay;
  transition: opacity 0.3s ease;
}

/* Error & Success Border Glows */
.holo-screen-frame[data-state='error'] {
  border-color: rgba(239, 68, 68, 0.95);
  box-shadow:
    0 24px 60px -16px rgba(127, 29, 29, 0.36),
    0 0 44px 0 rgba(239, 68, 68, 0.58),
    inset 0 0 26px rgba(239, 68, 68, 0.22),
    inset 0 1.5px 0 rgba(254, 202, 202, 0.85);
}

.holo-screen-frame[data-state='success'] {
  border-color: rgba(255, 255, 255, 0.98);
  box-shadow:
    0 24px 68px -14px rgba(56, 189, 248, 0.58),
    0 0 58px 4px rgba(103, 232, 249, 0.76),
    inset 0 0 32px rgba(224, 242, 254, 0.48),
    inset 0 1.5px 0 rgba(255, 255, 255, 1);
}

.holo-inner-hairline {
  border: 1px solid rgba(255, 255, 255, 0.45);
  transition: border-color 0.3s ease;
}

/* Precision HUD Corner Brackets */
.holo-corner {
  position: absolute;
  width: 12px;
  height: 12px;
  border-color: rgba(56, 189, 248, 0.75);
  border-style: solid;
}

.holo-corner--tl {
  top: -1px;
  left: -1px;
  border-width: 2px 0 0 2px;
  border-top-left-radius: 10px;
}

.holo-corner--tr {
  top: -1px;
  right: -1px;
  border-width: 2px 2px 0 0;
  border-top-right-radius: 10px;
}

.holo-corner--bl {
  bottom: -1px;
  left: -1px;
  border-width: 0 0 2px 2px;
  border-bottom-left-radius: 10px;
}

.holo-corner--br {
  bottom: -1px;
  right: -1px;
  border-width: 0 2px 2px 0;
  border-bottom-right-radius: 10px;
}

/* Smooth Floating Hover Animation */
.holo-float {
  animation: holo-float 6.5s ease-in-out infinite;
}

@keyframes holo-float {
  0%,
  100% {
    transform: translate3d(0, 0, 0);
  }
  50% {
    transform: translate3d(0, -7px, 0);
  }
}

/* Damped Horizontal Shake on Authentication Failure */
.holo-shake {
  animation: holo-shake 0.52s cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
}

@keyframes holo-shake {
  0%,
  100% {
    transform: translate3d(0, 0, 0);
  }
  15% {
    transform: translate3d(-11px, 0, 0);
  }
  30% {
    transform: translate3d(9px, 0, 0);
  }
  45% {
    transform: translate3d(-7px, 0, 0);
  }
  65% {
    transform: translate3d(5px, 0, 0);
  }
  82% {
    transform: translate3d(-2px, 0, 0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .holo-float,
  .holo-shake,
  .holo-stage-backdrop::after {
    animation: none !important;
  }
}
</style>

<style>
/* Unscoped Dark Mode Rules (avoids Vue scoped + Tailwind v4 :global() stripping) */
html.dark .holo-stage-backdrop::after {
  display: none;
}

html.dark .holo-stage-backdrop {
  background:
    radial-gradient(52% 40% at 50% 82%, rgba(56, 189, 248, 0.18), transparent 72%),
    radial-gradient(40% 34% at 50% 56%, rgba(56, 189, 248, 0.1), transparent 70%),
    linear-gradient(180deg, #02050d 0%, #040915 48%, #071327 100%);
}

html.dark .holo-stage-grid {
  background-image:
    linear-gradient(to right, rgba(56, 189, 248, 0.09) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(56, 189, 248, 0.09) 1px, transparent 1px);
  mask-image: radial-gradient(ellipse 68% 58% at 50% 72%, #000 10%, transparent 78%);
  -webkit-mask-image: radial-gradient(ellipse 68% 58% at 50% 72%, #000 10%, transparent 78%);
}

html.dark .holo-screen-frame {
  border-color: rgba(56, 189, 248, 0.45);
  border-top-color: rgba(56, 189, 248, 0.22);
  border-bottom-color: rgba(125, 211, 252, 0.92);
  box-shadow:
    0 32px 76px -18px rgba(2, 6, 23, 0.9),
    0 12px 42px -8px rgba(56, 189, 248, 0.34),
    inset 0 1px 0 rgba(186, 230, 253, 0.18),
    inset 0 -2px 14px rgba(56, 189, 248, 0.28);
}

html.dark .holo-screen-frame[data-state='error'] {
  border-color: rgba(239, 68, 68, 0.95);
  box-shadow:
    0 24px 60px -16px rgba(127, 29, 29, 0.46),
    0 0 46px 0 rgba(239, 68, 68, 0.62),
    inset 0 0 26px rgba(239, 68, 68, 0.24),
    inset 0 1.5px 0 rgba(254, 202, 202, 0.85);
}

html.dark .holo-screen-frame[data-state='success'] {
  border-color: rgba(255, 255, 255, 0.98);
  box-shadow:
    0 24px 68px -14px rgba(56, 189, 248, 0.62),
    0 0 60px 4px rgba(103, 232, 249, 0.8),
    inset 0 0 34px rgba(224, 242, 254, 0.5),
    inset 0 1.5px 0 rgba(255, 255, 255, 1);
}

.holo-dark-uplight {
  display: none;
}

html.dark .holo-dark-uplight {
  display: block;
  background:
    radial-gradient(75% 58% at 50% 108%, rgba(103, 232, 249, 0.24) 0%, rgba(56, 189, 248, 0.11) 38%, transparent 74%),
    linear-gradient(
      180deg,
      rgba(2, 6, 18, 0.62) 0%,
      rgba(4, 10, 24, 0.24) 48%,
      rgba(14, 42, 74, 0.08) 100%
    );
  transition: background 0.35s ease;
}

html.dark .holo-screen-frame[data-state='error'] .holo-dark-uplight {
  background:
    radial-gradient(75% 58% at 50% 108%, rgba(248, 113, 113, 0.28) 0%, rgba(239, 68, 68, 0.12) 40%, transparent 74%),
    linear-gradient(180deg, rgba(16, 4, 8, 0.56) 0%, rgba(24, 6, 12, 0.18) 55%, rgba(69, 10, 10, 0.12) 100%);
}

html.dark .holo-screen-frame[data-state='success'] .holo-dark-uplight {
  background:
    radial-gradient(80% 62% at 50% 108%, rgba(224, 242, 254, 0.34) 0%, rgba(103, 232, 249, 0.18) 45%, transparent 76%),
    linear-gradient(180deg, rgba(2, 8, 22, 0.44) 0%, rgba(8, 24, 48, 0.16) 55%, rgba(22, 78, 99, 0.14) 100%);
}

html.dark .holo-cursor-glare {
  background: radial-gradient(
    440px circle at var(--glare-x) var(--glare-y),
    rgba(125, 211, 252, 0.14),
    transparent 65%
  );
}

html.dark .holo-inner-hairline {
  border-color: rgba(125, 211, 252, 0.24);
}
</style>
