<script setup lang="ts">
import type { GlassCardVariant } from '~/components/ui/GlassCard.vue';

const pointerSheenEnabled = ref(true);

const cardVariants: Array<{
  variant: GlassCardVariant;
  label: string;
  description: string;
}> = [
  {
    variant: 'crystal',
    label: 'Crystal (Soft Multi-Layer)',
    description: 'Luminous frosted glass with specular top highlight and deep soft shadow.',
  },
  {
    variant: 'hud',
    label: 'HUD Frame (Angular Reticles)',
    description: 'Precision corner reticles with crisp cyan-accented 1px borders.',
  },
  {
    variant: 'prism',
    label: 'Holographic Prism Border',
    description: 'Iridescent cyan-to-indigo/violet border mask for focal showcases.',
  },
  {
    variant: 'chamfer',
    label: 'Sci-Fi Chamfered Cut',
    description: '45-degree clipped corners blending futuristic hardware geometry with glass.',
  },
  {
    variant: 'elevated',
    label: 'Elevated 3D Slab',
    description: 'Architectural stacked-depth ledge evoking the crystal pedestal moodboard.',
  },
  {
    variant: 'wire',
    label: 'Wireframe / Recessed',
    description: 'Low-contrast translucent panel for nested metadata and diagnostics.',
  },
];
</script>

<template>
  <div class="space-y-8">
    <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <UiSectionHeader
        eyebrow="03 // Shape & Materiality"
        title="6 Glass & Geometric Surface Styles (Angular × Soft)"
        subtitle="Compare soft organic glass, holographic prism borders, elevated 3D slabs, and angular chamfered HUD frames."
        class="mb-0!"
      />

      <button
        type="button"
        class="glass-panel inline-flex items-center gap-2 self-start rounded-xl px-3.5 py-2 font-mono text-xs text-(--ink-primary) transition-colors hover:border-(--glass-border-accent) cursor-pointer"
        @click="pointerSheenEnabled = !pointerSheenEnabled"
      >
        <span
          class="h-2 w-2 rounded-full"
          :class="pointerSheenEnabled ? 'bg-(--status-success)' : 'bg-(--ink-muted)'"
        />
        <span>Pointer Sheen: {{ pointerSheenEnabled ? 'ON' : 'OFF' }}</span>
      </button>
    </div>

    <div
      class="relative overflow-hidden rounded-3xl border border-(--glass-border) p-6 sm:p-8"
      style="background: radial-gradient(circle at 16% 22%, rgba(56, 189, 248, 0.25), transparent 48%), radial-gradient(circle at 84% 78%, rgba(99, 102, 241, 0.22), transparent 50%), var(--surface-subtle);"
    >
      <div class="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        <UiGlassCard
          v-for="item in cardVariants"
          :key="item.variant"
          :variant="item.variant"
          padding="md"
          :interactive="pointerSheenEnabled"
        >
          <div class="space-y-2">
            <p class="font-mono text-[11px] uppercase tracking-wider text-(--accent-primary)">
              variant=&quot;{{ item.variant }}&quot;
            </p>
            <h3 class="font-display text-sm font-bold text-(--ink-primary)">
              {{ item.label }}
            </h3>
            <p class="text-xs leading-relaxed text-(--ink-secondary)">
              {{ item.description }}
            </p>
          </div>
        </UiGlassCard>
      </div>
    </div>
  </div>
</template>
