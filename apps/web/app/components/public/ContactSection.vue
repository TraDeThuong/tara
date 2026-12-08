<script setup lang="ts">
import { CreateContactBodySchema, type CreateContactBody } from '@tara/contracts';
import type { HoloConsoleState } from '~/components/ui/holo/Console.vue';
import { ApiClientError } from '~/types/api';

/** "06 // Connect" interactive contact section at the bottom of the home page. */
const props = defineProps<{
  contactEmail?: string | null;
}>();

const SUCCESS_GLOW_MS = 2000;

const { submitPublicContact } = useContact();
const toast = useAppToast();

const form = reactive<CreateContactBody>({
  senderName: '',
  senderEmail: '',
  subject: '',
  message: '',
});

const subjectPresets = [
  'Engineering Role',
  'Project Collaboration',
  'System Architecture',
];

type ContactField = keyof CreateContactBody;
const fieldErrors = reactive<Partial<Record<ContactField, string>>>({});
const submitError = ref<string | null>(null);
const submitting = ref(false);
const submittedAt = ref<string | null>(null);
const successGlow = ref(false);
const copiedEmail = ref(false);

let glowTimer: ReturnType<typeof setTimeout> | null = null;
let copyTimer: ReturnType<typeof setTimeout> | null = null;

function clearTimers() {
  if (glowTimer) {
    clearTimeout(glowTimer);
    glowTimer = null;
  }
  if (copyTimer) {
    clearTimeout(copyTimer);
    copyTimer = null;
  }
}

onUnmounted(clearTimers);

/** Console frame state: standby, transmitting, and a 2s success glow. */
const consoleState = computed<HoloConsoleState>(() => {
  if (submitting.value) return 'submitting';
  if (successGlow.value) return 'success';
  return 'idle';
});

const hudStatus = computed(() => {
  if (submitting.value) {
    return {
      code: 'TX-ACTIVE',
      label: 'TRANSMITTING',
      dotClass: 'bg-amber-400 shadow-[0_0_12px_#fbbf24] animate-ping',
      coreClass: 'bg-amber-400',
      textClass: 'text-amber-600 dark:text-amber-300',
      lineColor: 'rgba(251, 191, 36, 0.55)',
    };
  }
  if (submittedAt.value) {
    return {
      code: 'ACK-200',
      label: 'MESSAGE DELIVERED',
      dotClass: 'bg-emerald-400 shadow-[0_0_12px_#34d399]',
      coreClass: 'bg-emerald-400',
      textClass: 'text-emerald-600 dark:text-cyan-200',
      lineColor: 'rgba(52, 211, 153, 0.55)',
    };
  }
  return {
    code: 'SYS-READY',
    label: 'CHANNEL OPEN',
    dotClass: 'bg-sky-400 shadow-[0_0_10px_#38bdf8]',
    coreClass: 'bg-sky-400',
    textClass: 'text-(--ink-muted)',
    lineColor: 'rgba(56, 189, 248, 0.42)',
  };
});

const formattedReceiptTime = computed(() => {
  if (!submittedAt.value) return '';
  try {
    return new Date(submittedAt.value).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return submittedAt.value;
  }
});

function triggerSuccessGlow() {
  if (glowTimer) clearTimeout(glowTimer);
  successGlow.value = true;
  glowTimer = setTimeout(() => {
    successGlow.value = false;
    glowTimer = null;
  }, SUCCESS_GLOW_MS);
}

function applyPreset(preset: string) {
  form.subject = preset;
  fieldErrors.subject = undefined;
}

async function copyEmailAddress() {
  if (!props.contactEmail || typeof navigator === 'undefined') return;
  try {
    await navigator.clipboard.writeText(props.contactEmail);
    copiedEmail.value = true;
    toast.success('Copied to clipboard', props.contactEmail);
    if (copyTimer) clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      copiedEmail.value = false;
      copyTimer = null;
    }, 2000);
  } catch {
    toast.error('Copy failed', 'Please copy the address manually.');
  }
}

function clearErrors() {
  fieldErrors.senderName = undefined;
  fieldErrors.senderEmail = undefined;
  fieldErrors.subject = undefined;
  fieldErrors.message = undefined;
  submitError.value = null;
}

function resetForm() {
  form.senderName = '';
  form.senderEmail = '';
  form.subject = '';
  form.message = '';
  clearErrors();
  submittedAt.value = null;
  if (glowTimer) clearTimeout(glowTimer);
  successGlow.value = false;
}

async function handleSubmit() {
  if (submitting.value) return;
  clearErrors();

  const parsed = CreateContactBodySchema.safeParse({
    senderName: form.senderName,
    senderEmail: form.senderEmail,
    subject: form.subject,
    message: form.message,
  });

  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as ContactField | undefined;
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return;
  }

  submitting.value = true;
  try {
    const result = await submitPublicContact(parsed.data);
    submittedAt.value = result.createdAt;
    triggerSuccessGlow();
    toast.success('Message sent', 'Thanks for reaching out — your note is now in the inbox.');
  } catch (err) {
    if (err instanceof ApiClientError) {
      if (err.code === 'VALIDATION_ERROR' && Array.isArray(err.details)) {
        for (const item of err.details as Array<{ path?: string; message?: string }>) {
          const key = item.path as ContactField | undefined;
          if (key && item.message && !fieldErrors[key]) {
            fieldErrors[key] = item.message;
          }
        }
      }
      submitError.value = err.message;
      toast.error(err.code === 'RATE_LIMITED' ? 'Slow down a moment' : 'Unable to send', err.message);
    } else {
      submitError.value = 'Unable to send your message right now. Please try again shortly.';
      toast.fromError(err, 'Unable to send');
    }
  } finally {
    submitting.value = false;
  }
}

const inputBaseClass =
  'w-full rounded-lg border border-(--glass-border) bg-(--surface-subtle)/70 px-3.5 py-2.5 text-sm text-(--ink-primary) placeholder:text-(--ink-muted)/75 transition-all duration-200 focus:border-(--accent-primary)/70 focus:bg-(--glass-bg-strong) focus:outline-none focus:shadow-[0_0_24px_-8px_var(--accent-glow)]';
</script>

<template>
  <UiSectionFrame id="contact" fullscreen fit-footer>
    <UiSectionHeader
      eyebrow="06 // Connect"
      title="Get in Touch"
      subtitle="Interested in collaborating or discussing engineering roles? Send a direct message below."
      style-variant="hud-split"
    />

    <div data-reveal class="relative">
      <!-- Outer Subtle Tech Frame Lines -->
      <div
        aria-hidden="true"
        class="pointer-events-none absolute -inset-x-3 -top-2 hidden items-center justify-between opacity-50 lg:flex"
      >
        <div class="flex items-center gap-1.5 font-mono text-[9px] tracking-[0.25em] text-(--ink-muted)">
          <span class="text-(--accent-primary)">+</span>
          <span>SEC.06 // COMMS_ARRAY</span>
        </div>
        <div class="mx-4 h-px flex-1 bg-gradient-to-r from-sky-400/35 via-sky-400/10 to-sky-400/35" />
        <div class="flex items-center gap-1.5 font-mono text-[9px] tracking-[0.25em] text-(--ink-muted)">
          <span>PORT_443</span>
          <span class="text-(--accent-primary)">+</span>
        </div>
      </div>

      <UiHoloConsole :state="consoleState" aria-label="Holographic contact console">
        <!-- LEFT: Interactive Contact Form Console -->
        <template #left>
          <div class="contact-form-panel relative flex flex-col gap-5 overflow-hidden p-6 sm:p-8 lg:p-10">
            <!-- Subtle Tech Micro-Grid Overlay -->
            <div aria-hidden="true" class="tech-grid-overlay pointer-events-none absolute inset-0" />

            <!-- Animated Laser Scanline -->
            <div
              aria-hidden="true"
              class="hud-scanline pointer-events-none absolute inset-x-0 top-0 h-20"
              :class="submitting ? 'hud-scanline--fast' : ''"
            />

            <!-- Corner Registration Crosshairs -->
            <span aria-hidden="true" class="hud-corner-tl pointer-events-none" />
            <span aria-hidden="true" class="hud-corner-bl pointer-events-none" />

            <!-- HUD Telemetry Header + Angled Circuit Line -->
            <header class="relative z-10 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <div class="flex items-center gap-2.5">
                  <div class="contact-emblem flex items-center gap-2">
                    <span class="font-mono text-[10px] font-black tracking-[0.26em] text-(--accent-primary)">
                      TARA
                    </span>
                    <span class="h-3 w-px bg-sky-400/45" />
                    <span class="font-mono text-[9.5px] font-semibold tracking-[0.18em] text-(--ink-secondary)">
                      UPLINK
                    </span>
                  </div>
                  <span class="hidden font-mono text-[9px] tracking-[0.2em] text-(--ink-muted) sm:inline">
                    // {{ hudStatus.code }}
                  </span>
                </div>

                <div class="flex items-center gap-2 rounded-full border border-(--glass-border) bg-(--surface-subtle)/60 px-2.5 py-1">
                  <span class="relative flex h-2 w-2 items-center justify-center">
                    <span
                      class="absolute inline-flex h-full w-full rounded-full opacity-75"
                      :class="hudStatus.dotClass"
                    />
                    <span
                      class="relative inline-flex h-1.5 w-1.5 rounded-full"
                      :class="hudStatus.coreClass"
                    />
                  </span>
                  <span
                    class="font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] transition-colors"
                    :class="hudStatus.textClass"
                    role="status"
                  >
                    {{ hudStatus.label }}
                  </span>
                </div>
              </div>

              <!-- Angled HUD Divider Line -->
              <svg
                aria-hidden="true"
                class="h-2.5 w-full overflow-visible"
                viewBox="0 0 600 10"
                preserveAspectRatio="none"
              >
                <path
                  d="M0 2 H140 L152 8 H465 L475 2 H600"
                  fill="none"
                  :stroke="hudStatus.lineColor"
                  stroke-width="1"
                  vector-effect="non-scaling-stroke"
                />
                <rect x="0" y="0.5" width="28" height="3" fill="currentColor" class="text-(--accent-primary)/60" />
              </svg>
            </header>

            <!-- TRANSMISSION VERIFIED STATE -->
            <div
              v-if="submittedAt"
              class="relative z-10 my-auto flex flex-1 flex-col items-start justify-center gap-5 rounded-2xl border border-emerald-400/30 bg-emerald-500/[0.06] p-6"
            >
              <div class="flex w-full items-center justify-between border-b border-emerald-400/20 pb-3">
                <div class="flex items-center gap-2.5">
                  <div class="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-500/15 text-emerald-500 shadow-[0_0_20px_rgba(52,211,153,0.25)]">
                    <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                  </div>
                  <div>
                    <p class="font-mono text-[10px] font-bold tracking-[0.2em] text-emerald-500 uppercase">
                      TRANSMISSION VERIFIED
                    </p>
                    <p class="font-display text-base font-bold text-(--ink-primary)">
                      Packet Delivered to Inbox
                    </p>
                  </div>
                </div>
                <span v-if="formattedReceiptTime" class="font-mono text-[10px] text-(--ink-muted)">
                  {{ formattedReceiptTime }}
                </span>
              </div>

              <p class="text-sm leading-relaxed text-(--ink-secondary)">
                Thank you, <span class="font-semibold text-(--ink-primary)">{{ form.senderName }}</span>. Your payload has been routed directly to my workspace. Expect a reply at
                <span class="font-mono text-xs text-(--accent-primary)">{{ form.senderEmail }}</span>.
              </p>

              <div class="flex items-center gap-3 pt-1">
                <UiCrystalButton variant="crystal" size="sm" @click="resetForm">
                  Initialize New Packet
                </UiCrystalButton>
              </div>
            </div>

            <!-- CONTACT FORM -->
            <form v-else class="relative z-10 space-y-4" novalidate @submit.prevent="handleSubmit">
              <div class="grid gap-4 sm:grid-cols-2">
                <!-- Field 01: Name -->
                <label class="hud-field group block space-y-1.5">
                  <span class="flex items-center justify-between font-mono text-[10px] font-semibold tracking-wider text-(--ink-secondary) uppercase">
                    <span class="flex items-center gap-1.5">
                      <span class="text-(--accent-primary)">01</span>
                      <span>Your Name *</span>
                    </span>
                    <span class="text-[9px] text-(--ink-muted)/70">STR</span>
                  </span>
                  <div class="relative">
                    <input
                      v-model="form.senderName"
                      type="text"
                      name="senderName"
                      autocomplete="name"
                      placeholder="Jane Recruiter"
                      :class="[inputBaseClass, fieldErrors.senderName ? 'border-rose-500/70!' : '']"
                      @input="fieldErrors.senderName = undefined"
                    >
                    <span aria-hidden="true" class="hud-field-beam" />
                  </div>
                  <p v-if="fieldErrors.senderName" class="font-mono text-[11px] text-rose-500">
                    ! {{ fieldErrors.senderName }}
                  </p>
                </label>

                <!-- Field 02: Email -->
                <label class="hud-field group block space-y-1.5">
                  <span class="flex items-center justify-between font-mono text-[10px] font-semibold tracking-wider text-(--ink-secondary) uppercase">
                    <span class="flex items-center gap-1.5">
                      <span class="text-(--accent-primary)">02</span>
                      <span>Email Address *</span>
                    </span>
                    <span class="text-[9px] text-(--ink-muted)/70">ADDR</span>
                  </span>
                  <div class="relative">
                    <input
                      v-model="form.senderEmail"
                      type="email"
                      name="senderEmail"
                      autocomplete="email"
                      placeholder="jane@company.com"
                      :class="[inputBaseClass, fieldErrors.senderEmail ? 'border-rose-500/70!' : '']"
                      @input="fieldErrors.senderEmail = undefined"
                    >
                    <span aria-hidden="true" class="hud-field-beam" />
                  </div>
                  <p v-if="fieldErrors.senderEmail" class="font-mono text-[11px] text-rose-500">
                    ! {{ fieldErrors.senderEmail }}
                  </p>
                </label>
              </div>

              <!-- Field 03: Subject + Quick Presets -->
              <div class="space-y-1.5">
                <label class="hud-field group block space-y-1.5">
                  <span class="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] font-semibold tracking-wider text-(--ink-secondary) uppercase">
                    <span class="flex items-center gap-1.5">
                      <span class="text-(--accent-primary)">03</span>
                      <span>Subject *</span>
                    </span>
                    <span class="flex flex-wrap items-center gap-1">
                      <button
                        v-for="preset in subjectPresets"
                        :key="preset"
                        type="button"
                        class="rounded border border-(--glass-border) bg-(--surface-subtle)/60 px-1.5 py-0.5 font-mono text-[9px] tracking-normal text-(--ink-muted) normal-case transition-colors hover:border-(--accent-primary)/50 hover:text-(--accent-primary)"
                        @click="applyPreset(preset)"
                      >
                        + {{ preset }}
                      </button>
                    </span>
                  </span>
                  <div class="relative">
                    <input
                      v-model="form.subject"
                      type="text"
                      name="subject"
                      placeholder="Senior Full-stack Engineer Opportunity"
                      :class="[inputBaseClass, fieldErrors.subject ? 'border-rose-500/70!' : '']"
                      @input="fieldErrors.subject = undefined"
                    >
                    <span aria-hidden="true" class="hud-field-beam" />
                  </div>
                </label>
                <p v-if="fieldErrors.subject" class="font-mono text-[11px] text-rose-500">
                  ! {{ fieldErrors.subject }}
                </p>
              </div>

              <!-- Field 04: Message -->
              <label class="hud-field group block space-y-1.5">
                <span class="flex items-center justify-between font-mono text-[10px] font-semibold tracking-wider text-(--ink-secondary) uppercase">
                  <span class="flex items-center gap-1.5">
                    <span class="text-(--accent-primary)">04</span>
                    <span>Message Payload *</span>
                  </span>
                  <span class="font-mono text-[9px] text-(--ink-muted)">
                    {{ form.message.length }} CHARS
                  </span>
                </span>
                <div class="relative">
                  <textarea
                    v-model="form.message"
                    name="message"
                    rows="4"
                    placeholder="Tell me a bit about the role, project, or timeline..."
                    :class="[inputBaseClass, 'resize-y', fieldErrors.message ? 'border-rose-500/70!' : '']"
                    @input="fieldErrors.message = undefined"
                  />
                  <span aria-hidden="true" class="hud-field-beam" />
                </div>
                <p v-if="fieldErrors.message" class="font-mono text-[11px] text-rose-500">
                  ! {{ fieldErrors.message }}
                </p>
              </label>

              <p
                v-if="submitError"
                role="alert"
                class="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 font-mono text-xs text-rose-500"
              >
                [ERR] {{ submitError }}
              </p>

              <!-- Footer Action Bar with Tech Separator -->
              <div class="space-y-3 pt-1">
                <div aria-hidden="true" class="flex items-center gap-2">
                  <span class="h-1 w-1 rotate-45 bg-sky-400/60" />
                  <div class="h-px flex-1 bg-gradient-to-r from-sky-400/35 via-(--glass-border) to-transparent" />
                </div>

                <div class="flex flex-wrap items-center justify-between gap-3">
                  <span class="flex items-center gap-1.5 font-mono text-[10px] tracking-wide text-(--ink-muted)">
                    <span class="inline-block h-1.5 w-1.5 rounded-xs border border-sky-400/60 bg-sky-400/20" />
                    Rate-limited · Direct owner relay
                  </span>
                  <UiCrystalButton type="submit" variant="primary" size="md" :loading="submitting">
                    {{ submitting ? 'Transmitting...' : 'Transmit Message →' }}
                  </UiCrystalButton>
                </div>
              </div>
            </form>
          </div>
        </template>

        <!-- RIGHT: Telemetry Schematic & Direct Channel -->
        <template #right>
          <div class="contact-info-panel relative flex flex-col justify-between gap-6 overflow-hidden border-t border-white/30 p-6 sm:p-8 lg:border-t-0 lg:border-l lg:p-10 dark:border-sky-300/15">
            <!-- Vertical Data-Bus Spine (Desktop Connector Line) -->
            <div
              aria-hidden="true"
              class="pointer-events-none absolute inset-y-6 left-0 hidden w-3 -translate-x-1/2 flex-col items-center justify-between lg:flex"
            >
              <span class="h-2 w-2 rotate-45 border border-sky-400/70 bg-(--glass-bg-strong)" />
              <div class="relative my-1 w-px flex-1 overflow-hidden bg-sky-400/25">
                <span class="data-bus-pulse absolute inset-x-0 h-12 bg-gradient-to-b from-transparent via-sky-400 to-transparent" />
              </div>
              <span class="rounded-xs border border-sky-400/50 bg-sky-400/15 px-1 py-0.5 font-mono text-[7px] text-sky-400">
                IO
              </span>
              <div class="relative my-1 w-px flex-1 overflow-hidden bg-sky-400/25">
                <span class="data-bus-pulse data-bus-pulse--delayed absolute inset-x-0 h-12 bg-gradient-to-b from-transparent via-sky-400 to-transparent" />
              </div>
              <span class="h-2 w-2 rotate-45 border border-sky-400/70 bg-(--glass-bg-strong)" />
            </div>

            <!-- Corner Registration Crosshairs -->
            <span aria-hidden="true" class="hud-corner-tr pointer-events-none" />
            <span aria-hidden="true" class="hud-corner-br pointer-events-none" />

            <div class="relative z-10 space-y-5">
              <!-- Top Node Tag -->
              <div class="flex items-center justify-between gap-2">
                <div class="inline-flex items-center gap-2 rounded-full border border-(--glass-border-accent) bg-(--accent-primary)/10 px-3 py-1">
                  <span class="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                  <span class="font-mono text-[10px] font-semibold tracking-wider text-(--accent-primary) uppercase">
                    Direct Inbox Node
                  </span>
                </div>
                <span class="font-mono text-[9px] tracking-[0.2em] text-(--ink-muted)">
                  NODE // 01
                </span>
              </div>

              <div class="space-y-2">
                <p class="font-display text-xl font-bold leading-snug text-(--ink-primary)">
                  Let's build something resilient together
                </p>
                <p class="text-sm leading-relaxed text-(--ink-secondary)">
                  Messages submitted here go straight into my private workspace with instant email alerts — no middleman, no lost threads.
                </p>
              </div>

              <!-- SVG Signal Routing Circuit Diagram -->
              <div
                aria-hidden="true"
                class="rounded-xl border border-(--glass-border) bg-(--surface-subtle)/45 px-3.5 py-3"
              >
                <div class="mb-2 flex items-center justify-between font-mono text-[9px] tracking-[0.18em] text-(--ink-muted) uppercase">
                  <span>Signal Topology</span>
                  <span class="text-(--accent-primary)">E2E // ACTIVE</span>
                </div>
                <svg class="h-10 w-full" viewBox="0 0 320 40" fill="none">
                  <!-- Circuit Base Trace -->
                  <path
                    d="M18 20 H96 L108 10 H212 L224 20 H302"
                    stroke="rgba(56, 189, 248, 0.25)"
                    stroke-width="1.25"
                  />
                  <!-- Animated Data Flow Trace -->
                  <path
                    d="M18 20 H96 L108 10 H212 L224 20 H302"
                    stroke="rgba(56, 189, 248, 0.85)"
                    stroke-width="1.5"
                    stroke-dasharray="18 46"
                    class="circuit-flow-line"
                  />
                  <!-- Lower Parallel Ground Line -->
                  <path
                    d="M52 28 H268"
                    stroke="rgba(148, 163, 184, 0.22)"
                    stroke-width="1"
                    stroke-dasharray="3 3"
                  />
                  <!-- Node 1: Client -->
                  <circle cx="18" cy="20" r="4.5" fill="rgba(56, 189, 248, 0.2)" stroke="#38bdf8" stroke-width="1.5" />
                  <text x="18" y="36" text-anchor="middle" fill="currentColor" class="fill-(--ink-muted) font-mono text-[7.5px]">
                    CLIENT
                  </text>
                  <!-- Node 2: Relay Guard -->
                  <rect x="148" y="5" width="24" height="10" rx="2" fill="rgba(56, 189, 248, 0.16)" stroke="#38bdf8" stroke-width="1.2" />
                  <text x="160" y="27" text-anchor="middle" fill="currentColor" class="fill-(--ink-muted) font-mono text-[7.5px]">
                    RELAY_GUARD
                  </text>
                  <!-- Node 3: Inbox -->
                  <circle cx="302" cy="20" r="4.5" fill="rgba(52, 211, 153, 0.22)" stroke="#34d399" stroke-width="1.5" />
                  <text x="302" y="36" text-anchor="middle" fill="currentColor" class="fill-(--ink-muted) font-mono text-[7.5px]">
                    INBOX
                  </text>
                </svg>
              </div>

              <!-- Telemetry Spec Grid -->
              <div class="grid grid-cols-2 gap-2">
                <div class="rounded-lg border border-(--glass-border) bg-(--surface-subtle)/40 px-3 py-2">
                  <p class="font-mono text-[9px] tracking-wider text-(--ink-muted) uppercase">
                    Response SLA
                  </p>
                  <p class="mt-0.5 font-mono text-xs font-semibold text-(--ink-primary)">
                    &lt; 24 Hours
                  </p>
                </div>
                <div class="rounded-lg border border-(--glass-border) bg-(--surface-subtle)/40 px-3 py-2">
                  <p class="font-mono text-[9px] tracking-wider text-(--ink-muted) uppercase">
                    Availability
                  </p>
                  <p class="mt-0.5 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-300">
                    Open to Roles
                  </p>
                </div>
              </div>

              <!-- Direct Email Card with Copy Button -->
              <div
                v-if="contactEmail"
                class="relative rounded-xl border border-(--glass-border) bg-(--surface-subtle)/65 p-3.5 transition-colors hover:border-(--accent-primary)/40"
              >
                <div class="flex items-center justify-between gap-2">
                  <p class="font-mono text-[9.5px] tracking-wider text-(--ink-muted) uppercase">
                    Direct Mail Endpoint
                  </p>
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 rounded-md border border-(--glass-border) bg-(--glass-bg-strong)/70 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-(--ink-secondary) transition-all hover:border-(--accent-primary)/60 hover:text-(--accent-primary)"
                    @click="copyEmailAddress"
                  >
                    <span>{{ copiedEmail ? 'COPIED ✓' : 'COPY' }}</span>
                  </button>
                </div>
                <a
                  :href="`mailto:${contactEmail}`"
                  class="mt-1.5 inline-flex items-center gap-1.5 font-mono text-xs text-(--accent-primary) underline decoration-sky-400/40 underline-offset-4 transition-opacity hover:opacity-80"
                >
                  {{ contactEmail }}
                  <span aria-hidden="true">↗</span>
                </a>
              </div>
            </div>

            <!-- Bottom Actions -->
            <div class="relative z-10 space-y-3 pt-1">
              <div aria-hidden="true" class="flex items-center gap-2">
                <div class="h-px flex-1 bg-gradient-to-r from-transparent via-(--glass-border) to-sky-400/35" />
                <span class="h-1 w-1 rotate-45 bg-sky-400/60" />
              </div>

              <div class="flex flex-wrap items-center gap-2.5">
                <UiCrystalButton
                  v-if="contactEmail"
                  :href="`mailto:${contactEmail}`"
                  variant="glass"
                  size="sm"
                >
                  Open Mail App ↗
                </UiCrystalButton>
                <UiCrystalButton href="#about" variant="glass" size="sm">
                  Back to Top ↑
                </UiCrystalButton>
              </div>
            </div>
          </div>
        </template>
      </UiHoloConsole>
    </div>
  </UiSectionFrame>
</template>

<style scoped>
.contact-form-panel {
  background: linear-gradient(
    155deg,
    rgba(255, 255, 255, 0.24) 0%,
    rgba(224, 242, 254, 0.08) 50%,
    rgba(255, 255, 255, 0.18) 100%
  );
  backdrop-filter: blur(18px) saturate(145%);
  -webkit-backdrop-filter: blur(18px) saturate(145%);
}

.contact-info-panel {
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.13) 0%, rgba(224, 242, 254, 0.04) 100%);
}

.contact-emblem {
  padding: 4px 10px;
  border-radius: 9999px;
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(56, 189, 248, 0.35);
  box-shadow: 0 0 16px rgba(56, 189, 248, 0.15);
}

/* Micro Tech Grid */
.tech-grid-overlay {
  background-image:
    linear-gradient(to right, rgba(56, 189, 248, 0.06) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(56, 189, 248, 0.06) 1px, transparent 1px);
  background-size: 24px 24px;
  mask-image: radial-gradient(ellipse 85% 75% at 50% 45%, black 35%, transparent 100%);
  -webkit-mask-image: radial-gradient(ellipse 85% 75% at 50% 45%, black 35%, transparent 100%);
}

/* Laser Scanline */
.hud-scanline {
  background: linear-gradient(
    180deg,
    transparent 0%,
    rgba(56, 189, 248, 0.06) 85%,
    rgba(56, 189, 248, 0.22) 100%
  );
  border-bottom: 1px solid rgba(56, 189, 248, 0.18);
  animation: hudScan 7s linear infinite;
}

.hud-scanline--fast {
  animation-duration: 1.8s;
  border-bottom-color: rgba(251, 191, 36, 0.35);
}

/* Focus Laser Beam under Inputs */
.hud-field-beam {
  position: absolute;
  left: 12%;
  right: 12%;
  bottom: 0;
  height: 1.5px;
  background: linear-gradient(90deg, transparent, #38bdf8, transparent);
  transform: scaleX(0);
  opacity: 0;
  transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.22s ease;
  pointer-events: none;
}

.hud-field:focus-within .hud-field-beam {
  transform: scaleX(1);
  opacity: 1;
}

/* Corner HUD Brackets */
.hud-corner-tl,
.hud-corner-tr,
.hud-corner-bl,
.hud-corner-br {
  position: absolute;
  width: 10px;
  height: 10px;
  border-color: rgba(56, 189, 248, 0.45);
}

.hud-corner-tl {
  top: 10px;
  left: 10px;
  border-top: 1.5px solid;
  border-left: 1.5px solid;
}

.hud-corner-tr {
  top: 10px;
  right: 10px;
  border-top: 1.5px solid;
  border-right: 1.5px solid;
}

.hud-corner-bl {
  bottom: 10px;
  left: 10px;
  border-bottom: 1.5px solid;
  border-left: 1.5px solid;
}

.hud-corner-br {
  bottom: 10px;
  right: 10px;
  border-bottom: 1.5px solid;
  border-right: 1.5px solid;
}

/* Animated Circuit Signal Flow */
.circuit-flow-line {
  animation: circuitDash 2.6s linear infinite;
}

.data-bus-pulse {
  animation: busPulse 3.2s ease-in-out infinite;
}

.data-bus-pulse--delayed {
  animation-delay: 1.6s;
}

@keyframes hudScan {
  0% {
    transform: translateY(-100%);
    opacity: 0;
  }
  12% {
    opacity: 1;
  }
  88% {
    opacity: 1;
  }
  100% {
    transform: translateY(520%);
    opacity: 0;
  }
}

@keyframes circuitDash {
  to {
    stroke-dashoffset: -128;
  }
}

@keyframes busPulse {
  0% {
    transform: translateY(-100%);
    opacity: 0;
  }
  30% {
    opacity: 1;
  }
  70% {
    opacity: 1;
  }
  100% {
    transform: translateY(320%);
    opacity: 0;
  }
}
</style>

<style>
html.dark .contact-form-panel {
  background:
    radial-gradient(90% 55% at 15% 105%, rgba(56, 189, 248, 0.18), transparent 70%),
    linear-gradient(180deg, rgba(2, 6, 18, 0.68) 0%, rgba(6, 15, 34, 0.46) 52%, rgba(16, 48, 82, 0.32) 100%);
}

html.dark .contact-info-panel {
  background:
    radial-gradient(80% 50% at 85% 0%, rgba(56, 189, 248, 0.12), transparent 65%),
    linear-gradient(180deg, rgba(2, 6, 18, 0.44) 0%, rgba(8, 20, 40, 0.22) 100%);
}
</style>