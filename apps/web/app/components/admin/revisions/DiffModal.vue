<script setup lang="ts">
import { computed, ref } from 'vue';
import type { PortfolioRevisionAction, PortfolioRevisionDto } from '@tara/contracts';
import { formatDateTime } from '~/utils/format';

const props = defineProps<{
  /** Revision being inspected; `null` keeps the modal closed. */
  revision: PortfolioRevisionDto | null;
}>();

const emit = defineEmits<{
  close: [];
}>();

type ViewMode = 'split' | 'unified';
const viewMode = ref<ViewMode>('split');
const onlyChanged = ref(false);
const copiedTarget = ref<'before' | 'after' | 'id' | null>(null);

function formatJsonSnapshot(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

const actionMeta = computed(() => {
  const action = props.revision?.action;
  const map: Record<
    PortfolioRevisionAction,
    { color: 'success' | 'warning' | 'error' | 'secondary' | 'primary'; icon: string }
  > = {
    CREATED: { color: 'success', icon: 'i-lucide-sparkles' },
    PUBLISHED: { color: 'success', icon: 'i-lucide-rocket' },
    UNPUBLISHED: { color: 'warning', icon: 'i-lucide-eye-off' },
    DELETED: { color: 'error', icon: 'i-lucide-trash-2' },
    PROFICIENCY_CHANGED: { color: 'secondary', icon: 'i-lucide-trending-up' },
    UPDATED: { color: 'primary', icon: 'i-lucide-git-commit-horizontal' },
  };
  return (action && map[action]) || map.UPDATED;
});

interface DiffLine {
  type: 'unchanged' | 'added' | 'removed';
  content: string;
  oldLine?: number;
  newLine?: number;
}

/**
 * Lightweight LCS-based line diff engine for formatted JSON snapshots
 */
const diffResult = computed(() => {
  if (!props.revision) {
    return { unified: [] as DiffLine[], additions: 0, deletions: 0 };
  }

  const beforeText = formatJsonSnapshot(props.revision.beforeJson);
  const afterText = formatJsonSnapshot(props.revision.afterJson);

  const a = beforeText.split('\n');
  const b = afterText.split('\n');
  const m = a.length;
  const n = b.length;

  // LCS matrix
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  const cell = (r: number, c: number): number => dp[r]?.[c] ?? 0;
  for (let i = m - 1; i >= 0; i--) {
    const row = dp[i]!;
    for (let j = n - 1; j >= 0; j--) {
      row[j] = a[i] === b[j] ? cell(i + 1, j + 1) + 1 : Math.max(cell(i + 1, j), cell(i, j + 1));
    }
  }

  const unified: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let oldLn = 1;
  let newLn = 1;
  let additions = 0;
  let deletions = 0;

  while (i < m && j < n) {
    if (a[i] === b[j]) {
      unified.push({ type: 'unchanged', content: a[i] ?? '', oldLine: oldLn++, newLine: newLn++ });
      i++;
      j++;
    } else if (cell(i + 1, j) >= cell(i, j + 1)) {
      unified.push({ type: 'removed', content: a[i] ?? '', oldLine: oldLn++ });
      deletions++;
      i++;
    } else {
      unified.push({ type: 'added', content: b[j] ?? '', newLine: newLn++ });
      additions++;
      j++;
    }
  }

  while (i < m) {
    unified.push({ type: 'removed', content: a[i] ?? '', oldLine: oldLn++ });
    deletions++;
    i++;
  }
  while (j < n) {
    unified.push({ type: 'added', content: b[j] ?? '', newLine: newLn++ });
    additions++;
    j++;
  }

  return { unified, additions, deletions };
});

const visibleUnifiedLines = computed(() => {
  if (!onlyChanged.value) return diffResult.value.unified;
  return diffResult.value.unified.filter((l) => l.type !== 'unchanged');
});

const splitColumns = computed(() => {
  const left: DiffLine[] = [];
  const right: DiffLine[] = [];

  for (const line of diffResult.value.unified) {
    if (onlyChanged.value && line.type === 'unchanged') continue;
    if (line.type === 'unchanged') {
      left.push(line);
      right.push(line);
    } else if (line.type === 'removed') {
      left.push(line);
    } else if (line.type === 'added') {
      right.push(line);
    }
  }

  return { left, right };
});

async function copyPayload(target: 'before' | 'after' | 'id') {
  if (!props.revision || !navigator?.clipboard) return;
  const text =
    target === 'id'
      ? props.revision.entityId
      : formatJsonSnapshot(target === 'before' ? props.revision.beforeJson : props.revision.afterJson);

  await navigator.clipboard.writeText(text);
  copiedTarget.value = target;
  setTimeout(() => {
    copiedTarget.value = null;
  }, 1500);
}
</script>

<template>
  <UModal
    :open="Boolean(revision)"
    class="sm:max-w-4xl"
    @update:open="(val: boolean) => { if (!val) emit('close'); }"
  >
    <!-- Custom Header kiểu IDE Commit Inspector -->
    <template #header>
      <div v-if="revision" class="flex w-full flex-col gap-2.5 pr-6">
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
            class="inline-flex items-center gap-1 rounded-md border border-(--ink-muted)/20 bg-(--ink-muted)/5 px-2 py-0.5 font-mono text-[11px] font-medium text-(--ink-primary)"
          >
            <UIcon name="i-lucide-layers" class="size-3 opacity-60" />
            {{ revision.entityType }}
          </span>

          <!-- Thống kê dòng thêm/xóa kiểu GitHub (+12 / -4) -->
          <div class="ml-auto flex items-center gap-1.5 font-mono text-xs">
            <span
              class="rounded bg-emerald-500/10 px-1.5 py-0.5 font-semibold text-emerald-500"
            >
              +{{ diffResult.additions }}
            </span>
            <span
              class="rounded bg-rose-500/10 px-1.5 py-0.5 font-semibold text-rose-500"
            >
              -{{ diffResult.deletions }}
            </span>
          </div>
        </div>

        <h3 class="text-base leading-snug font-semibold text-(--ink-primary)">
          {{ revision.summary }}
        </h3>

        <div class="flex flex-wrap items-center gap-3 text-xs text-(--ink-muted)">
          <button
            type="button"
            class="inline-flex cursor-pointer items-center gap-1.5 rounded border border-dashed border-(--ink-muted)/25 px-1.5 py-0.5 font-mono text-[11px] transition-colors hover:border-(--ink-primary)/40 hover:text-(--ink-primary)"
            @click="copyPayload('id')"
          >
            <UIcon
              :name="copiedTarget === 'id' ? 'i-lucide-check' : 'i-lucide-fingerprint'"
              class="size-3"
              :class="copiedTarget === 'id' ? 'text-emerald-500' : 'opacity-70'"
            />
            <span>{{ revision.entityId }}</span>
          </button>

          <span class="inline-flex items-center gap-1 font-mono text-[11px]">
            <UIcon name="i-lucide-clock" class="size-3 opacity-70" />
            {{ formatDateTime(revision.createdAt) }}
          </span>
        </div>
      </div>
    </template>

    <!-- Body: Toolbar điều khiển + Diff Viewer -->
    <template #body>
      <div v-if="revision" class="space-y-3">
        <!-- Control Bar -->
        <div
          class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-(--glass-border) bg-(--surface-subtle)/60 px-3 py-2"
        >
          <!-- Chuyển chế độ Split / Unified -->
          <div class="inline-flex rounded-lg border border-(--ink-muted)/15 bg-black/10 p-0.5">
            <button
              type="button"
              class="inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition-all"
              :class="
                viewMode === 'split'
                  ? 'bg-(--ink-primary) text-(--surface-base,#0b0f17) shadow-xs'
                  : 'text-(--ink-muted) hover:text-(--ink-primary)'
              "
              @click="viewMode = 'split'"
            >
              <UIcon name="i-lucide-columns-2" class="size-3.5" />
              Split
            </button>
            <button
              type="button"
              class="inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition-all"
              :class="
                viewMode === 'unified'
                  ? 'bg-(--ink-primary) text-(--surface-base,#0b0f17) shadow-xs'
                  : 'text-(--ink-muted) hover:text-(--ink-primary)'
              "
              @click="viewMode = 'unified'"
            >
              <UIcon name="i-lucide-rows-3" class="size-3.5" />
              Unified
            </button>
          </div>

          <!-- Toggle lọc chỉ hiện dòng thay đổi -->
          <button
            type="button"
            class="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[11px] transition-colors"
            :class="
              onlyChanged
                ? 'border-(--accent-primary)/50 bg-(--accent-primary)/10 text-(--accent-primary)'
                : 'border-(--ink-muted)/20 text-(--ink-muted) hover:text-(--ink-primary)'
            "
            @click="onlyChanged = !onlyChanged"
          >
            <UIcon
              :name="onlyChanged ? 'i-lucide-filter' : 'i-lucide-list-filter'"
              class="size-3.5"
            />
            <span>{{ onlyChanged ? 'Showing Changes Only' : 'Show All Lines' }}</span>
          </button>
        </div>

        <!-- MODE 1: SPLIT SIDE-BY-SIDE VIEW -->
        <div v-if="viewMode === 'split'" class="grid gap-3 md:grid-cols-2">
          <!-- BEFORE PANEL -->
          <div
            class="flex flex-col overflow-hidden rounded-xl border border-(--glass-border) bg-(--surface-subtle)/70"
          >
            <div
              class="flex items-center justify-between border-b border-(--glass-border) bg-rose-500/[0.04] px-3 py-2"
            >
              <div class="flex items-center gap-1.5">
                <span class="size-2 rounded-full bg-rose-500/80" />
                <span class="font-mono text-[11px] font-semibold tracking-wider uppercase text-(--ink-muted)">
                  Before Snapshot
                </span>
              </div>
              <UTooltip :text="copiedTarget === 'before' ? 'Copied!' : 'Copy Before JSON'">
                <button
                  type="button"
                  class="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] text-(--ink-muted) transition-colors hover:bg-white/5 hover:text-(--ink-primary)"
                  @click="copyPayload('before')"
                >
                  <UIcon
                    :name="copiedTarget === 'before' ? 'i-lucide-check' : 'i-lucide-copy'"
                    class="size-3"
                    :class="copiedTarget === 'before' ? 'text-emerald-500' : ''"
                  />
                  <span>Copy</span>
                </button>
              </UTooltip>
            </div>

            <div class="max-h-96 overflow-auto py-2 font-mono text-[11px] leading-relaxed">
              <div
                v-if="splitColumns.left.length === 0"
                class="px-3 py-6 text-center text-(--ink-muted)"
              >
                No lines to display
              </div>
              <div
                v-for="(line, idx) in splitColumns.left"
                :key="`left-${idx}`"
                class="flex px-3 transition-colors"
                :class="
                  line.type === 'removed'
                    ? 'bg-rose-500/12 text-rose-300'
                    : 'text-(--ink-primary)/85 hover:bg-white/[0.02]'
                "
              >
                <span class="w-8 shrink-0 select-none text-right pr-3 opacity-40">
                  {{ line.oldLine ?? '' }}
                </span>
                <span class="w-4 shrink-0 select-none font-bold opacity-70">
                  {{ line.type === 'removed' ? '-' : ' ' }}
                </span>
                <pre class="whitespace-pre">{{ line.content }}</pre>
              </div>
            </div>
          </div>

          <!-- AFTER PANEL -->
          <div
            class="flex flex-col overflow-hidden rounded-xl border border-(--glass-border) bg-(--surface-subtle)/70"
          >
            <div
              class="flex items-center justify-between border-b border-(--glass-border) bg-emerald-500/[0.04] px-3 py-2"
            >
              <div class="flex items-center gap-1.5">
                <span class="size-2 rounded-full bg-emerald-500/80" />
                <span class="font-mono text-[11px] font-semibold tracking-wider uppercase text-(--accent-primary)">
                  After Snapshot
                </span>
              </div>
              <UTooltip :text="copiedTarget === 'after' ? 'Copied!' : 'Copy After JSON'">
                <button
                  type="button"
                  class="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] text-(--ink-muted) transition-colors hover:bg-white/5 hover:text-(--ink-primary)"
                  @click="copyPayload('after')"
                >
                  <UIcon
                    :name="copiedTarget === 'after' ? 'i-lucide-check' : 'i-lucide-copy'"
                    class="size-3"
                    :class="copiedTarget === 'after' ? 'text-emerald-500' : ''"
                  />
                  <span>Copy</span>
                </button>
              </UTooltip>
            </div>

            <div class="max-h-96 overflow-auto py-2 font-mono text-[11px] leading-relaxed">
              <div
                v-if="splitColumns.right.length === 0"
                class="px-3 py-6 text-center text-(--ink-muted)"
              >
                No lines to display
              </div>
              <div
                v-for="(line, idx) in splitColumns.right"
                :key="`right-${idx}`"
                class="flex px-3 transition-colors"
                :class="
                  line.type === 'added'
                    ? 'bg-emerald-500/12 text-emerald-300'
                    : 'text-(--ink-primary)/85 hover:bg-white/[0.02]'
                "
              >
                <span class="w-8 shrink-0 select-none text-right pr-3 opacity-40">
                  {{ line.newLine ?? '' }}
                </span>
                <span class="w-4 shrink-0 select-none font-bold opacity-70">
                  {{ line.type === 'added' ? '+' : ' ' }}
                </span>
                <pre class="whitespace-pre">{{ line.content }}</pre>
              </div>
            </div>
          </div>
        </div>

        <!-- MODE 2: UNIFIED GIT DIFF VIEW -->
        <div
          v-else
          class="overflow-hidden rounded-xl border border-(--glass-border) bg-(--surface-subtle)/70"
        >
          <div
            class="flex items-center justify-between border-b border-(--glass-border) px-3 py-2"
          >
            <span class="font-mono text-[11px] font-semibold tracking-wider uppercase text-(--ink-muted)">
              Unified Patch View
            </span>
            <div class="flex items-center gap-2">
              <button
                type="button"
                class="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] text-(--ink-muted) hover:bg-white/5 hover:text-(--ink-primary)"
                @click="copyPayload('after')"
              >
                <UIcon
                  :name="copiedTarget === 'after' ? 'i-lucide-check' : 'i-lucide-copy'"
                  class="size-3"
                  :class="copiedTarget === 'after' ? 'text-emerald-500' : ''"
                />
                <span>Copy After JSON</span>
              </button>
            </div>
          </div>

          <div class="max-h-96 overflow-auto py-2 font-mono text-[11px] leading-relaxed">
            <div
              v-if="visibleUnifiedLines.length === 0"
              class="px-3 py-8 text-center text-(--ink-muted)"
            >
              No structural differences detected between snapshots.
            </div>
            <div
              v-for="(line, idx) in visibleUnifiedLines"
              :key="`uni-${idx}`"
              class="flex px-3 transition-colors"
              :class="{
                'bg-rose-500/12 text-rose-300': line.type === 'removed',
                'bg-emerald-500/12 text-emerald-300': line.type === 'added',
                'text-(--ink-primary)/85 hover:bg-white/[0.02]': line.type === 'unchanged',
              }"
            >
              <span class="w-8 shrink-0 select-none text-right pr-2 opacity-35">
                {{ line.oldLine ?? '' }}
              </span>
              <span class="w-8 shrink-0 select-none text-right pr-3 opacity-35">
                {{ line.newLine ?? '' }}
              </span>
              <span class="w-4 shrink-0 select-none font-bold opacity-75">
                {{ line.type === 'removed' ? '-' : line.type === 'added' ? '+' : ' ' }}
              </span>
              <pre class="whitespace-pre">{{ line.content }}</pre>
            </div>
          </div>
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full items-center justify-between gap-2">
        <span class="hidden font-mono text-[11px] text-(--ink-muted) sm:inline">
          Press <kbd class="rounded border border-(--ink-muted)/30 px-1 py-0.5 text-[10px]">ESC</kbd> to close inspector
        </span>
        <UButton variant="soft" color="neutral" icon="i-lucide-x" @click="emit('close')">
          Close
        </UButton>
      </div>
    </template>
  </UModal>
</template>