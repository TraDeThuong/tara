<script setup lang="ts">
import {
  BADGE_OPTIONS,
  BUTTON_SHAPE_OPTIONS,
  BUTTON_VARIANT_OPTIONS,
  CARD_OPTIONS,
  DIVIDER_OPTIONS,
  HEADER_OPTIONS,
  HERO_OPTIONS,
  INPUT_OPTIONS,
  METRICS_OPTIONS,
  MODAL_OPTIONS,
  MOTION_OPTIONS,
  NAVBAR_OPTIONS,
  SKILL_CHIP_OPTIONS,
  STUDIO_PRESETS,
  STUDIO_SLOTS,
  TABS_OPTIONS,
  THREE_SCENE_OPTIONS,
  TIMELINE_OPTIONS,
  type StudioPreset,
  type StudioSlotId,
  type StudioState,
  type StyleOption,
} from './studio-config';

const props = defineProps<{
  state: StudioState;
  activeSlot: StudioSlotId;
}>();

const emit = defineEmits<{
  'update:activeSlot': [slot: StudioSlotId];
  'update:state': [patch: Partial<StudioState>];
  'apply-preset': [preset: StudioPreset];
  'reset': [];
  'open-modal-preview': [];
  'replay-motion': [];
}>();

const activeSlotMeta = computed(
  () => STUDIO_SLOTS.find((slot) => slot.id === props.activeSlot) ?? STUDIO_SLOTS[0]!,
);

const copiedRecipe = ref(false);
let copyTimer: ReturnType<typeof setTimeout> | null = null;

async function copyRecipeJson() {
  if (!import.meta.client || !navigator?.clipboard) {
    return;
  }
  const { showOutlines: _o, viewport: _v, ...designRecipe } = props.state;
  try {
    await navigator.clipboard.writeText(JSON.stringify(designRecipe, null, 2));
    copiedRecipe.value = true;
    if (copyTimer) {
      clearTimeout(copyTimer);
    }
    copyTimer = setTimeout(() => {
      copiedRecipe.value = false;
    }, 1800);
  } catch {
    // Ignore clipboard error
  }
}

onUnmounted(() => {
  if (copyTimer) {
    clearTimeout(copyTimer);
  }
});

type SingleOptionKey =
  | 'navbar'
  | 'hero'
  | 'badge'
  | 'metrics'
  | 'divider'
  | 'sectionHeader'
  | 'tabs'
  | 'card'
  | 'skillChip'
  | 'timeline'
  | 'input'
  | 'modal'
  | 'motion';

const singleOptionsMap: Record<SingleOptionKey, StyleOption[]> = {
  navbar: NAVBAR_OPTIONS,
  hero: HERO_OPTIONS,
  badge: BADGE_OPTIONS,
  metrics: METRICS_OPTIONS,
  divider: DIVIDER_OPTIONS,
  sectionHeader: HEADER_OPTIONS,
  tabs: TABS_OPTIONS,
  card: CARD_OPTIONS,
  skillChip: SKILL_CHIP_OPTIONS,
  timeline: TIMELINE_OPTIONS,
  input: INPUT_OPTIONS,
  modal: MODAL_OPTIONS,
  motion: MOTION_OPTIONS,
};

function isSingleOptionSlot(slot: StudioSlotId): slot is SingleOptionKey {
  return slot !== 'buttons';
}

function selectSingleOption(slot: SingleOptionKey, value: string) {
  emit('update:state', { [slot]: value } as Partial<StudioState>);
}
</script>

<template>
  <aside
    aria-label="Design System Style Inspector"
    class="glass-panel-strong flex flex-col gap-5 rounded-3xl p-5 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6.5rem)] lg:w-[370px] lg:shrink-0 lg:overflow-y-auto xl:w-[400px]"
  >
    <!-- Top Actions: Presets + Copy Recipe -->
    <div class="space-y-3 border-b border-(--glass-border) pb-4">
      <div class="flex items-center justify-between gap-2">
        <div>
          <p class="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-(--accent-primary)">
            Inspector // Style Picker
          </p>
          <h2 class="font-display text-sm font-bold text-(--ink-primary)">
            Presets &amp; Export
          </h2>
        </div>
        <div class="flex items-center gap-1.5">
          <button
            type="button"
            class="glass-panel rounded-lg px-2.5 py-1 font-mono text-[11px] text-(--ink-secondary) hover:border-(--glass-border-accent) hover:text-(--ink-primary) cursor-pointer"
            @click="emit('reset')"
          >
            Reset
          </button>
          <button
            type="button"
            class="rounded-lg bg-gradient-to-r from-(--accent-primary) to-(--accent-secondary) px-2.5 py-1 font-mono text-[11px] font-medium text-white shadow-sm hover:brightness-110 cursor-pointer"
            @click="copyRecipeJson"
          >
            {{ copiedRecipe ? 'Copied JSON' : 'Copy Recipe' }}
          </button>
        </div>
      </div>

      <div class="grid gap-1.5">
        <button
          v-for="preset in STUDIO_PRESETS"
          :key="preset.id"
          type="button"
          class="rounded-xl border border-(--glass-border) bg-(--surface-subtle)/60 px-3 py-2 text-left transition-colors hover:border-(--glass-border-accent) cursor-pointer"
          @click="emit('apply-preset', preset)"
        >
          <p class="font-display text-xs font-semibold text-(--ink-primary)">
            {{ preset.label }}
          </p>
          <p class="text-[11px] text-(--ink-muted)">{{ preset.description }}</p>
        </button>
      </div>
    </div>

    <!-- Component Slot Selector Grid -->
    <div class="space-y-2.5">
      <p class="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-(--ink-muted)">
        Select Component Slot (or click on right)
      </p>
      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="slot in STUDIO_SLOTS"
          :key="slot.id"
          type="button"
          class="rounded-lg border px-2.5 py-1 font-mono text-[11px] transition-all cursor-pointer"
          :class="
            activeSlot === slot.id
              ? 'border-(--accent-primary) bg-(--glass-bg-strong) font-semibold text-(--accent-primary) shadow-[0_4px_14px_-6px_var(--accent-glow)]'
              : 'border-(--glass-border) bg-(--glass-bg)/60 text-(--ink-secondary) hover:text-(--ink-primary)'
          "
          @click="emit('update:activeSlot', slot.id)"
        >
          {{ slot.label }}
        </button>
      </div>
    </div>

    <!-- Active Slot Style Options -->
    <div class="space-y-3 border-t border-(--glass-border) pt-4">
      <div>
        <p class="font-mono text-[10px] uppercase tracking-wider text-(--accent-primary)">
          Customizing: {{ activeSlotMeta.label }}
        </p>
        <p class="text-xs text-(--ink-secondary)">
          {{ activeSlotMeta.description }}
        </p>
      </div>

      <!-- Special Multi-Control for Buttons -->
      <div v-if="activeSlot === 'buttons'" class="space-y-4">
        <div class="space-y-2">
          <p class="font-mono text-[11px] font-medium text-(--ink-muted)">Shape</p>
          <div class="grid grid-cols-3 gap-1.5">
            <button
              v-for="opt in BUTTON_SHAPE_OPTIONS"
              :key="opt.value"
              type="button"
              class="rounded-xl border px-2 py-2 text-center font-mono text-[11px] transition-all cursor-pointer"
              :class="
                state.buttonShape === opt.value
                  ? 'border-(--accent-primary) bg-(--glass-bg-strong) font-semibold text-(--accent-primary)'
                  : 'border-(--glass-border) bg-(--surface-subtle)/50 text-(--ink-secondary)'
              "
              @click="emit('update:state', { buttonShape: opt.value })"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>

        <div class="space-y-2">
          <p class="font-mono text-[11px] font-medium text-(--ink-muted)">Primary CTA Style</p>
          <div class="grid gap-2">
            <button
              v-for="opt in BUTTON_VARIANT_OPTIONS"
              :key="`pri-${opt.value}`"
              type="button"
              class="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-all cursor-pointer"
              :class="
                state.primaryButton === opt.value
                  ? 'border-(--accent-primary) bg-(--glass-bg-strong)'
                  : 'border-(--glass-border) bg-(--surface-subtle)/40 hover:border-(--glass-border-accent)'
              "
              @click="emit('update:state', { primaryButton: opt.value })"
            >
              <div>
                <p class="text-xs font-semibold text-(--ink-primary)">{{ opt.label }}</p>
                <p class="text-[11px] text-(--ink-muted)">{{ opt.hint }}</p>
              </div>
              <UiCrystalButton
                :variant="opt.value"
                :shape="state.buttonShape"
                :magnetic="false"
                size="sm"
                class="pointer-events-none shrink-0"
              >
                CTA
              </UiCrystalButton>
            </button>
          </div>
        </div>

        <div class="space-y-2">
          <p class="font-mono text-[11px] font-medium text-(--ink-muted)">Secondary CTA Style</p>
          <div class="grid grid-cols-2 gap-1.5">
            <button
              v-for="opt in BUTTON_VARIANT_OPTIONS"
              :key="`sec-${opt.value}`"
              type="button"
              class="rounded-xl border px-2.5 py-2 text-left text-xs transition-all cursor-pointer"
              :class="
                state.secondaryButton === opt.value
                  ? 'border-(--accent-primary) bg-(--glass-bg-strong) font-semibold text-(--accent-primary)'
                  : 'border-(--glass-border) bg-(--surface-subtle)/40 text-(--ink-secondary)'
              "
              @click="emit('update:state', { secondaryButton: opt.value })"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>

        <button
          type="button"
          class="glass-panel flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 font-mono text-xs text-(--ink-primary) cursor-pointer"
          @click="emit('update:state', { buttonMagnetic: !state.buttonMagnetic })"
        >
          <span>Magnetic Pull Hover</span>
          <span class="text-(--accent-primary)">{{ state.buttonMagnetic ? 'ON' : 'OFF' }}</span>
        </button>
      </div>

      <!-- Standard Single-Variant Picker for all other slots -->
      <div v-else-if="isSingleOptionSlot(activeSlot)" class="space-y-2.5">
        <button
          v-for="opt in singleOptionsMap[activeSlot]"
          :key="opt.value"
          type="button"
          class="w-full rounded-2xl border p-3 text-left transition-all cursor-pointer"
          :class="
            state[activeSlot] === opt.value
              ? 'border-(--accent-primary) bg-(--glass-bg-strong) shadow-[0_8px_20px_-10px_var(--accent-glow)]'
              : 'border-(--glass-border) bg-(--surface-subtle)/40 hover:border-(--glass-border-accent)'
          "
          @click="selectSingleOption(activeSlot, opt.value)"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="font-display text-xs font-bold text-(--ink-primary)">
              {{ opt.label }}
            </span>
            <span
              class="font-mono text-[10px]"
              :class="state[activeSlot] === opt.value ? 'text-(--accent-primary)' : 'text-(--ink-muted)'"
            >
              {{ state[activeSlot] === opt.value ? 'ACTIVE' : opt.value }}
            </span>
          </div>
          <p class="mt-1 text-[11px] text-(--ink-secondary)">{{ opt.hint }}</p>
        </button>

        <!-- Extra Toggles Contextual to Specific Slots -->
        <div v-if="activeSlot === 'hero'" class="space-y-2.5 pt-1">
          <p class="font-mono text-[11px] font-medium text-(--ink-muted)">
            3D Model (Three.js)
          </p>
          <div class="grid grid-cols-2 gap-1.5">
            <button
              v-for="sceneOpt in THREE_SCENE_OPTIONS"
              :key="sceneOpt.value"
              type="button"
              class="rounded-xl border px-2.5 py-2 text-left transition-all cursor-pointer"
              :class="
                state.threeScene === sceneOpt.value
                  ? 'border-(--accent-primary) bg-(--glass-bg-strong) font-semibold text-(--accent-primary)'
                  : 'border-(--glass-border) bg-(--surface-subtle)/40 text-(--ink-secondary) hover:border-(--glass-border-accent)'
              "
              @click="emit('update:state', { threeScene: sceneOpt.value })"
            >
              <p class="font-display text-[11px]">{{ sceneOpt.label }}</p>
            </button>
          </div>

          <button
            type="button"
            class="glass-panel flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 font-mono text-xs text-(--ink-primary) cursor-pointer"
            @click="emit('update:state', { show3dOrb: !state.show3dOrb })"
          >
            <span>Three.js 3D Stage</span>
            <span class="text-(--accent-primary)">{{ state.show3dOrb ? 'ENABLED' : 'HIDDEN' }}</span>
          </button>
        </div>

        <button
          v-if="activeSlot === 'badge'"
          type="button"
          class="glass-panel flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 font-mono text-xs text-(--ink-primary) cursor-pointer"
          @click="emit('update:state', { badgePulse: !state.badgePulse })"
        >
          <span>Beacon Pulse</span>
          <span class="text-(--accent-primary)">{{ state.badgePulse ? 'ON' : 'OFF' }}</span>
        </button>

        <button
          v-if="activeSlot === 'card'"
          type="button"
          class="glass-panel flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 font-mono text-xs text-(--ink-primary) cursor-pointer"
          @click="emit('update:state', { cardInteractive: !state.cardInteractive })"
        >
          <span>Pointer Specular Sheen</span>
          <span class="text-(--accent-primary)">{{ state.cardInteractive ? 'ON' : 'OFF' }}</span>
        </button>

        <button
          v-if="activeSlot === 'card' || activeSlot === 'motion'"
          type="button"
          class="glass-panel flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 font-mono text-xs text-(--ink-primary) cursor-pointer"
          @click="emit('update:state', { cardTilt: !state.cardTilt })"
        >
          <span>Card 3D Tilt (GSAP)</span>
          <span class="text-(--accent-primary)">{{ state.cardTilt ? 'ON' : 'OFF' }}</span>
        </button>

        <UiCrystalButton
          v-if="activeSlot === 'motion'"
          variant="crystal"
          size="sm"
          class="w-full"
          @click="emit('replay-motion')"
        >
          Replay Page Motion
        </UiCrystalButton>

        <UiCrystalButton
          v-if="activeSlot === 'modal'"
          variant="crystal"
          size="sm"
          class="w-full"
          @click="emit('open-modal-preview')"
        >
          Open Live {{ state.modal }} Overlay
        </UiCrystalButton>
      </div>
    </div>
  </aside>
</template>
