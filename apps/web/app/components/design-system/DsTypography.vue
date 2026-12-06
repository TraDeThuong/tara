<script setup lang="ts">
const typeScale = [
  {
    role: 'Hero Display',
    token: 'font-display · Orbitron 800',
    sample: 'CRYSTAL INTERFACE',
    sampleClass: 'font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-crystal',
  },
  {
    role: 'Section H2',
    token: 'font-display · Orbitron 700',
    sample: 'Modular System Architecture',
    sampleClass: 'font-display text-xl sm:text-2xl font-bold tracking-tight text-(--ink-primary)',
  },
  {
    role: 'Card Title H3',
    token: 'font-sans · Plus Jakarta Sans 600',
    sample: 'Evidence-Mapped Compatibility Report',
    sampleClass: 'font-sans text-lg font-semibold text-(--ink-primary)',
  },
  {
    role: 'Body Copy',
    token: 'font-sans · Plus Jakarta Sans 400 (max-w-prose)',
    sample:
      'Designed for international engineering recruiters: generous line-height (1.65), calm measure (65ch–75ch), and high legibility across frosted glass panels.',
    sampleClass: 'font-sans max-w-prose text-sm sm:text-base leading-relaxed text-(--ink-secondary)',
  },
  {
    role: 'HUD / Technical Meta',
    token: 'font-mono · JetBrains Mono 500',
    sample: 'TS 7.0 · NUXT 4.7 · POSTGRES 16 · DEC-043',
    sampleClass: 'font-mono text-xs tracking-wider text-(--accent-primary)',
  },
];
</script>

<template>
  <div class="space-y-8">
    <UiSectionHeader
      eyebrow="02 // Typography System"
      title="Three Intentional Type Roles (@nuxt/fonts)"
      subtitle="Orbitron for futuristic focal display, Plus Jakarta Sans for readable prose and CMS tables, and JetBrains Mono for technical HUD telemetry."
    />

    <div class="grid gap-4 md:grid-cols-3">
      <UiGlassCard variant="soft" padding="md">
        <div class="space-y-2">
          <p class="font-mono text-[11px] uppercase tracking-wider text-(--accent-primary)">
            Display // Orbitron
          </p>
          <p class="font-display text-2xl font-bold text-(--ink-primary)">
            Aa Bb Cc 0123
          </p>
          <p class="text-xs text-(--ink-secondary)">
            Weights 600, 700, 800. Reserved for brand mark, Hero statement, and section headers.
          </p>
        </div>
      </UiGlassCard>

      <UiGlassCard variant="soft" padding="md">
        <div class="space-y-2">
          <p class="font-mono text-[11px] uppercase tracking-wider text-(--accent-primary)">
            Body &amp; UI // Plus Jakarta Sans
          </p>
          <p class="font-sans text-2xl font-semibold text-(--ink-primary)">
            Aa Bb Cc 0123
          </p>
          <p class="text-xs text-(--ink-secondary)">
            Weights 400–700. Primary reading voice for bio, work experience, projects, and Admin CMS.
          </p>
        </div>
      </UiGlassCard>

      <UiGlassCard variant="soft" padding="md">
        <div class="space-y-2">
          <p class="font-mono text-[11px] uppercase tracking-wider text-(--accent-primary)">
            Technical // JetBrains Mono
          </p>
          <p class="font-mono text-2xl font-medium text-(--ink-primary)">
            Aa Bb Cc 0123
          </p>
          <p class="text-xs text-(--ink-secondary)">
            Weights 400–500. Skill tiers, dates, version tags, and JSON/revision inspection.
          </p>
        </div>
      </UiGlassCard>
    </div>

    <UiGlassCard variant="hud" padding="lg">
      <div class="divide-y divide-(--glass-border)">
        <div
          v-for="row in typeScale"
          :key="row.role"
          class="flex flex-col gap-2 py-4 first:pt-0 last:pb-0 lg:flex-row lg:items-baseline lg:gap-8"
        >
          <div class="w-full shrink-0 lg:w-64">
            <p class="text-xs font-semibold text-(--ink-primary)">{{ row.role }}</p>
            <p class="font-mono text-[11px] text-(--ink-muted)">{{ row.token }}</p>
          </div>
          <p :class="row.sampleClass">
            {{ row.sample }}
          </p>
        </div>
      </div>
    </UiGlassCard>
  </div>
</template>
