<script setup lang="ts">
import type { ProfileAiDigestStatusDto } from '@tara/contracts';
import { formatDateTime } from '~/utils/format';

const props = defineProps<{
  digestStatus: ProfileAiDigestStatusDto | null;
  refreshing: boolean;
  copyingProfile?: boolean;
}>();

const emit = defineEmits<{
  refresh: [force: boolean];
  quickCopyDigest: [];
  copyProfile: [];
}>();

const activeTokens = computed(() => {
  if (!props.digestStatus) return 0;
  if (props.digestStatus.status === 'FRESH' && props.digestStatus.digest) {
    return props.digestStatus.digest.estimatedTokens;
  }
  return props.digestStatus.compactFallbackTokensEstimate;
});

const savedPercent = computed(() => {
  const raw = props.digestStatus?.currentRawTokensEstimate ?? 0;
  if (raw <= 0) return 0;
  return Math.max(0, Math.round(((raw - activeTokens.value) / raw) * 100));
});

const statusColor = computed<'success' | 'warning' | 'neutral'>(() => {
  switch (props.digestStatus?.status) {
    case 'FRESH':
      return 'success';
    case 'STALE':
      return 'warning';
    default:
      return 'neutral';
  }
});
</script>

<template>
  <UiGlassCard variant="crystal" padding="md">
    <div v-if="digestStatus" class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div class="space-y-2">
        <div class="flex flex-wrap items-center gap-2">
          <UIcon name="i-lucide-sparkles" class="h-4.5 w-4.5 text-primary-400" />
          <h3 class="font-display text-sm font-bold text-(--ink-primary)">
            AI Profile Context Digest
          </h3>
          <UBadge :color="statusColor" variant="subtle" size="xs" class="font-mono">
            {{ digestStatus.status }}
          </UBadge>
          <UBadge color="primary" variant="soft" size="xs" class="font-mono">
            ~{{ activeTokens.toLocaleString() }} tokens ({{ savedPercent }}% smaller vs {{ digestStatus.currentRawTokensEstimate.toLocaleString() }} raw)
          </UBadge>
        </div>

        <p class="text-xs leading-relaxed text-(--ink-secondary)">
          Auto-compiles a compact UUID-anchored profile context on Portfolio publish (10s debounce) while preserving 100% of canonical IDs for evidence grounding.
        </p>

        <div
          v-if="digestStatus.digest"
          class="flex flex-wrap items-center gap-2 font-mono text-[11px] text-(--ink-muted)"
        >
          <span>{{ digestStatus.digest.provider }} / {{ digestStatus.digest.model }}</span>
          <span>·</span>
          <span>{{ (digestStatus.digest.latencyMs / 1000).toFixed(1) }}s</span>
          <span>·</span>
          <span>Updated {{ formatDateTime(digestStatus.digest.updatedAt) }}</span>
          <template v-if="digestStatus.digest.digestJson.coreDomains.length > 0">
            <span>·</span>
            <span class="text-(--ink-secondary)">
              {{ digestStatus.digest.digestJson.coreDomains.slice(0, 4).join(', ') }}
            </span>
          </template>
        </div>
      </div>

      <div class="flex shrink-0 flex-wrap items-center gap-2">
        <UButton
          color="neutral"
          variant="outline"
          size="sm"
          icon="i-lucide-copy"
          :loading="copyingProfile"
          @click="emit('quickCopyDigest')"
        >
          Copy Digest
        </UButton>
        <UButton
          color="neutral"
          variant="soft"
          size="sm"
          icon="i-lucide-bot"
          @click="emit('copyProfile')"
        >
          Copy for AI
        </UButton>
        <UButton
          v-if="digestStatus.status !== 'FRESH'"
          color="primary"
          variant="solid"
          size="sm"
          icon="i-lucide-zap"
          :loading="refreshing"
          @click="emit('refresh', false)"
        >
          {{ digestStatus.status === 'STALE' ? 'Update AI Digest' : 'Build AI Digest' }}
        </UButton>
        <UButton
          v-else
          color="neutral"
          variant="soft"
          size="sm"
          icon="i-lucide-refresh-cw"
          :loading="refreshing"
          @click="emit('refresh', true)"
        >
          Rebuild AI Digest
        </UButton>
      </div>
    </div>
  </UiGlassCard>
</template>
