<script setup lang="ts">
import type { SkillProficiency } from '@tara/contracts';
import type {
  CrystalButtonShape,
  CrystalButtonVariant,
} from '~/components/ui/CrystalButton.vue';
import type { DividerStyle } from '~/components/ui/Divider.vue';
import type { InputFieldStyle } from '~/components/ui/InputField.vue';
import type { ModalSurfaceStyle } from '~/components/ui/ModalSurface.vue';
import type { NavbarFrameStyle } from '~/components/ui/NavbarFrame.vue';
import type { SectionHeaderStyle } from '~/components/ui/SectionHeader.vue';
import type { SkillChipStyle } from '~/components/ui/SkillChip.vue';
import type { StatMetricStyle } from '~/components/ui/StatMetric.vue';
import type { StatusBadgeStyle } from '~/components/ui/StatusBadge.vue';
import type { TabsStyle } from '~/components/ui/Tabs.vue';
import type { TimelineItemStyle } from '~/components/ui/TimelineItem.vue';

const buttonLoading = ref(false);
const buttonDisabled = ref(false);
const buttonShape = ref<CrystalButtonShape>('soft');
const buttonMagnetic = ref(true);
const badgePulse = ref(true);
const activeTab = ref('overview');
const modalOpen = ref(false);
const modalVariant = ref<ModalSurfaceStyle>('crystal-modal');
const sampleInputValue = ref('');

const buttonVariants: CrystalButtonVariant[] = [
  'crystal',
  'glass',
  'hud',
  'chrome',
  'holo-outline',
  'ghost',
];
const buttonShapes: CrystalButtonShape[] = ['soft', 'pill', 'chamfer'];
const buttonSizes = ['sm', 'md', 'lg'] as const;

const navbarStyles: NavbarFrameStyle[] = [
  'floating-glass',
  'hud-bar',
  'pill-dock',
  'minimal-clean',
];

const skillChipStyles: SkillChipStyle[] = [
  'glass-pill',
  'hud-tag',
  'prism-outline',
  'meter-bar',
];

const skillSamples: Array<{ name: string; proficiency: SkillProficiency }> = [
  { name: 'TypeScript', proficiency: 'CORE' },
  { name: 'Nuxt 4', proficiency: 'PROFICIENT' },
  { name: 'Three.js', proficiency: 'EXPLORING' },
];

const badgeStyles: StatusBadgeStyle[] = ['crystal-pill', 'hud-bracket', 'glow-dot'];
const headerStyles: SectionHeaderStyle[] = [
  'editorial',
  'crystal-display',
  'hud-split',
  'minimal-center',
];
const metricStyles: StatMetricStyle[] = ['glass-strip', 'hud-counter', 'floating-tile'];
const tabStyles: TabsStyle[] = ['glass-pills', 'hud-underline', 'segmented-prism'];
const timelineStyles: TimelineItemStyle[] = ['orbital-line', 'hud-rail', 'glass-step'];
const inputStyles: InputFieldStyle[] = ['crystal-glass', 'hud-underline', 'solid-frosted'];
const dividerStyles: DividerStyle[] = ['crystal-beam', 'hud-ticks', 'hairline'];
const modalStyles: Array<{ style: ModalSurfaceStyle; label: string }> = [
  { style: 'crystal-modal', label: 'Crystal Modal' },
  { style: 'hud-dialog', label: 'HUD Dialog' },
  { style: 'side-drawer', label: 'Side Drawer' },
];

const metricSamples = [
  { value: '99.4%', label: 'Uptime SLA', meta: 'SYS-A' },
  { value: '12+', label: 'UI Primitives', meta: 'LAYER-02' },
  { value: '60fps', label: 'Motion Target', meta: 'GPU' },
  { value: '2', label: 'Color Modes', meta: 'LIGHT/DARK' },
];

const tabItems = [
  { id: 'overview', label: 'Overview', badge: '01' },
  { id: 'specs', label: 'Specs', badge: '02' },
  { id: 'history', label: 'History' },
];

import type { ConfirmTone } from '~/composables/useConfirm';

const toast = useAppToast();
const confirm = useConfirm();
const loadingOverlay = useLoadingOverlay();

function openModalPreview(style: ModalSurfaceStyle) {
  modalVariant.value = style;
  modalOpen.value = true;
}

async function triggerConfirmPreview(tone: ConfirmTone) {
  const confirmed = await confirm.open({
    eyebrow: `Confirm // ${tone.toUpperCase()}`,
    title: `Sample ${tone} confirmation`,
    description: 'Simulates a 900ms async operation with automatic loading lock.',
    confirmLabel: tone === 'danger' ? 'Delete Item' : 'Proceed',
    tone,
    onConfirm: async () => {
      await new Promise((resolve) => setTimeout(resolve, 900));
    },
  });
  if (confirmed) {
    toast.success('Confirmed', `Completed ${tone} confirmation action.`);
  }
}

async function triggerOverlayPreview() {
  await loadingOverlay.withLoading(
    () => new Promise((resolve) => setTimeout(resolve, 1500)),
    {
      eyebrow: 'Global Overlay',
      label: 'Synchronizing telemetry...',
      description: 'Blocking actions lock interaction cleanly until resolved.',
    },
  );
  toast.info('Overlay completed', 'Global loading lock released.');
}
</script>

<template>
  <div class="space-y-10">
    <UiSectionHeader
      eyebrow="04 // Full Component Catalog"
      title="12 Shared Primitives & All Style Variants"
      subtitle="Every primitive below supports multiple Crystal/HUD styles and can be mixed interactively inside the Studio."
    />

    <!-- 1. Buttons -->
    <UiGlassCard variant="crystal" padding="lg">
      <div class="space-y-5">
        <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h3 class="font-display text-base font-bold text-(--ink-primary)">
              1. UiCrystalButton (6 Variants × 3 Shapes)
            </h3>
            <p class="text-xs text-(--ink-secondary)">
              Cursor spotlight, magnetic pull, diagonal shimmer sweep, animated HUD reticles, and rotating conic holographic ring.
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button
              v-for="s in buttonShapes"
              :key="s"
              type="button"
              class="rounded-lg border px-2.5 py-1 font-mono text-[11px] cursor-pointer"
              :class="
                buttonShape === s
                  ? 'border-(--accent-primary) bg-(--glass-bg-strong) text-(--accent-primary)'
                  : 'border-(--glass-border) bg-(--glass-bg) text-(--ink-secondary)'
              "
              @click="buttonShape = s"
            >
              shape: {{ s }}
            </button>
            <button
              type="button"
              class="glass-panel rounded-lg px-2.5 py-1 font-mono text-[11px] text-(--ink-primary) cursor-pointer"
              @click="buttonLoading = !buttonLoading"
            >
              loading: {{ buttonLoading }}
            </button>
            <button
              type="button"
              class="glass-panel rounded-lg px-2.5 py-1 font-mono text-[11px] text-(--ink-primary) cursor-pointer"
              @click="buttonDisabled = !buttonDisabled"
            >
              disabled: {{ buttonDisabled }}
            </button>
            <button
              type="button"
              class="glass-panel rounded-lg px-2.5 py-1 font-mono text-[11px] text-(--ink-primary) cursor-pointer"
              @click="buttonMagnetic = !buttonMagnetic"
            >
              magnetic: {{ buttonMagnetic }}
            </button>
          </div>
        </div>

        <div class="space-y-3">
          <div
            v-for="variant in buttonVariants"
            :key="variant"
            class="flex flex-wrap items-center gap-3 rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/50 p-4"
          >
            <span class="w-28 font-mono text-xs text-(--ink-muted)">{{ variant }}</span>
            <UiCrystalButton
              v-for="size in buttonSizes"
              :key="size"
              :variant="variant"
              :shape="buttonShape"
              :size="size"
              :loading="buttonLoading"
              :disabled="buttonDisabled"
              :magnetic="buttonMagnetic"
            >
              Button ({{ size }})
            </UiCrystalButton>
          </div>
        </div>
      </div>
    </UiGlassCard>

    <!-- 2. Navbar Frames -->
    <UiGlassCard variant="crystal" padding="lg">
      <div class="space-y-5">
        <div>
          <h3 class="font-display text-base font-bold text-(--ink-primary)">
            2. UiNavbarFrame (4 Navigation Styles)
          </h3>
          <p class="text-xs text-(--ink-secondary)">
            Floating glass bar, angular HUD bar, centered pill dock, and minimal hairline nav.
          </p>
        </div>

        <div class="space-y-4">
          <div v-for="style in navbarStyles" :key="style" class="space-y-1.5">
            <p class="font-mono text-[11px] text-(--ink-muted)">styleVariant=&quot;{{ style }}&quot;</p>
            <UiNavbarFrame :style-variant="style" brand="LOREM" />
          </div>
        </div>
      </div>
    </UiGlassCard>

    <!-- 3. Skill Chips & Badges -->
    <div class="grid gap-6 lg:grid-cols-2">
      <UiGlassCard variant="crystal" padding="lg">
        <div class="space-y-5">
          <div>
            <h3 class="font-display text-base font-bold text-(--ink-primary)">
              3. UiSkillChip (4 Tag &amp; Meter Styles)
            </h3>
            <p class="text-xs text-(--ink-secondary)">
              Typed with <code class="font-mono">SkillProficiency</code> (<code class="font-mono">CORE</code> / <code class="font-mono">PROFICIENT</code> / <code class="font-mono">EXPLORING</code>).
            </p>
          </div>

          <div v-for="style in skillChipStyles" :key="style" class="space-y-2">
            <p class="font-mono text-[11px] text-(--ink-muted)">styleVariant=&quot;{{ style }}&quot;</p>
            <div class="flex flex-wrap gap-2.5">
              <UiSkillChip
                v-for="skill in skillSamples"
                :key="skill.name"
                :name="skill.name"
                :proficiency="skill.proficiency"
                :style-variant="style"
              />
            </div>
          </div>
        </div>
      </UiGlassCard>

      <UiGlassCard variant="crystal" padding="lg">
        <div class="space-y-5">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="font-display text-base font-bold text-(--ink-primary)">
                4. UiStatusBadge (3 Styles) &amp; 5. UiThemeToggle
              </h3>
              <p class="text-xs text-(--ink-secondary)">
                Crystal pill, HUD bracket tags, and luminous glow dots.
              </p>
            </div>
            <button
              type="button"
              class="glass-panel rounded-lg px-3 py-1 font-mono text-[11px] text-(--ink-primary) cursor-pointer"
              @click="badgePulse = !badgePulse"
            >
              pulse: {{ badgePulse }}
            </button>
          </div>

          <div v-for="style in badgeStyles" :key="style" class="space-y-2">
            <p class="font-mono text-[11px] text-(--ink-muted)">styleVariant=&quot;{{ style }}&quot;</p>
            <div class="flex flex-wrap items-center gap-2.5">
              <UiStatusBadge label="ACTIVE" tone="accent" :style-variant="style" :pulse="badgePulse" />
              <UiStatusBadge label="PUBLISHED" tone="success" :style-variant="style" :pulse="badgePulse" />
              <UiStatusBadge label="DRAFT" tone="warning" :style-variant="style" :pulse="badgePulse" />
              <UiStatusBadge label="ERROR" tone="danger" :style-variant="style" :pulse="badgePulse" />
            </div>
          </div>

          <div class="flex items-center gap-3 border-t border-(--glass-border) pt-3">
            <span class="font-mono text-xs text-(--ink-muted)">UiThemeToggle:</span>
            <UiThemeToggle />
          </div>
        </div>
      </UiGlassCard>
    </div>

    <!-- 6. Section Headers -->
    <UiGlassCard variant="hud" padding="lg">
      <div class="space-y-6">
        <div>
          <h3 class="font-display text-base font-bold text-(--ink-primary)">
            6. UiSectionHeader (4 Styles)
          </h3>
        </div>
        <div class="grid gap-6 md:grid-cols-2">
          <div
            v-for="style in headerStyles"
            :key="style"
            class="rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/40 p-5"
          >
            <p class="mb-3 font-mono text-[10px] text-(--accent-primary)">
              styleVariant=&quot;{{ style }}&quot;
            </p>
            <UiSectionHeader
              eyebrow="Section Eyebrow"
              title="Lorem Ipsum Heading"
              subtitle="Brief supporting description setting context for the section."
              :style-variant="style"
              class="mb-0!"
            />
          </div>
        </div>
      </div>
    </UiGlassCard>

    <!-- 7. Stat Metrics -->
    <UiGlassCard variant="crystal" padding="lg">
      <div class="space-y-6">
        <div>
          <h3 class="font-display text-base font-bold text-(--ink-primary)">
            7. UiStatMetric (3 Metric Layouts)
          </h3>
        </div>
        <div v-for="style in metricStyles" :key="style" class="space-y-2">
          <p class="font-mono text-[11px] text-(--ink-muted)">styleVariant=&quot;{{ style }}&quot;</p>
          <UiStatMetric :items="metricSamples" :style-variant="style" />
        </div>
      </div>
    </UiGlassCard>

    <!-- 8. Tabs & 9. Timeline -->
    <div class="grid gap-6 lg:grid-cols-2">
      <UiGlassCard variant="crystal" padding="lg">
        <div class="space-y-5">
          <div>
            <h3 class="font-display text-base font-bold text-(--ink-primary)">
              8. UiTabs (3 Navigation Tab Styles)
            </h3>
          </div>
          <div v-for="style in tabStyles" :key="style" class="space-y-2">
            <p class="font-mono text-[11px] text-(--ink-muted)">styleVariant=&quot;{{ style }}&quot;</p>
            <UiTabs v-model="activeTab" :items="tabItems" :style-variant="style" />
          </div>
        </div>
      </UiGlassCard>

      <UiGlassCard variant="crystal" padding="lg">
        <div class="space-y-5">
          <div>
            <h3 class="font-display text-base font-bold text-(--ink-primary)">
              9. UiTimelineItem (3 Timeline Styles)
            </h3>
          </div>
          <div v-for="style in timelineStyles" :key="style" class="space-y-2">
            <p class="font-mono text-[11px] text-(--ink-muted)">styleVariant=&quot;{{ style }}&quot;</p>
            <UiTimelineItem
              period="2025 — PRESENT"
              title="Lorem Ipsum Architecture"
              subtitle="Phase Alpha · Distributed Core"
              description="Concise milestone summary showing date marker, heading, and tag pills."
              :tags="['TypeScript', 'Glass UI']"
              :style-variant="style"
              is-last
            />
          </div>
        </div>
      </UiGlassCard>
    </div>

    <!-- 10. Input Fields & 11. Dividers -->
    <div class="grid gap-6 lg:grid-cols-2">
      <UiGlassCard variant="crystal" padding="lg">
        <div class="space-y-5">
          <div>
            <h3 class="font-display text-base font-bold text-(--ink-primary)">
              10. UiInputField (3 Form Input Styles)
            </h3>
          </div>
          <div class="space-y-4">
            <UiInputField
              v-for="style in inputStyles"
              :key="style"
              v-model="sampleInputValue"
              :label="`styleVariant: ${style}`"
              placeholder="Lorem ipsum dolor sit amet..."
              :style-variant="style"
            />
          </div>
        </div>
      </UiGlassCard>

      <UiGlassCard variant="crystal" padding="lg">
        <div class="space-y-6">
          <div>
            <h3 class="font-display text-base font-bold text-(--ink-primary)">
              11. UiDivider (3 Separator Styles) &amp; 12. UiModalSurface
            </h3>
          </div>

          <div class="space-y-4">
            <div v-for="style in dividerStyles" :key="style" class="space-y-1">
              <p class="font-mono text-[10px] text-(--ink-muted)">{{ style }}</p>
              <UiDivider :style-variant="style" label="SECTION" />
            </div>
          </div>

          <div class="space-y-2 border-t border-(--glass-border) pt-4">
            <p class="font-mono text-xs text-(--ink-muted)">
              Click to preview UiModalSurface overlays:
            </p>
            <div class="flex flex-wrap gap-2">
              <UiCrystalButton
                v-for="m in modalStyles"
                :key="m.style"
                variant="glass"
                size="sm"
                @click="openModalPreview(m.style)"
              >
                {{ m.label }}
              </UiCrystalButton>
            </div>
          </div>
        </div>
      </UiGlassCard>
    </div>

    <!-- 13. System Feedback Primitives (Toast, Confirm, Loading, Skeleton) -->
    <UiGlassCard variant="crystal" padding="lg">
      <div class="space-y-6">
        <div>
          <h3 class="font-display text-base font-bold text-(--ink-primary)">
            13. System Feedback Primitives (UiToast, UiConfirmModal, UiLoading, UiSkeleton)
          </h3>
          <p class="mt-1 text-xs text-(--ink-secondary)">
            Portal-free feedback system shared across Public Portfolio, Admin CMS, and Design System.
          </p>
        </div>

        <div class="grid gap-6 lg:grid-cols-3">
          <div class="space-y-2.5">
            <p class="font-mono text-[11px] uppercase tracking-wider text-(--ink-muted)">
              useAppToast()
            </p>
            <div class="flex flex-wrap gap-2">
              <UiCrystalButton variant="glass" size="sm" @click="toast.success('Saved', 'Changes synced to cache.')">
                Success
              </UiCrystalButton>
              <UiCrystalButton variant="glass" size="sm" @click="toast.error('Request Failed', 'Validation rejected payload.')">
                Error
              </UiCrystalButton>
              <UiCrystalButton variant="glass" size="sm" @click="toast.warning('Draft Mode', 'Not visible on public site.')">
                Warning
              </UiCrystalButton>
              <UiCrystalButton variant="glass" size="sm" @click="toast.info('Syncing', 'Refreshing revision history.')">
                Info
              </UiCrystalButton>
            </div>
          </div>

          <div class="space-y-2.5">
            <p class="font-mono text-[11px] uppercase tracking-wider text-(--ink-muted)">
              useConfirm()
            </p>
            <div class="flex flex-wrap gap-2">
              <UiCrystalButton variant="glass" size="sm" @click="triggerConfirmPreview('danger')">
                Danger
              </UiCrystalButton>
              <UiCrystalButton variant="glass" size="sm" @click="triggerConfirmPreview('warning')">
                Warning
              </UiCrystalButton>
              <UiCrystalButton variant="glass" size="sm" @click="triggerConfirmPreview('primary')">
                Primary
              </UiCrystalButton>
            </div>
          </div>

          <div class="space-y-2.5">
            <p class="font-mono text-[11px] uppercase tracking-wider text-(--ink-muted)">
              useLoadingOverlay() &amp; Inline
            </p>
            <div class="flex flex-wrap items-center gap-3">
              <UiCrystalButton variant="crystal" size="sm" @click="triggerOverlayPreview">
                Trigger Overlay (1.5s)
              </UiCrystalButton>
              <UiLoading variant="inline" label="Inline sync" />
            </div>
          </div>
        </div>

        <div class="grid gap-6 border-t border-(--glass-border) pt-5 lg:grid-cols-2">
          <div class="rounded-2xl border border-(--glass-border) bg-(--glass-bg)/50 px-4">
            <UiLoading
              variant="section"
              eyebrow="Section Loader"
              label="Loading portfolio modules..."
              description="Dual-ring crystal orbital indicator"
            />
          </div>
          <div class="rounded-2xl border border-(--glass-border) bg-(--glass-bg)/50 p-4">
            <p class="mb-3 font-mono text-[10px] uppercase tracking-wider text-(--ink-muted)">
              UiSkeleton (list)
            </p>
            <UiSkeleton variant="list" :count="2" />
          </div>
        </div>
      </div>
    </UiGlassCard>

    <UiModalSurface
      :open="modalOpen"
      :style-variant="modalVariant"
      eyebrow="Overlay Surface Preview"
      :title="`UiModalSurface — ${modalVariant}`"
      @close="modalOpen = false"
    >
      <p>
        Lorem ipsum dolor sit amet, consectetur adipiscing elit. This reusable overlay adapts between
        soft crystal refraction, angular HUD framing, and a slide-over side drawer.
      </p>
      <template #footer>
        <UiCrystalButton variant="ghost" size="sm" @click="modalOpen = false">
          Cancel
        </UiCrystalButton>
        <UiCrystalButton variant="crystal" size="sm" @click="modalOpen = false">
          Confirm
        </UiCrystalButton>
      </template>
    </UiModalSurface>
  </div>
</template>
