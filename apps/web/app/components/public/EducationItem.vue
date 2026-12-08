<script setup lang="ts">
import type { EducationDto } from '@tara/contracts';
import { formatDateRange, formatDuration, getInitials } from '~/utils/format';

/**
 * One education entry rendered as a holographic academic credential card
 * (seal, institution, degree and period). Highlights are shown by the surrounding display case.
 */
const props = defineProps<{
  item: EducationDto;
  index: number;
}>();

const sequenceLabel = computed(() => String(props.index + 1).padStart(2, '0'));
const credentialId = computed(() => `CRED-${sequenceLabel.value}`);
const periodLabel = computed(() =>
  formatDateRange(props.item.startDate, props.item.endDate, props.item.isCurrent),
);
const durationLabel = computed(() =>
  props.item.isCurrent
    ? 'Ongoing'
    : formatDuration(props.item.startDate, props.item.endDate, props.item.isCurrent),
);
const initials = computed(() => getInitials(props.item.institution));

// Fixed ring copy keeps the seal text length predictable regardless of institution name.
const sealText = computed(() =>
  props.item.isCurrent
    ? 'IN PROGRESS • ENROLLED • IN PROGRESS • ENROLLED • '
    : 'ACADEMIC CREDENTIAL • VERIFIED • ACADEMIC CREDENTIAL • VERIFIED • ',
);
const sealPathId = computed(() => `edu-seal-${props.item.id}`);

// A broken R2 URL falls back to the monogram instead of a broken-image icon.
const logoFailed = ref(false);
watch(
  () => props.item.logo?.publicUrl,
  () => {
    logoFailed.value = false;
  },
);
const logoUrl = computed(() => (logoFailed.value ? null : (props.item.logo?.publicUrl ?? null)));
</script>

<template>
  <article class="edu-cred group relative" :aria-label="`${item.degree}, ${item.institution}`">
    <div
      class="edu-cred__face relative flex flex-col overflow-hidden rounded-3xl border bg-(--glass-bg) p-5 shadow-(--glass-shadow) backdrop-blur-xl transition-colors duration-300 group-hover:border-(--glass-border-accent) sm:p-6 lg:p-7"
      :class="item.isCurrent ? 'border-(--glass-border-accent)' : 'border-(--glass-border)'"
    >
      <!-- Security guilloche pattern + hover foil sweep -->
      <div aria-hidden="true" class="edu-cred__guilloche pointer-events-none absolute inset-0 -z-10" />
      <div aria-hidden="true" class="edu-cred__sweep pointer-events-none absolute inset-0 -z-10" />

      <!-- Header row -->
      <div
        class="relative flex items-center justify-between gap-3 font-mono text-[10px] uppercase tracking-[0.22em] text-(--ink-muted)"
      >
        <span>Academic Credential</span>
        <span class="text-(--accent-primary)">{{ credentialId }}</span>
      </div>

      <!-- Seal + identity -->
      <div class="relative mt-5 flex flex-1 items-center gap-5 sm:gap-6">
        <div class="relative size-24 shrink-0 sm:size-28 lg:size-32">
          <!-- Rotating text ring -->
          <svg
            aria-hidden="true"
            viewBox="0 0 120 120"
            class="absolute inset-0 h-full w-full text-(--accent-primary)"
            :class="item.isCurrent ? 'edu-cred__ring--spin' : ''"
          >
            <defs>
              <path
                :id="sealPathId"
                d="M60,60 m-50,0 a50,50 0 1,1 100,0 a50,50 0 1,1 -100,0"
                fill="none"
              />
            </defs>
            <circle
              cx="60"
              cy="60"
              r="57"
              fill="none"
              stroke="currentColor"
              stroke-opacity="0.35"
              stroke-width="1"
              :stroke-dasharray="item.isCurrent ? '3 4' : undefined"
            />
            <text
              fill="currentColor"
              fill-opacity="0.75"
              font-size="7.5"
              font-family="ui-monospace, SFMono-Regular, Menlo, monospace"
              font-weight="600"
            >
              <textPath :href="`#${sealPathId}`" textLength="312" lengthAdjust="spacing">
                {{ sealText }}
              </textPath>
            </text>
            <circle
              cx="60"
              cy="60"
              r="42"
              fill="none"
              stroke="currentColor"
              stroke-opacity="0.25"
              stroke-width="1"
            />
          </svg>

          <!-- Logo plate: always light so full-colour crests stay legible in dark mode -->
          <div
            class="absolute inset-[18%] flex items-center justify-center overflow-hidden rounded-full bg-white ring-1 ring-(--glass-border) shadow-[0_8px_24px_-10px_var(--accent-glow)] transition-shadow duration-300 group-hover:shadow-[0_10px_32px_-8px_var(--accent-glow)]"
          >
            <img
              v-if="logoUrl"
              :src="logoUrl"
              :alt="`${item.institution} logo`"
              loading="lazy"
              decoding="async"
              class="h-full w-full object-contain p-2"
              @error="logoFailed = true"
            />
            <span
              v-else
              aria-hidden="true"
              class="font-display text-lg font-bold tracking-tight text-[#0F1B2D]/70 sm:text-xl"
            >
              {{ initials }}
            </span>
          </div>

          <!-- Live indicator for ongoing studies -->
          <span
            v-if="item.isCurrent"
            class="absolute right-[12%] top-[12%] flex h-3.5 w-3.5"
            aria-hidden="true"
          >
            <span
              class="absolute inline-flex h-full w-full animate-ping rounded-full bg-(--status-success) opacity-70"
            />
            <span
              class="relative inline-flex h-3.5 w-3.5 rounded-full border-2 border-white bg-(--status-success)"
            />
          </span>
        </div>

        <div class="min-w-0">
          <h3
            class="font-display text-lg font-bold leading-snug text-(--ink-primary) transition-colors duration-200 group-hover:text-(--accent-primary) sm:text-xl lg:text-2xl"
          >
            {{ item.institution }}
          </h3>
          <p class="mt-1.5 text-sm font-semibold text-(--accent-primary)">{{ item.degree }}</p>
          <p v-if="item.fieldOfStudy" class="mt-0.5 text-sm text-(--ink-secondary)">
            {{ item.fieldOfStudy }}
          </p>
        </div>
      </div>

      <!-- Holographic foil strip -->
      <div aria-hidden="true" class="edu-cred__foil relative mt-5 h-1.5 rounded-full" />

      <!-- Footer: period, duration, status -->
      <div class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-[11px]">
        <span
          class="rounded-full border px-3 py-0.5 font-medium tracking-wide"
          :class="
            item.isCurrent
              ? 'border-(--glass-border-accent) bg-(--glass-bg-strong) text-(--accent-primary)'
              : 'border-(--glass-border) bg-(--glass-bg-strong) text-(--ink-primary)'
          "
        >
          {{ periodLabel }}
        </span>
        <span v-if="durationLabel" class="text-(--ink-muted)">{{ durationLabel }}</span>
        <span
          v-if="item.isCurrent"
          class="rounded-md border border-(--status-success)/40 bg-(--status-success)/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-(--status-success)"
        >
          In progress
        </span>
      </div>
    </div>
  </article>
</template>

<style scoped>
/* Fine concentric "security print" pattern, anchored behind the seal. */
.edu-cred__guilloche {
  background-image: repeating-radial-gradient(
    circle at 18% 50%,
    transparent 0 9px,
    color-mix(in srgb, var(--accent-primary) 7%, transparent) 9px 10px
  );
  mask-image: radial-gradient(ellipse at 18% 50%, #000 0%, transparent 70%);
}

/* Iridescent foil band. Drifts on hover. */
.edu-cred__foil {
  background: linear-gradient(
    100deg,
    var(--accent-primary),
    var(--accent-secondary),
    var(--accent-tertiary),
    #f0abfc,
    var(--accent-primary)
  );
  background-size: 250% 100%;
  opacity: 0.75;
  transition:
    background-position 1.2s ease,
    opacity 0.3s ease;
}

.edu-cred:hover .edu-cred__foil {
  background-position: 100% 0;
  opacity: 1;
}

/* Diagonal light sweep across the front face on hover. */
.edu-cred__sweep {
  background: linear-gradient(
    115deg,
    transparent 35%,
    color-mix(in srgb, var(--accent-tertiary) 14%, transparent) 45%,
    rgba(255, 255, 255, 0.18) 50%,
    color-mix(in srgb, var(--accent-secondary) 14%, transparent) 55%,
    transparent 65%
  );
  background-size: 300% 100%;
  background-position: 100% 0;
  transition: background-position 0.9s ease;
}

.edu-cred:hover .edu-cred__sweep {
  background-position: 0 0;
}

.edu-cred__ring--spin {
  animation: edu-seal-spin 24s linear infinite;
}

@keyframes edu-seal-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .edu-cred__ring--spin {
    animation: none;
  }
}
</style>
