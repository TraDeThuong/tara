<script setup lang="ts">
import type { JdProcessingStatus, JobDescriptionDto } from '@tara/contracts';
import { formatDateTime } from '~/utils/format';

const props = defineProps<{
  jd: JobDescriptionDto;
  busy?: boolean;
}>();

const emit = defineEmits<{
  delete: [];
}>();

function statusConfig(status: JdProcessingStatus) {
  switch (status) {
    case 'READY':
      return {
        color: 'success' as const,
        dotClass: 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]',
        pulse: false,
        accentBar: 'from-emerald-500/80 via-emerald-400/30 to-transparent',
      };
    case 'NEEDS_REVIEW':
      return {
        color: 'warning' as const,
        dotClass: 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.6)]',
        pulse: true,
        accentBar: 'from-amber-500/80 via-amber-400/30 to-transparent',
      };
    case 'FAILED':
      return {
        color: 'error' as const,
        dotClass: 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.6)]',
        pulse: false,
        accentBar: 'from-rose-500/80 via-rose-400/30 to-transparent',
      };
    default:
      return {
        color: 'neutral' as const,
        dotClass: 'bg-(--ink-muted)',
        pulse: true,
        accentBar: 'from-(--ink-muted)/50 via-(--ink-muted)/15 to-transparent',
      };
  }
}

function sourceIcon(sourceType?: string) {
  const type = sourceType?.toUpperCase() || '';
  if (type.includes('PDF')) return 'i-lucide-file-type-2';
  if (type.includes('URL') || type.includes('WEB') || type.includes('LINK')) return 'i-lucide-globe';
  if (type.includes('DOC')) return 'i-lucide-file-text';
  return 'i-lucide-terminal';
}

const statusMeta = computed(() => statusConfig(props.jd.processingStatus));

const warningsCount = computed(() => {
  const warnings = props.jd.extractionMetaJson?.warnings;
  return Array.isArray(warnings) ? warnings.length : 0;
});
</script>

<template>
  <div
    class="group relative overflow-hidden rounded-2xl border border-(--ink-muted)/15 bg-(--surface-subtle)/25 p-4 backdrop-blur-md transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-(--ink-primary)/25 hover:bg-(--surface-subtle)/70 hover:shadow-[0_12px_32px_-12px_rgba(0,0,0,0.18)]"
  >
    <!-- Tech Ambient Glow & Status Edge Bar -->
    <div
      class="pointer-events-none absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b opacity-60 transition-opacity duration-300 group-hover:opacity-100"
      :class="statusMeta.accentBar"
    />
    <div
      class="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full bg-(--ink-primary)/[0.03] blur-2xl transition-all duration-500 group-hover:scale-150 group-hover:bg-(--ink-primary)/[0.07]"
    />

    <div class="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <!-- Left: Document Node Icon + Main Content -->
      <NuxtLink
        :to="`/admin/career-ai/jds/${jd.id}`"
        class="flex min-w-0 flex-1 items-start gap-3.5 focus:outline-none"
      >
        <!-- Tech File Avatar -->
        <div
          class="relative mt-0.5 hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-(--ink-muted)/15 bg-(--surface-subtle)/80 text-(--ink-secondary) shadow-inner transition-all duration-300 group-hover:scale-105 group-hover:border-(--ink-primary)/25 group-hover:text-(--ink-primary) sm:flex"
        >
          <UIcon :name="sourceIcon(jd.sourceType)" class="h-4.5 w-4.5" />
          <span
            class="absolute -bottom-0.5 -right-0.5 flex h-2.5 w-2.5"
          >
            <span
              v-if="statusMeta.pulse"
              class="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
              :class="statusMeta.dotClass"
            />
            <span
              class="relative inline-flex h-2.5 w-2.5 rounded-full ring-2 ring-(--surface-subtle)"
              :class="statusMeta.dotClass"
            />
          </span>
        </div>

        <!-- Text & Metadata Stack -->
        <div class="min-w-0 flex-1 space-y-2">
          <!-- Header Row: Title, Company & Smart Pills -->
          <div class="flex flex-wrap items-center gap-2">
            <h3
              class="truncate text-[15px] font-semibold tracking-tight text-(--ink-primary) transition-colors group-hover:underline group-hover:decoration-(--ink-primary)/30 group-hover:underline-offset-4"
            >
              {{ jd.title || 'Untitled Job Description' }}
            </h3>

            <span
              v-if="jd.company"
              class="inline-flex items-center gap-1 rounded-md border border-(--ink-muted)/15 bg-(--surface-subtle)/90 px-2 py-0.5 text-xs font-medium text-(--ink-secondary)"
            >
              <UIcon name="i-lucide-building-2" class="h-3 w-3 opacity-70" />
              <span class="max-w-[160px] truncate">{{ jd.company }}</span>
            </span>

            <!-- Status Pill with Live Indicator -->
            <UBadge
              :color="statusMeta.color"
              variant="subtle"
              size="xs"
              class="rounded-full px-2.5 font-mono text-[10px] font-semibold tracking-wider uppercase"
            >
              <span class="mr-1.5 inline-block h-1.5 w-1.5 rounded-full" :class="statusMeta.dotClass" />
              {{ jd.processingStatus.replace(/_/g, ' ') }}
            </UBadge>

            <!-- Source Pill -->
            <UBadge
              color="neutral"
              variant="soft"
              size="xs"
              class="rounded-md border border-(--ink-muted)/15 font-mono text-[10px] tracking-wider uppercase"
            >
              {{ jd.sourceType }}
            </UBadge>

            <!-- Warning Pill -->
            <UBadge
              v-if="warningsCount > 0"
              color="warning"
              variant="soft"
              size="xs"
              icon="i-lucide-alert-triangle"
              class="rounded-full font-mono text-[10px]"
            >
              {{ warningsCount }} {{ warningsCount > 1 ? 'warnings' : 'warning' }}
            </UBadge>
          </div>

          <!-- Normalized Text Preview (Code/AI Snippet Aesthetic) -->
          <div
            class="relative rounded-lg border border-(--ink-muted)/10 bg-(--surface-subtle)/50 px-2.5 py-1.5 transition-colors group-hover:border-(--ink-muted)/20"
          >
            <p class="line-clamp-1 font-mono text-xs leading-relaxed text-(--ink-muted)">
              <span class="mr-1.5 select-none opacity-40">&gt;</span>{{ jd.normalizedText }}
            </p>
          </div>

          <!-- Telemetry & Metadata Footer -->
          <div
            class="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-[11px] text-(--ink-muted)"
          >
            <span class="inline-flex items-center gap-1.5" title="Extracted Character Count">
              <UIcon name="i-lucide-cpu" class="h-3.5 w-3.5 opacity-70" />
              {{ jd.normalizedText.length.toLocaleString() }} chars
            </span>

            <span v-if="jd.location" class="inline-flex items-center gap-1.5">
              <UIcon name="i-lucide-map-pin" class="h-3.5 w-3.5 opacity-70" />
              {{ jd.location }}
            </span>

            <span v-if="jd.employmentType" class="inline-flex items-center gap-1.5 capitalize">
              <UIcon name="i-lucide-briefcase" class="h-3.5 w-3.5 opacity-70" />
              {{ jd.employmentType.replace(/_/g, ' ').toLowerCase() }}
            </span>

            <span class="inline-flex items-center gap-1.5 sm:ml-auto">
              <UIcon name="i-lucide-clock" class="h-3.5 w-3.5 opacity-70" />
              {{ formatDateTime(jd.updatedAt) }}
            </span>
          </div>
        </div>
      </NuxtLink>

      <!-- Right: Action Dock -->
      <div
        class="flex shrink-0 items-center justify-end gap-1.5 border-t border-(--ink-muted)/10 pt-2.5 sm:border-t-0 sm:pt-0"
      >
        <UButton
          :to="`/admin/career-ai/jds/${jd.id}`"
          size="xs"
          :variant="jd.processingStatus === 'NEEDS_REVIEW' ? 'soft' : 'outline'"
          :color="jd.processingStatus === 'NEEDS_REVIEW' ? 'warning' : 'neutral'"
          :icon="jd.processingStatus === 'NEEDS_REVIEW' ? 'i-lucide-scan-search' : 'i-lucide-arrow-up-right'"
          trailing
          class="rounded-lg font-medium transition-transform duration-200 group-hover:scale-[1.02]"
        >
          {{ jd.processingStatus === 'NEEDS_REVIEW' ? 'Review' : 'Inspect' }}
        </UButton>

        <UButton
          size="xs"
          variant="ghost"
          color="error"
          icon="i-lucide-trash-2"
          :loading="busy"
          aria-label="Delete job description"
          class="rounded-lg opacity-70 transition-all hover:opacity-100"
          @click.stop="emit('delete')"
        />
      </div>
    </div>
  </div>
</template>