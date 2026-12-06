<script setup lang="ts">
import { LoginBodySchema, type LoginPayload } from '@tara/contracts';
import type { HolographicAuthStatus } from '~/components/three/InteractiveCosmicOrb.vue';

const props = defineProps<{
  visualState: HolographicAuthStatus;
  submitting: boolean;
  errorTitle: string;
  errorMessage: string;
  statusLabel: string;
  statusTextClass: string;
}>();

const emit = defineEmits<{
  submit: [payload: LoginPayload];
  'clear-error': [];
  'focus-change': [focused: boolean];
}>();

const formState = reactive<LoginPayload>({
  email: '',
  password: '',
});

const showPassword = ref(false);
const capsLockOn = ref(false);
const activeField = ref<'email' | 'password' | null>(null);

// Tính toán độ hoàn thiện của thông tin để điều khiển thanh năng lượng quang học
const clearanceCharge = computed(() => {
  let score = 0;
  if (formState.email.includes('@') && formState.email.includes('.')) score += 50;
  else if (formState.email.length > 0) score += 25;

  if (formState.password.length >= 8) score += 50;
  else if (formState.password.length > 0) score += 25;

  return score;
});

// Mã hash giả lập biến thiên theo độ dài ký tự nhập vào tạo cảm giác hệ thống đang đọc tín hiệu
const liveEntropyHex = computed(() => {
  const seed = formState.email.length * 31 + formState.password.length * 17;
  if (seed === 0) return '0x0000_IDLE';
  return `0x${(seed * 2654435761).toString(16).slice(0, 4).toUpperCase()}_SYNC`;
});

function handleFocus(field: 'email' | 'password') {
  activeField.value = field;
  emit('focus-change', true);
}

function handleBlur() {
  activeField.value = null;
  emit('focus-change', false);
}

function checkCapsLock(event: KeyboardEvent) {
  if (typeof event.getModifierState === 'function') {
    capsLockOn.value = event.getModifierState('CapsLock');
  }
}

function handleSubmit() {
  emit('submit', {
    email: formState.email.trim(),
    password: formState.password,
  });
}
</script>

<template>
  <div
    class="astral-console relative flex flex-col justify-between overflow-hidden p-6 sm:p-9 lg:p-11"
    :class="[
      `astral-console--${visualState}`,
      { 'astral-console--focused': activeField !== null }
    ]"
  >
    <!-- 1. Optical Spine Divider (Trục đo quang học ngăn cách với Cosmic Orb bên trái) -->
    <div
      class="pointer-events-none absolute inset-y-4 left-0 hidden w-4 flex-col items-center justify-between lg:flex"
      aria-hidden="true"
    >
      <span class="h-1.5 w-1.5 rotate-45 border border-sky-400/80 bg-sky-300/30" />
      <div class="relative h-full w-px bg-linear-to-b from-transparent via-sky-400/40 to-transparent">
        <!-- Con trỏ trượt theo field đang focus -->
        <span
          class="absolute -left-[3px] h-8 w-[7px] rounded-full bg-sky-400 shadow-[0_0_12px_#38bdf8] transition-all duration-500 ease-out"
          :style="{
            top: activeField === 'password' ? '62%' : activeField === 'email' ? '44%' : '20%',
            opacity: activeField ? 1 : 0.35
          }"
        />
      </div>
      <span class="h-1.5 w-1.5 rotate-45 border border-sky-400/80 bg-sky-300/30" />
    </div>

    <!-- 2. Ambient Grid & Laser Scanline Overlay -->
    <div class="astral-grid-bg pointer-events-none absolute inset-0 opacity-35 dark:opacity-25" aria-hidden="true" />
    <div
      v-if="submitting"
      class="astral-scanline pointer-events-none absolute inset-x-0 h-24"
      aria-hidden="true"
    />

    <!-- 3. Top Telemetry Bar -->
    <header class="relative z-10 flex items-center justify-between gap-3">
      <div class="flex items-center gap-3">
        <div class="astral-emblem flex items-center gap-2">
          <span class="font-mono text-[10px] font-black tracking-[0.26em] text-(--accent-primary)">
            TARA
          </span>
          <span class="h-3 w-px bg-sky-400/40" />
          <span class="font-mono text-[9.5px] font-semibold tracking-[0.18em] text-(--ink-secondary)">
            OS.V4
          </span>
        </div>

        <span class="hidden font-mono text-[10px] tracking-widest text-(--ink-muted) xl:inline">
          [{{ liveEntropyHex }}]
        </span>
      </div>

      <!-- Status Matrix -->
      <div class="flex items-center gap-2.5">
        <span
          class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] transition-colors"
          :class="statusTextClass"
        >
          {{ statusLabel }}
        </span>
        <div class="flex items-center gap-1" aria-hidden="true">
          <span
            class="h-2 w-2 rounded-xs transition-all duration-300"
            :class="clearanceCharge >= 50 ? 'bg-sky-400 shadow-[0_0_8px_#38bdf8]' : 'bg-white/30 dark:bg-white/15'"
          />
          <span
            class="h-2 w-2 rounded-xs transition-all duration-300"
            :class="clearanceCharge === 100 ? 'bg-cyan-300 shadow-[0_0_10px_#67e8f9]' : 'bg-white/30 dark:bg-white/15'"
          />
        </div>
      </div>
    </header>

    <!-- 4. Centerpiece Editorial & Unified Vault Form -->
    <main class="relative z-10 my-6 space-y-6">
      <!-- Editorial Header với số thứ tự kiến trúc -->
      <div class="space-y-2">
        <div class="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.22em] text-(--ink-muted)">
          <span>SECTOR 01 // ARCHITECT ACCESS</span>
          <span>CHARGE {{ clearanceCharge }}%</span>
        </div>

        <h1 class="font-display text-3xl font-black tracking-tight text-(--ink-primary) sm:text-[34px] sm:leading-[1.1]">
          Enter <span class="text-crystal">The Core</span>
        </h1>

        <p class="max-w-sm text-[13.5px] leading-relaxed text-(--ink-secondary)">
          Synchronize credentials to unlock portfolio architecture, live builds, and AI workspace.
        </p>
      </div>

      <!-- Dynamic Alert / Verification Chamber -->
      <Transition
        enter-active-class="transition duration-250 ease-out"
        enter-from-class="opacity-0 -translate-y-2"
        enter-to-class="opacity-100 translate-y-0"
        leave-active-class="transition duration-150 ease-in"
        leave-from-class="opacity-100 translate-y-0"
        leave-to-class="opacity-0 -translate-y-2"
        mode="out-in"
      >
        <div
          v-if="visualState === 'success'"
          key="success"
          role="status"
          class="relative overflow-hidden rounded-2xl border border-cyan-300/70 bg-cyan-500/15 p-4 text-xs text-cyan-950 backdrop-blur-xl dark:border-cyan-300/50 dark:bg-cyan-400/15 dark:text-cyan-50"
        >
          <div class="flex items-center justify-between">
            <div class="space-y-0.5">
              <p class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-600 dark:text-cyan-300">
                CLEARANCE GRANTED
              </p>
              <p class="font-display text-sm font-bold">Initializing Command Workspace...</p>
            </div>
            <UIcon name="i-lucide-sparkles" class="size-5 animate-pulse text-cyan-400" />
          </div>
        </div>

        <UAlert
          v-else-if="errorMessage"
          key="error"
          color="error"
          variant="soft"
          icon="i-lucide-shield-alert"
          :title="errorTitle"
          :description="errorMessage"
          class="rounded-2xl backdrop-blur-xl"
        />
      </Transition>

      <!-- Unified Dual-Chamber Form -->
      <UForm :schema="LoginBodySchema" :state="formState" class="space-y-5" @submit="handleSubmit">
        <div class="vault-chamber relative rounded-2xl border border-white/40 bg-white/25 p-1.5 shadow-[0_8px_32px_rgba(14,116,144,0.08)] backdrop-blur-xl dark:border-sky-300/20 dark:bg-slate-950/35">
          <!-- Thanh tiến trình nạp năng lượng chạy dọc mép trên của khung nhập liệu -->
          <div class="mx-3 mt-1 h-[2px] overflow-hidden rounded-full bg-white/25 dark:bg-white/10">
            <div
              class="h-full bg-linear-to-r from-sky-400 via-cyan-300 to-indigo-400 transition-all duration-500 ease-out"
              :style="{ width: `${clearanceCharge}%` }"
            />
          </div>

          <!-- Chamber 01: Email -->
          <div
            class="rounded-xl px-3.5 py-3 transition-colors duration-200"
            :class="activeField === 'email' ? 'bg-white/45 dark:bg-sky-950/40' : ''"
          >
            <UFormField name="email" required class="astral-field">
              <template #label>
                <span class="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-(--ink-secondary)">
                  01 // Identity Handle
                </span>
              </template>

              <UInput
                v-model.trim="formState.email"
                type="email"
                autocomplete="email"
                variant="none"
                placeholder="owner@tara.local"
                size="lg"
                class="w-full px-0 font-medium"
                @focus="handleFocus('email')"
                @blur="handleBlur"
                @update:model-value="emit('clear-error')"
              />
            </UFormField>
          </div>

          <!-- Optical Divider giữa 2 buồng -->
          <div class="mx-3.5 h-px bg-linear-to-r from-transparent via-white/50 to-transparent dark:via-sky-300/20" />

          <!-- Chamber 02: Password -->
          <div
            class="rounded-xl px-3.5 py-3 transition-colors duration-200"
            :class="activeField === 'password' ? 'bg-white/45 dark:bg-sky-950/40' : ''"
          >
            <UFormField name="password" required class="astral-field">
              <template #label>
                <span class="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-(--ink-secondary)">
                  02 // Cipher Key
                </span>
              </template>

              <template #hint>
                <span
                  v-if="capsLockOn"
                  class="inline-flex items-center gap-1 rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300"
                >
                  CAPS ON
                </span>
              </template>

              <UInput
                v-model="formState.password"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
                variant="none"
                placeholder="Enter security cipher"
                size="lg"
                class="w-full px-0 font-mono tracking-wider"
                @focus="handleFocus('password')"
                @blur="handleBlur"
                @keydown="checkCapsLock"
                @keyup="checkCapsLock"
                @update:model-value="emit('clear-error')"
              >
                <template #trailing>
                  <button
                    type="button"
                    class="rounded-lg border border-white/35 bg-white/30 px-2.5 py-1 font-mono text-[10px] font-bold tracking-widest text-(--ink-secondary) transition hover:border-sky-400/60 hover:text-(--ink-primary) dark:border-sky-300/20 dark:bg-slate-900/50 cursor-pointer"
                    :aria-label="showPassword ? 'Hide password' : 'Show password'"
                    @click="showPassword = !showPassword"
                  >
                    {{ showPassword ? 'MASK' : 'REVEAL' }}
                  </button>
                </template>
              </UInput>
            </UFormField>
          </div>
        </div>

        <!-- Core Ignition Submit Button -->
        <UiCrystalButton
          type="submit"
          variant="crystal"
          size="lg"
          :loading="submitting"
          :disabled="visualState === 'success'"
          class="group/btn relative w-full overflow-hidden py-3.5 font-mono text-xs font-bold uppercase tracking-[0.2em] shadow-[0_14px_34px_-6px_rgba(56,189,248,0.55)] transition-all duration-300 hover:scale-[1.01] hover:shadow-[0_18px_40px_-4px_rgba(56,189,248,0.75)]"
        >
          <span class="relative z-10 inline-flex items-center justify-center gap-2.5">
            <span>
              {{
                visualState === 'success'
                  ? 'ACCESS GRANTED'
                  : submitting
                    ? 'DECRYPTING...'
                    : 'INITIATE SESSION'
              }}
            </span>
            <UIcon
              v-if="!submitting && visualState !== 'success'"
              name="i-lucide-chevron-right"
              class="size-4 transition-transform duration-300 group-hover/btn:translate-x-1"
            />
          </span>
        </UiCrystalButton>
      </UForm>
    </main>

    <!-- 5. Bottom Biometric & Session Signature -->
    <footer class="relative z-10 flex items-center justify-between gap-2 border-t border-white/25 pt-3.5 font-mono text-[10px] tracking-wider text-(--ink-muted) dark:border-sky-300/15">
      <span class="inline-flex items-center gap-2">
        <span class="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
        OPAQUE // HTTPONLY
      </span>
      <span class="uppercase">CLEARANCE: OWNER-01</span>
    </footer>
  </div>
</template>

<style scoped>
.astral-console {
  background: linear-gradient(
    155deg,
    rgba(255, 255, 255, 0.22) 0%,
    rgba(224, 242, 254, 0.06) 50%,
    rgba(255, 255, 255, 0.16) 100%
  );
  backdrop-filter: blur(18px) saturate(145%);
  -webkit-backdrop-filter: blur(18px) saturate(145%);
  transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
}

/* Hiệu ứng khi có lỗi: viền hổ phách + rung nhẹ */
.astral-console--error {
  box-shadow: inset 0 0 40px rgba(244, 63, 94, 0.14);
  animation: micro-shake 0.38s cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
}

.astral-console--success {
  box-shadow: inset 0 0 50px rgba(34, 211, 238, 0.2);
}

/* Lưới tọa độ siêu mảnh tạo chiều sâu không gian */
.astral-grid-bg {
  background-image:
    linear-gradient(to right, rgba(56, 189, 248, 0.08) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(56, 189, 248, 0.08) 1px, transparent 1px);
  background-size: 28px 28px;
  mask-image: radial-gradient(ellipse at 70% 50%, black 20%, transparent 78%);
}

/* Brand Emblem dạng thẻ định danh */
.astral-emblem {
  padding: 4px 10px;
  border-radius: 9999px;
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(56, 189, 248, 0.35);
  box-shadow: 0 0 16px rgba(56, 189, 248, 0.15);
}

/* Tia laser quét dọc khi đang xác thực */
.astral-scanline {
  background: linear-gradient(
    to bottom,
    transparent,
    rgba(56, 189, 248, 0.22),
    transparent
  );
  animation: scan-sweep 1.6s linear infinite;
}

@keyframes scan-sweep {
  0% {
    transform: translateY(-100%);
  }
  100% {
    transform: translateY(500%);
  }
}

@keyframes micro-shake {
  10%, 90% { transform: translateX(-1px); }
  20%, 80% { transform: translateX(2px); }
  30%, 50%, 70% { transform: translateX(-3px); }
  40%, 60% { transform: translateX(3px); }
}

/* Tinh chỉnh input không viền nằm gọn trong Unified Vault */
:deep(.astral-field input) {
  padding-left: 0 !important;
  background: transparent !important;
  box-shadow: none !important;
}
</style>

<style>
html.dark .astral-console {
  background:
    radial-gradient(90% 55% at 15% 105%, rgba(56, 189, 248, 0.18), transparent 70%),
    linear-gradient(
      180deg,
      rgba(2, 6, 18, 0.64) 0%,
      rgba(6, 15, 34, 0.42) 52%,
      rgba(16, 48, 82, 0.30) 100%
    );
}
</style>