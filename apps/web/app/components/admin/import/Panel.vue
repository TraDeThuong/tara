<script setup lang="ts" generic="TItem extends Record<string, unknown>">
import {
  STRUCTURED_IMPORT_MAX_ITEMS,
  type StructuredImportConfig,
} from '~/utils/portfolio-import';
import {
  groupIssuesByItem,
  parseStructuredText,
  pickProvidedKeys,
  toImportIssues,
  toYaml,
  type ImportIssue,
} from '~/utils/structured-import';
import { ApiClientError } from '~/types/api';

/**
 * Structured import editor (DEC-049): copy a YAML template (or the current data),
 * edit it anywhere, paste it back.
 *   - one object → validated with the strict item schema → `apply` (caller fills its form)
 *   - a list     → validated with the bulk schema → `bulkCreate` (all-or-nothing API call)
 */
const props = withDefaults(
  defineProps<{
    config: StructuredImportConfig<TItem>;
    /** Accept a list and create every item through `bulkCreate`. */
    allowMany?: boolean;
    /** Current form data offered through "Copy current data" (edit mode). */
    current?: Record<string, unknown> | null;
    bulkCreate?: (items: TItem[]) => Promise<unknown>;
  }>(),
  {
    allowMany: false,
    current: null,
    bulkCreate: undefined,
  },
);

const emit = defineEmits<{
  apply: [item: Partial<TItem>];
  created: [count: number];
  cancel: [];
}>();

interface PreviewRow {
  index: number;
  label: string;
  issues: ImportIssue[];
}

const toast = useAppToast();

const text = ref('');
const submitting = ref(false);
const serverIssues = ref(new Map<number, ImportIssue[]>());
const serverError = ref<string | null>(null);

watch(text, () => {
  serverIssues.value = new Map();
  serverError.value = null;
});

const parsed = computed(() => parseStructuredText(text.value));

const single = computed(() => {
  const p = parsed.value;
  if (p.kind !== 'single') return null;
  const result = props.config.schema.safeParse(p.raw);
  if (!result.success) {
    return { ok: false as const, issues: toImportIssues(result.error) };
  }
  return { ok: true as const, item: pickProvidedKeys(result.data, p.raw) };
});

function rowLabel(raw: unknown, index: number): string {
  if (typeof raw === 'object' && raw !== null) {
    const record = raw as Record<string, unknown>;
    const parts = props.config.labelKeys
      .map((key) => record[key])
      .filter((value): value is string => typeof value === 'string' && value.trim() !== '');
    if (parts.length > 0) return parts.join(' · ');
  }
  return `Item #${index + 1}`;
}

const many = computed(() => {
  const p = parsed.value;
  if (p.kind !== 'many') return null;

  const result = props.config.bulkSchema.safeParse({ items: p.raw });
  const grouped = result.success
    ? new Map<number, ImportIssue[]>()
    : groupIssuesByItem(toImportIssues(result.error));
  for (const [index, issues] of serverIssues.value) {
    grouped.set(index, [...(grouped.get(index) ?? []), ...issues]);
  }

  const rows: PreviewRow[] = p.raw.map((raw, index) => ({
    index,
    label: rowLabel(raw, index),
    issues: grouped.get(index) ?? [],
  }));

  return {
    rows,
    general: grouped.get(-1) ?? [],
    items: result.success ? result.data.items : null,
    invalidCount: rows.filter((row) => row.issues.length > 0).length,
  };
});

const canApply = computed(() => single.value?.ok === true);
const canCreate = computed(
  () =>
    props.allowMany &&
    Boolean(props.bulkCreate) &&
    many.value?.items != null &&
    many.value.invalidCount === 0 &&
    many.value.general.length === 0 &&
    serverIssues.value.size === 0,
);

const primaryLabel = computed(() => {
  if (many.value && props.allowMany) {
    const count = many.value.rows.length;
    return `Create ${count} ${count === 1 ? props.config.entityLabel : props.config.pluralLabel}`;
  }
  return 'Apply to form';
});

function formatIssue(issue: ImportIssue): string {
  return issue.path ? `${issue.path}: ${issue.message}` : issue.message;
}

async function copyToClipboard(value: string, label: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(`${label} copied`, 'Edit it anywhere, then paste it back here.');
  } catch {
    text.value = value;
    toast.info('Clipboard unavailable', 'The text was placed in the editor instead.');
  }
}

function copyTemplate(asList: boolean) {
  const { entityLabel, pluralLabel, template, hints, mediaNote } = props.config;
  const lines = asList
    ? [
        `TARA import · list of ${pluralLabel} (max ${STRUCTURED_IMPORT_MAX_ITEMS}).`,
        'Each "- " block is one item. All items are created together, or none.',
      ]
    : [`TARA import · one ${entityLabel}. It fills the form; review, then Save.`];
  lines.push('Lines starting with # are ignored. JSON is accepted too.');
  if (mediaNote) lines.push(`Not included: ${mediaNote}`);

  const yaml = toYaml(asList ? [template] : template, {
    hints: hints as Record<string, string>,
    header: lines.join('\n'),
  });
  void copyToClipboard(yaml, asList ? 'List template' : 'Template');
}

function copyCurrent() {
  if (!props.current) return;
  const yaml = toYaml(props.current, {
    header: `TARA import · current ${props.config.entityLabel}. Edit, paste back, then Save.`,
  });
  void copyToClipboard(yaml, 'Current data');
}

function handleApply() {
  const result = single.value;
  if (!result?.ok) return;
  emit('apply', result.item);
  text.value = '';
}

async function handleCreate() {
  const items = many.value?.items;
  if (!canCreate.value || !items || !props.bulkCreate || submitting.value) return;
  submitting.value = true;
  serverError.value = null;
  try {
    await props.bulkCreate(items);
    emit('created', items.length);
    text.value = '';
  } catch (err) {
    if (err instanceof ApiClientError) {
      serverError.value = err.message;
      if (Array.isArray(err.details)) {
        serverIssues.value = groupIssuesByItem(
          (err.details as Array<{ path?: unknown; message?: unknown }>).map((detail) => ({
            path: typeof detail.path === 'string' ? detail.path : '',
            message: typeof detail.message === 'string' ? detail.message : 'Invalid value.',
          })),
        );
      }
    } else {
      serverError.value = 'Unable to create items. Nothing was saved.';
    }
  } finally {
    submitting.value = false;
  }
}

function handlePrimary() {
  if (many.value && props.allowMany) {
    void handleCreate();
  } else {
    handleApply();
  }
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
    event.preventDefault();
    handlePrimary();
  }
}

defineExpose({
  reset: () => {
    text.value = '';
  },
});
</script>

<template>
  <div class="space-y-3">
    <!-- Copy actions -->
    <div class="flex flex-wrap items-center gap-2">
      <UButton
        size="xs"
        variant="soft"
        color="primary"
        icon="i-lucide-clipboard-copy"
        class="font-mono"
        @click="copyTemplate(false)"
      >
        Copy template
      </UButton>
      <UButton
        v-if="allowMany"
        size="xs"
        variant="soft"
        color="primary"
        icon="i-lucide-list"
        class="font-mono"
        @click="copyTemplate(true)"
      >
        Copy list template
      </UButton>
      <UButton
        v-if="current"
        size="xs"
        variant="soft"
        color="neutral"
        icon="i-lucide-file-down"
        class="font-mono"
        @click="copyCurrent"
      >
        Copy current data
      </UButton>
      <span class="ml-auto font-mono text-[10px] tracking-wider text-(--ink-muted) uppercase">
        YAML · JSON
      </span>
    </div>

    <!-- Editor -->
    <UTextarea
      v-model="text"
      :rows="12"
      :maxrows="24"
      autoresize
      spellcheck="false"
      autocapitalize="off"
      :placeholder="
        allowMany
          ? `Paste one ${config.entityLabel} to fill the form, or a list to create several at once…`
          : `Paste one ${config.entityLabel} (YAML or JSON)…`
      "
      class="w-full"
      :ui="{ base: 'font-mono text-xs leading-relaxed' }"
      @keydown="handleKeydown"
    />

    <p v-if="config.mediaNote" class="flex items-center gap-1.5 font-mono text-[11px] text-(--ink-muted)">
      <UIcon name="i-lucide-image" class="size-3.5 shrink-0" />
      {{ config.mediaNote }}
    </p>

    <!-- Status -->
    <div aria-live="polite" class="space-y-2">
      <p v-if="parsed.kind === 'empty'" class="font-mono text-[11px] text-(--ink-muted)">
        {{
          allowMany
            ? `One object → fills the form for review. A list → creates all ${config.pluralLabel} in one step (max ${STRUCTURED_IMPORT_MAX_ITEMS}).`
            : 'The pasted data replaces the matching fields in the form. Nothing is saved until you press Save.'
        }}
      </p>

      <UAlert
        v-else-if="parsed.kind === 'error'"
        color="error"
        variant="soft"
        icon="i-lucide-file-warning"
        title="Cannot read the pasted text"
      >
        <template #description>
          <pre class="font-mono text-[11px] whitespace-pre-wrap">{{ parsed.message }}</pre>
        </template>
      </UAlert>

      <template v-else-if="single">
        <p
          v-if="single.ok"
          class="flex items-center gap-1.5 font-mono text-[11px] text-(--status-success)"
        >
          <UIcon name="i-lucide-check-circle-2" class="size-3.5" />
          Valid {{ config.entityLabel }} · {{ Object.keys(single.item).length }} field(s) will be applied.
        </p>
        <UAlert
          v-else
          color="error"
          variant="soft"
          icon="i-lucide-alert-circle"
          :title="`${single.issues.length} problem(s) to fix`"
        >
          <template #description>
            <ul class="space-y-0.5 font-mono text-[11px]">
              <li v-for="(issue, i) in single.issues" :key="i">{{ formatIssue(issue) }}</li>
            </ul>
          </template>
        </UAlert>
      </template>

      <template v-else-if="many">
        <UAlert
          v-if="!allowMany"
          color="warning"
          variant="soft"
          icon="i-lucide-list-x"
          title="A list was pasted"
          :description="`Paste a single ${config.entityLabel} here. Lists are imported with the Import button on the ${config.pluralLabel} page.`"
        />
        <template v-else>
          <div class="flex items-center justify-between font-mono text-[11px]">
            <span class="text-(--ink-secondary)">
              {{ many.rows.length }} item(s) ·
              <span class="text-(--status-success)">{{ many.rows.length - many.invalidCount }} valid</span>
              <template v-if="many.invalidCount > 0">
                · <span class="text-(--status-error)">{{ many.invalidCount }} with errors</span>
              </template>
            </span>
            <span class="text-(--ink-muted)">All or nothing</span>
          </div>

          <UAlert
            v-if="serverError || many.general.length > 0"
            color="error"
            variant="soft"
            icon="i-lucide-alert-circle"
            :title="serverError ?? 'The list cannot be imported'"
          >
            <template v-if="many.general.length > 0" #description>
              <ul class="space-y-0.5 font-mono text-[11px]">
                <li v-for="(issue, i) in many.general" :key="i">{{ formatIssue(issue) }}</li>
              </ul>
            </template>
          </UAlert>

          <ol
            class="max-h-64 divide-y divide-(--glass-border) overflow-y-auto rounded-xl border border-(--glass-border) bg-(--surface-subtle)/50"
          >
            <li v-for="row in many.rows" :key="row.index" class="px-3 py-2">
              <div class="flex items-center gap-2 font-mono text-xs">
                <span class="w-7 shrink-0 text-(--ink-muted)">#{{ row.index + 1 }}</span>
                <UIcon
                  :name="row.issues.length ? 'i-lucide-x-circle' : 'i-lucide-check-circle-2'"
                  class="size-3.5 shrink-0"
                  :class="row.issues.length ? 'text-(--status-error)' : 'text-(--status-success)'"
                />
                <span class="truncate text-(--ink-primary)">{{ row.label }}</span>
              </div>
              <ul v-if="row.issues.length" class="mt-1 space-y-0.5 pl-12 font-mono text-[11px] text-(--status-error)">
                <li v-for="(issue, i) in row.issues" :key="i">{{ formatIssue(issue) }}</li>
              </ul>
            </li>
          </ol>
        </template>
      </template>
    </div>

    <!-- Actions -->
    <div class="flex items-center justify-end gap-2.5 border-t border-(--glass-border) pt-3">
      <span class="mr-auto hidden font-mono text-[10px] text-(--ink-muted) sm:inline">⌘/Ctrl + Enter</span>
      <UButton type="button" variant="ghost" color="neutral" class="font-mono text-xs" @click="emit('cancel')">
        Cancel
      </UButton>
      <UButton
        type="button"
        color="primary"
        :icon="many && allowMany ? 'i-lucide-layers' : 'i-lucide-wand-sparkles'"
        :loading="submitting"
        :disabled="many && allowMany ? !canCreate : !canApply"
        class="font-mono text-xs font-bold"
        @click="handlePrimary"
      >
        {{ primaryLabel }}
      </UButton>
    </div>
  </div>
</template>
