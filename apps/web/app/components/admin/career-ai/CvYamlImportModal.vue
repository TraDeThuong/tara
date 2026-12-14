<script setup lang="ts">
import type { CvContent, SkillDto } from '@tara/contracts';
import {
  parseAndApplyCvYamlPatch,
  serializeCvEditableYaml,
} from '~/utils/cv-yaml-roundtrip';

const props = defineProps<{
  currentContent: CvContent;
  portfolioSkills: SkillDto[];
}>();

const open = defineModel<boolean>('open', { required: true });

const emit = defineEmits<{
  apply: [content: CvContent];
  openCopyPrompt: [];
}>();

const toast = useAppToast();
const yamlText = ref('');

watch(open, (isOpen) => {
  if (!isOpen) return;
  yamlText.value = '';
});

const evaluation = computed(() =>
  parseAndApplyCvYamlPatch(yamlText.value, props.currentContent, props.portfolioSkills),
);

const canApply = computed(
  () => evaluation.value.status === 'valid' && evaluation.value.changes.length > 0,
);

async function copyCurrentYaml() {
  const serialized = serializeCvEditableYaml(props.currentContent);
  try {
    await navigator.clipboard.writeText(serialized);
    toast.success('Current CV YAML copied', 'Edit or paste it into an external AI, then paste back here.');
  } catch {
    yamlText.value = serialized;
    toast.info('Clipboard unavailable', 'Placed current CV YAML into the editor.');
  }
}

function handleOpenCopyPrompt() {
  open.value = false;
  emit('openCopyPrompt');
}

function handleApply() {
  if (evaluation.value.status !== 'valid') return;
  emit('apply', evaluation.value.nextContent);
  open.value = false;
}
</script>

<template>
  <UModal
    v-model:open="open"
    :ui="{
      content:
        'border border-(--glass-border) bg-(--glass-bg-strong) backdrop-blur-2xl shadow-(--glass-shadow) sm:max-w-3xl',
      header: 'border-b border-(--glass-border) pb-4',
      footer: 'border-t border-(--glass-border) pt-3',
    }"
  >
    <template #header>
      <div class="space-y-1 pr-6">
        <div class="flex items-center gap-2">
          <span
            class="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-(--accent-primary)/30 bg-(--accent-primary)/15 text-(--accent-primary)"
          >
            <UIcon name="i-lucide-braces" class="h-3.5 w-3.5" />
          </span>
          <h3 class="font-display text-lg font-extrabold tracking-tight text-(--ink-primary)">
            Paste CV YAML (Fact-Firewall)
          </h3>
        </div>
        <p class="text-xs text-(--ink-muted)">
          Import headline, summary, skills, bullets, and section toggles from an external AI reply. Locked facts (companies, dates, degrees, URLs, IDs) cannot be altered.
        </p>
      </div>
    </template>

    <template #body>
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <UButton
              color="neutral"
              variant="outline"
              size="sm"
              icon="i-lucide-copy"
              @click="copyCurrentYaml"
            >
              Copy Current YAML
            </UButton>
            <UButton
              color="primary"
              variant="soft"
              size="sm"
              icon="i-lucide-bot"
              @click="handleOpenCopyPrompt"
            >
              Open External AI Prompt
            </UButton>
          </div>
          <UButton
            v-if="yamlText.trim()"
            color="neutral"
            variant="ghost"
            size="xs"
            icon="i-lucide-eraser"
            @click="yamlText = ''"
          >
            Clear
          </UButton>
        </div>

        <UFormField label="Paste YAML or full AI reply (fenced ```yaml block is extracted automatically)">
          <UTextarea
            v-model="yamlText"
            :rows="12"
            placeholder="Paste YAML output from ChatGPT, Claude, or Gemini here..."
            class="w-full font-mono text-xs"
          />
        </UFormField>

        <UAlert
          v-if="evaluation.status === 'invalid'"
          color="error"
          variant="subtle"
          icon="i-lucide-shield-alert"
          title="Fact-Firewall Validation Failed"
        >
          <template #description>
            <ul class="mt-1 list-disc space-y-1 pl-4 font-mono text-xs">
              <li v-for="(issue, idx) in evaluation.issues" :key="idx">
                {{ issue.path ? `${issue.path}: ` : '' }}{{ issue.message }}
              </li>
            </ul>
          </template>
        </UAlert>

        <UAlert
          v-else-if="evaluation.status === 'valid'"
          :color="evaluation.changes.length > 0 ? 'success' : 'neutral'"
          variant="subtle"
          :icon="evaluation.changes.length > 0 ? 'i-lucide-shield-check' : 'i-lucide-info'"
          :title="evaluation.changes.length > 0 ? 'Fact-Firewall Check Passed' : 'No Changes Detected'"
        >
          <template #description>
            <div class="mt-1 space-y-1.5 text-xs">
              <ul v-if="evaluation.changes.length > 0" class="list-disc space-y-0.5 pl-4">
                <li v-for="change in evaluation.changes" :key="change">{{ change }}</li>
              </ul>
              <ul v-if="evaluation.warnings.length > 0" class="list-disc space-y-0.5 pl-4 text-amber-400">
                <li v-for="warning in evaluation.warnings" :key="warning">{{ warning }}</li>
              </ul>
              <p class="text-(--ink-muted)">
                Locked facts (employers, dates, degrees, URLs, source IDs) remain unchanged.
              </p>
            </div>
          </template>
        </UAlert>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full flex-wrap items-center justify-end gap-2">
        <UButton color="neutral" variant="ghost" @click="open = false">
          Cancel
        </UButton>
        <UButton
          color="primary"
          variant="solid"
          icon="i-lucide-check"
          :disabled="!canApply"
          @click="handleApply"
        >
          Apply to CV Editor
        </UButton>
      </div>
    </template>
  </UModal>
</template>
