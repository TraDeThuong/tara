<script setup lang="ts">
import type {
  CompatibilityAnalysisDto,
  CvContent,
  JobDescriptionDto,
  PortfolioAssessmentAiReport,
  PortfolioInsightsDeterministic,
  ProfileContextExportDto,
  ProfileContextMode,
} from '@tara/contracts';
import { serializeCvEditableYaml } from '~/utils/cv-yaml-roundtrip';
import {
  assembleExternalAiBundle,
  formatCompatibilityAnalysisForExternalAi,
  formatCvForExternalAi,
  formatInsightsForExternalAi,
  formatJdForExternalAi,
  getAvailablePresets,
  type CvExportFormatMode,
  type ExternalAiPresetDefinition,
  type ExternalAiPresetId,
  type JdExportMode,
} from '~/utils/external-ai-handoff';

const props = withDefaults(
  defineProps<{
    defaultPreset?: ExternalAiPresetId;
    jd?: JobDescriptionDto | null;
    analysis?: CompatibilityAnalysisDto | null;
    cv?: CvContent | null;
    insightsDeterministic?: PortfolioInsightsDeterministic | null;
    insightsAiReport?: PortfolioAssessmentAiReport | null;
    insightsMeta?: {
      overallScore?: number | null;
      provider?: string | null;
      model?: string | null;
    } | null;
    filePrefix?: string;
  }>(),
  {
    defaultPreset: 'context-only',
    jd: null,
    analysis: null,
    cv: null,
    insightsDeterministic: null,
    insightsAiReport: null,
    insightsMeta: null,
    filePrefix: 'tara-handoff',
  },
);

const open = defineModel<boolean>('open', { required: true });

const careerAi = useCareerAi();
const toast = useAppToast();

const profileCache = ref<{
  normal: ProfileContextExportDto | null;
  redacted: ProfileContextExportDto | null;
}>({
  normal: null,
  redacted: null,
});
const loadingProfile = ref(false);
const profileError = ref<string | null>(null);

const selectedPresetId = ref<ExternalAiPresetId>('context-only');
const includeProfile = ref(true);
const profileMode = ref<ProfileContextMode>('digest');
const includeJd = ref(false);
const jdMode = ref<JdExportMode>('structured');
const includeAnalysis = ref(false);
const includeCv = ref(false);
const cvMode = ref<CvExportFormatMode>('markdown');
const includeInsights = ref(false);
const redactPii = ref(false);
const promptText = ref('');
const copied = ref(false);

const availablePresets = computed(() =>
  getAvailablePresets({
    hasProfile: true,
    hasJd: Boolean(props.jd),
    hasAnalysis: Boolean(props.analysis),
    hasCv: Boolean(props.cv),
    hasInsights: Boolean(props.insightsDeterministic),
  }),
);

const activePreset = computed<ExternalAiPresetDefinition | undefined>(() =>
  availablePresets.value.find((p) => p.id === selectedPresetId.value) ?? availablePresets.value[0],
);

const activeProfileExport = computed<ProfileContextExportDto | null>(() =>
  redactPii.value ? profileCache.value.redacted : profileCache.value.normal,
);

async function ensureProfileLoaded(redacted: boolean, force = false) {
  const cached = redacted ? profileCache.value.redacted : profileCache.value.normal;
  if (cached && !force) {
    profileError.value = null;
    return;
  }

  loadingProfile.value = true;
  profileError.value = null;
  try {
    const data = await careerAi.getProfileContext({ redactPii: redacted });
    if (redacted) {
      profileCache.value.redacted = data;
    } else {
      profileCache.value.normal = data;
    }
  } catch (err) {
    profileError.value = err instanceof Error ? err.message : 'Unable to load portfolio profile context.';
  } finally {
    loadingProfile.value = false;
  }
}

function applyPreset(preset: ExternalAiPresetDefinition) {
  selectedPresetId.value = preset.id;
  promptText.value = preset.prompt;
  includeProfile.value = preset.defaults.includeProfile;
  profileMode.value = preset.defaults.profileMode;
  includeJd.value = Boolean(props.jd) && preset.defaults.includeJd;
  jdMode.value = props.jd?.structuredRequirementsJson
    ? preset.defaults.jdMode
    : 'normalized';
  includeAnalysis.value = Boolean(props.analysis) && preset.defaults.includeAnalysis;
  includeCv.value = Boolean(props.cv) && preset.defaults.includeCv;
  cvMode.value = preset.defaults.cvMode;
  includeInsights.value = Boolean(props.insightsDeterministic) && preset.defaults.includeInsights;
}

watch(open, (isOpen) => {
  if (!isOpen) return;
  copied.value = false;
  const preferred =
    availablePresets.value.find((p) => p.id === props.defaultPreset) ??
    availablePresets.value[0];
  if (preferred) {
    applyPreset(preferred);
  }
  void ensureProfileLoaded(redactPii.value);
});

watch(redactPii, (isRedacted) => {
  if (open.value && includeProfile.value) {
    void ensureProfileLoaded(isRedacted);
  }
});

watch(includeProfile, (enabled) => {
  if (open.value && enabled) {
    void ensureProfileLoaded(redactPii.value);
  }
});

const profileMarkdown = computed(() => {
  if (!includeProfile.value || !activeProfileExport.value) return null;
  return profileMode.value === 'full'
    ? activeProfileExport.value.fullMarkdown
    : activeProfileExport.value.digestMarkdown;
});

const jdMarkdown = computed(() => {
  if (!includeJd.value || !props.jd) return null;
  return formatJdForExternalAi(props.jd, jdMode.value, { redactPii: redactPii.value });
});

const analysisMarkdown = computed(() => {
  if (!includeAnalysis.value || !props.analysis) return null;
  return formatCompatibilityAnalysisForExternalAi(props.analysis);
});

const cvText = computed(() => {
  if (!includeCv.value || !props.cv) return null;
  return cvMode.value === 'yaml'
    ? serializeCvEditableYaml(props.cv)
    : formatCvForExternalAi(props.cv, { redactPii: redactPii.value });
});

const insightsMarkdown = computed(() => {
  if (!includeInsights.value || !props.insightsDeterministic) return null;
  return formatInsightsForExternalAi(
    props.insightsDeterministic,
    props.insightsAiReport ?? null,
    props.insightsMeta ?? null,
  );
});

const bundle = computed(() =>
  assembleExternalAiBundle({
    prompt: promptText.value,
    profileMarkdown: profileMarkdown.value,
    jdMarkdown: jdMarkdown.value,
    analysisMarkdown: analysisMarkdown.value,
    cvText: cvText.value,
    cvMode: cvMode.value,
    insightsMarkdown: insightsMarkdown.value,
  }),
);

function resetPrompt() {
  if (activePreset.value) {
    promptText.value = activePreset.value.prompt;
  }
}

async function copyBundle() {
  if (!bundle.value.text.trim()) {
    toast.error('Nothing selected to copy');
    return;
  }
  try {
    await navigator.clipboard.writeText(bundle.value.text);
    copied.value = true;
    toast.success(
      'Copied for External AI',
      `~${bundle.value.estimatedTokens.toLocaleString()} tokens ready to paste.`,
    );
    setTimeout(() => {
      copied.value = false;
    }, 2000);
  } catch {
    toast.error('Clipboard unavailable', 'Use Download .md or select from the preview below.');
  }
}

function downloadBundle() {
  if (!bundle.value.text.trim()) return;
  const safeSlug = props.filePrefix
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'tara-handoff';
  const blob = new Blob([bundle.value.text], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${safeSlug}-${selectedPresetId.value}.md`;
  anchor.click();
  URL.revokeObjectURL(url);
  toast.success('Handoff Markdown downloaded');
}
</script>

<template>
  <UModal
    v-model:open="open"
    :ui="{
      content:
        'border border-(--glass-border) bg-(--glass-bg-strong) backdrop-blur-2xl shadow-(--glass-shadow) sm:max-w-4xl',
      header: 'border-b border-(--glass-border) pb-4',
      footer: 'border-t border-(--glass-border) pt-3',
    }"
  >
    <template #header>
      <div class="space-y-1 pr-6">
        <div class="flex flex-wrap items-center gap-2">
          <span
            class="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-(--accent-primary)/30 bg-(--accent-primary)/15 text-(--accent-primary)"
          >
            <UIcon name="i-lucide-bot" class="h-3.5 w-3.5" />
          </span>
          <h3 class="font-display text-lg font-extrabold tracking-tight text-(--ink-primary)">
            Copy Context for External AI
          </h3>
          <UBadge color="primary" variant="soft" size="xs" class="font-mono">
            ~{{ bundle.estimatedTokens.toLocaleString() }} tokens
          </UBadge>
        </div>
        <p class="text-xs text-(--ink-muted)">
          Assemble clean, UUID-free Markdown context and anti-hallucination instructions for ChatGPT, Claude, or Gemini web.
        </p>
      </div>
    </template>

    <template #body>
      <div class="space-y-4">
        <!-- Step 1: Preset Selector -->
        <div class="space-y-2">
          <div class="flex items-center justify-between">
            <span class="font-mono text-[11px] font-semibold uppercase tracking-wider text-(--ink-muted)">
              1. Goal Preset
            </span>
            <span v-if="activePreset" class="text-xs text-(--ink-secondary)">
              {{ activePreset.shortDescription }}
            </span>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="preset in availablePresets"
              :key="preset.id"
              type="button"
              class="cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors"
              :class="
                selectedPresetId === preset.id
                  ? 'border-(--accent-primary)/60 bg-(--accent-primary) text-white'
                  : 'border-(--glass-border) bg-(--surface-subtle)/70 text-(--ink-secondary) hover:text-(--ink-primary)'
              "
              @click="applyPreset(preset)"
            >
              {{ preset.label }}
            </button>
          </div>
        </div>

        <!-- Step 2: Context Checklist -->
        <div class="space-y-2 rounded-xl border border-(--glass-border) bg-(--surface-elevated)/35 p-3.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="font-mono text-[11px] font-semibold uppercase tracking-wider text-(--ink-muted)">
              2. Included Context Blocks
            </span>
            <USwitch
              v-model="redactPii"
              size="sm"
              label="Hide email & personal links"
            />
          </div>

          <div class="grid gap-2.5 sm:grid-cols-2">
            <!-- Profile -->
            <div class="flex flex-col justify-between gap-2 rounded-lg border border-(--glass-border)/80 bg-(--glass-bg)/50 p-2.5">
              <div class="flex items-center justify-between gap-2">
                <USwitch v-model="includeProfile" size="sm" label="Candidate Profile" />
                <div v-if="activeProfileExport" class="flex items-center gap-1">
                  <UBadge
                    v-if="activeProfileExport.digestStatus !== 'FRESH'"
                    color="warning"
                    variant="subtle"
                    size="xs"
                    class="font-mono"
                  >
                    {{ activeProfileExport.digestStatus }}
                  </UBadge>
                </div>
              </div>
              <div v-if="includeProfile" class="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  class="cursor-pointer rounded px-2 py-0.5 font-mono text-[11px] transition-colors"
                  :class="
                    profileMode === 'digest'
                      ? 'bg-(--accent-primary)/20 font-semibold text-(--accent-primary)'
                      : 'bg-(--surface-subtle) text-(--ink-muted) hover:text-(--ink-primary)'
                  "
                  @click="profileMode = 'digest'"
                >
                  AI Digest<template v-if="activeProfileExport"> (~{{ activeProfileExport.digestTokensEstimate }})</template>
                </button>
                <button
                  type="button"
                  class="cursor-pointer rounded px-2 py-0.5 font-mono text-[11px] transition-colors"
                  :class="
                    profileMode === 'full'
                      ? 'bg-(--accent-primary)/20 font-semibold text-(--accent-primary)'
                      : 'bg-(--surface-subtle) text-(--ink-muted) hover:text-(--ink-primary)'
                  "
                  @click="profileMode = 'full'"
                >
                  Full Profile<template v-if="activeProfileExport"> (~{{ activeProfileExport.fullTokensEstimate }})</template>
                </button>
                <span v-if="loadingProfile" class="font-mono text-[10px] text-(--ink-muted)">
                  Loading...
                </span>
              </div>
              <p v-if="profileError && includeProfile" class="text-[11px] text-rose-400">
                {{ profileError }}
                <button
                  type="button"
                  class="ml-1 cursor-pointer underline"
                  @click="ensureProfileLoaded(redactPii, true)"
                >
                  Retry
                </button>
              </p>
            </div>

            <!-- JD -->
            <div
              v-if="jd"
              class="flex flex-col justify-between gap-2 rounded-lg border border-(--glass-border)/80 bg-(--glass-bg)/50 p-2.5"
            >
              <USwitch v-model="includeJd" size="sm" label="Job Description" />
              <div v-if="includeJd" class="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  :disabled="!jd.structuredRequirementsJson"
                  class="rounded px-2 py-0.5 font-mono text-[11px] transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                  :class="
                    jdMode === 'structured'
                      ? 'cursor-pointer bg-(--accent-primary)/20 font-semibold text-(--accent-primary)'
                      : 'cursor-pointer bg-(--surface-subtle) text-(--ink-muted) hover:text-(--ink-primary)'
                  "
                  @click="jdMode = 'structured'"
                >
                  Structured
                </button>
                <button
                  type="button"
                  class="cursor-pointer rounded px-2 py-0.5 font-mono text-[11px] transition-colors"
                  :class="
                    jdMode === 'normalized'
                      ? 'bg-(--accent-primary)/20 font-semibold text-(--accent-primary)'
                      : 'bg-(--surface-subtle) text-(--ink-muted) hover:text-(--ink-primary)'
                  "
                  @click="jdMode = 'normalized'"
                >
                  Normalized
                </button>
                <button
                  type="button"
                  class="cursor-pointer rounded px-2 py-0.5 font-mono text-[11px] transition-colors"
                  :class="
                    jdMode === 'both'
                      ? 'bg-(--accent-primary)/20 font-semibold text-(--accent-primary)'
                      : 'bg-(--surface-subtle) text-(--ink-muted) hover:text-(--ink-primary)'
                  "
                  @click="jdMode = 'both'"
                >
                  Both
                </button>
              </div>
            </div>

            <!-- Analysis -->
            <div
              v-if="analysis"
              class="flex items-center justify-between rounded-lg border border-(--glass-border)/80 bg-(--glass-bg)/50 p-2.5"
            >
              <USwitch v-model="includeAnalysis" size="sm" label="TARA Compatibility Analysis" />
              <UBadge color="neutral" variant="soft" size="xs" class="font-mono">
                {{ analysis.overallScore }}/100
              </UBadge>
            </div>

            <!-- CV -->
            <div
              v-if="cv"
              class="flex flex-col justify-between gap-2 rounded-lg border border-(--glass-border)/80 bg-(--glass-bg)/50 p-2.5"
            >
              <USwitch v-model="includeCv" size="sm" label="Tailored CV" />
              <div v-if="includeCv" class="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  class="cursor-pointer rounded px-2 py-0.5 font-mono text-[11px] transition-colors"
                  :class="
                    cvMode === 'markdown'
                      ? 'bg-(--accent-primary)/20 font-semibold text-(--accent-primary)'
                      : 'bg-(--surface-subtle) text-(--ink-muted) hover:text-(--ink-primary)'
                  "
                  @click="cvMode = 'markdown'"
                >
                  Markdown
                </button>
                <button
                  type="button"
                  class="cursor-pointer rounded px-2 py-0.5 font-mono text-[11px] transition-colors"
                  :class="
                    cvMode === 'yaml'
                      ? 'bg-(--accent-primary)/20 font-semibold text-(--accent-primary)'
                      : 'bg-(--surface-subtle) text-(--ink-muted) hover:text-(--ink-primary)'
                  "
                  @click="cvMode = 'yaml'"
                >
                  Editable YAML (Import)
                </button>
              </div>
            </div>

            <!-- Portfolio Insights -->
            <div
              v-if="insightsDeterministic"
              class="flex items-center justify-between rounded-lg border border-(--glass-border)/80 bg-(--glass-bg)/50 p-2.5"
            >
              <USwitch v-model="includeInsights" size="sm" label="Portfolio & Journal Insights" />
              <UBadge color="neutral" variant="soft" size="xs" class="font-mono">
                {{ insightsMeta?.overallScore ?? insightsDeterministic.completenessScore }}/100
              </UBadge>
            </div>
          </div>
        </div>

        <!-- Step 3: Editable Prompt Instructions -->
        <div class="space-y-1.5">
          <div class="flex items-center justify-between">
            <span class="font-mono text-[11px] font-semibold uppercase tracking-wider text-(--ink-muted)">
              3. Prompt Instructions (Optional)
            </span>
            <UButton
              v-if="activePreset && promptText !== activePreset.prompt"
              color="neutral"
              variant="ghost"
              size="xs"
              icon="i-lucide-rotate-ccw"
              @click="resetPrompt"
            >
              Reset
            </UButton>
          </div>
          <UTextarea
            v-model="promptText"
            :rows="selectedPresetId === 'context-only' ? 2 : 5"
            placeholder="Optional instructions for the external AI (leave empty for raw context blocks only)..."
            class="w-full font-mono text-xs"
          />
        </div>

        <!-- Step 4: Live Bundle Preview -->
        <div class="space-y-1.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="font-mono text-[11px] font-semibold uppercase tracking-wider text-(--ink-muted)">
              4. Handoff Preview
            </span>
            <div class="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-(--ink-muted)">
              <span v-if="bundle.includedSections.length > 0">
                {{ bundle.includedSections.join(' · ') }}
              </span>
              <span>·</span>
              <span>{{ bundle.text.length.toLocaleString() }} chars</span>
              <span>·</span>
              <span class="font-semibold text-(--ink-primary)">
                ~{{ bundle.estimatedTokens.toLocaleString() }} tokens
              </span>
            </div>
          </div>
          <pre
            class="max-h-60 overflow-auto rounded-xl border border-(--glass-border) bg-(--surface-subtle)/70 p-3 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-(--ink-secondary)"
          >{{ bundle.text || 'Select at least one context block or add prompt instructions.' }}</pre>
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full flex-wrap items-center justify-between gap-2">
        <UButton color="neutral" variant="ghost" @click="open = false">
          Close
        </UButton>
        <div class="flex flex-wrap items-center gap-2">
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-download"
            :disabled="!bundle.text.trim()"
            @click="downloadBundle"
          >
            Download .md
          </UButton>
          <UButton
            color="primary"
            variant="solid"
            :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
            :disabled="!bundle.text.trim() || (includeProfile && loadingProfile && !activeProfileExport)"
            @click="copyBundle"
          >
            {{ copied ? 'Copied!' : 'Copy to Clipboard' }}
          </UButton>
        </div>
      </div>
    </template>
  </UModal>
</template>
