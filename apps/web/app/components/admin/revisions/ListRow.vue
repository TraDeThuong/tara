<script setup lang="ts">
import { computed, ref } from 'vue';
import type { PortfolioRevisionAction, PortfolioRevisionDto } from '@tara/contracts';
import { formatDateTime } from '~/utils/format';

const props = defineProps<{
  revision: PortfolioRevisionDto;
}>();

const emit = defineEmits<{
  inspect: [];
}>();

const copied = ref(false);

const actionMeta = computed(() => {
  const map: Record<
    PortfolioRevisionAction,
    {
      color: 'success' | 'warning' | 'error' | 'secondary' | 'primary';
      icon: string;
      dotClass: string;
      glowClass: string;
      label: string;
    }
  > = {
    CREATED: {
      color: 'success',
      icon: 'i-lucide-sparkles',
      dotClass: 'bg-emerald-500 ring-emerald-500/20',
      glowClass: 'group-hover:border-emerald-500/30',
      label: 'Created',
    },
    PUBLISHED: {
      color: 'success',
      icon: 'i-lucide-rocket',
      dotClass: 'bg-emerald-500 ring-emerald-500/20',
      glowClass: 'group-hover:border-emerald-500/30',
      label: 'Published',
    },
    UNPUBLISHED: {
      color: 'warning',
      icon: 'i-lucide-eye-off',
      dotClass: 'bg-amber-500 ring-amber-500/20',
      glowClass: 'group-hover:border-amber-500/30',
      label: 'Unpublished',
    },
    DELETED: {
      color: 'error',
      icon: 'i-lucide-trash-2',
      dotClass: 'bg-rose-500 ring-rose-500/20',
      glowClass: 'group-hover:border-rose-500/30',
      label: 'Deleted',
    },
    PROFICIENCY_CHANGED: {
      color: 'secondary',
      icon: 'i-lucide-trending-up',
      dotClass: 'bg-violet-500 ring-violet-500/20',
      glowClass: 'group-hover:border-violet-500/30',
      label: 'Level Up',
    },
    UPDATED: {
      color: 'primary',
      icon: 'i-lucide-git-commit-horizontal',
      dotClass: 'bg-sky-500 ring-sky-500/20',
      glowClass: 'group-hover:border-sky-500/30',
      label: 'Updated',
    },
  };

  return map[props.revision.action] ?? map.UPDATED;
});

async function copyEntityId() {
  if (!navigator?.clipboard) return;
  await navigator.clipboard.writeText(props.revision.entityId);
  copied.value = true;
  setTimeout(() => {
    copied.value = false;
  }, 1500);
}
</script>

<template>
  <article
    class="group relative flex gap-4 py-3 first:pt-0 last:pb-0"
  >
    <!-- Cột Timeline Node bên trái (tạo chất Git / Audit Log chuyên nghiệp) -->
    <div class="relative flex flex-col items-center">
      <!-- Đường nối dọc giữa các item -->
      <span
        aria-hidden="true"
        class="absolute top-6 -bottom-3 w-px bg-gradient-to-b from-(--ink-muted)/25 to-(--ink-muted)/10 group-last:hidden"
      />

      <!-- Nút tròn phát sáng theo trạng thái hành động -->
      <div
        class="relative z-10 mt-1.5 flex size-6 items-center justify-center rounded-full border border-white/10 bg-(--surface-elevated,rgba(255,255,255,0.03)) shadow-xs transition-transform duration-300 group-hover:scale-110"
      >
        <span
          class="size-2 rounded-full ring-4 transition-all duration-300 group-hover:ring-6"
          :class="actionMeta.dotClass"
        />
      </div>
    </div>

    <!-- Card nội dung chính -->
    <div
      class="flex flex-1 flex-col justify-between gap-3.5 rounded-xl border border-(--ink-muted)/12 bg-(--surface-subtle,rgba(255,255,255,0.015)) p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:bg-(--surface-hover,rgba(255,255,255,0.03)) hover:shadow-sm sm:flex-row sm:items-center"
      :class="actionMeta.glowClass"
    >
      <div class="min-w-0 flex-1 space-y-2">
        <!-- Hàng 1: Metadata Pills + Timestamp -->
        <div class="flex flex-wrap items-center gap-2">
          <UBadge
            :color="actionMeta.color"
            variant="soft"
            size="xs"
            class="gap-1 font-semibold tracking-wide uppercase"
          >
            <UIcon :name="actionMeta.icon" class="size-3.5" />
            {{ revision.action.replace('_', ' ') }}
          </UBadge>

          <span
            class="inline-flex items-center gap-1 rounded-md border border-(--ink-muted)/15 bg-(--ink-muted)/5 px-2 py-0.5 font-mono text-[11px] font-medium text-(--ink-secondary,var(--ink-primary))"
          >
            <UIcon name="i-lucide-layers" class="size-3 opacity-60" />
            {{ revision.entityType }}
          </span>

          <span class="hidden text-(--ink-muted)/40 sm:inline">•</span>

          <time
            :datetime="revision.createdAt"
            class="inline-flex items-center gap-1 font-mono text-[11px] text-(--ink-muted)"
          >
            <UIcon name="i-lucide-clock" class="size-3 opacity-70" />
            {{ formatDateTime(revision.createdAt) }}
          </time>
        </div>

        <!-- Hàng 2: Summary chính -->
        <p
          class="line-clamp-2 text-sm leading-snug font-medium text-(--ink-primary) transition-colors"
        >
          {{ revision.summary }}
        </p>

        <!-- Hàng 3: Entity ID Chip có thể click để copy -->
        <div class="flex items-center gap-2 pt-0.5">
          <UTooltip :text="copied ? 'Copied ID!' : 'Click to copy Entity ID'">
            <button
              type="button"
              class="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-dashed border-(--ink-muted)/25 px-2 py-0.5 font-mono text-[11px] text-(--ink-muted) transition-colors hover:border-(--ink-primary)/40 hover:text-(--ink-primary)"
              @click.stop="copyEntityId"
            >
              <UIcon
                :name="copied ? 'i-lucide-check' : 'i-lucide-fingerprint'"
                class="size-3"
                :class="copied ? 'text-emerald-500' : 'opacity-70'"
              />
              <span class="max-w-[180px] truncate sm:max-w-[260px]">
                {{ revision.entityId }}
              </span>
            </button>
          </UTooltip>
        </div>
      </div>

      <!-- Cột phải: Nút Inspect Diff kiểu Developer IDE -->
      <div class="flex shrink-0 items-center justify-end border-t border-(--ink-muted)/10 pt-2.5 sm:border-t-0 sm:pt-0">
        <UButton
          size="xs"
          variant="soft"
          color="neutral"
          class="group/btn w-full justify-center gap-1.5 font-mono text-xs transition-all duration-200 hover:ring-1 hover:ring-(--ink-primary)/25 sm:w-auto"
          @click="emit('inspect')"
        >
          <UIcon
            name="i-lucide-file-diff"
            class="size-3.5 text-(--ink-muted) transition-transform duration-200 group-hover/btn:scale-110 group-hover/btn:text-(--ink-primary)"
          />
          <span>Inspect Diff</span>
          <UIcon
            name="i-lucide-arrow-up-right"
            class="size-3 opacity-50 transition-transform duration-200 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5 group-hover/btn:opacity-100"
          />
        </UButton>
      </div>
    </div>
  </article>
</template>