<script setup lang="ts">
interface ColorTokenSpec {
  variable: string;
  lightValue: string;
  darkValue: string;
  role: string;
}

interface ColorTokenGroup {
  group: string;
  items: ColorTokenSpec[];
}

const tokenGroups: ColorTokenGroup[] = [
  {
    group: 'Surfaces & Glass',
    items: [
      {
        variable: '--surface-canvas',
        lightValue: '#F3F8FD',
        darkValue: '#070C18',
        role: 'Base page background canvas',
      },
      {
        variable: '--surface-subtle',
        lightValue: '#E6F0FA',
        darkValue: '#0E172B',
        role: 'Secondary band / recessed backdrop',
      },
      {
        variable: '--glass-bg',
        lightValue: 'rgba(255,255,255,0.62)',
        darkValue: 'rgba(15,24,46,0.58)',
        role: 'Standard frosted glass card surface',
      },
      {
        variable: '--glass-bg-strong',
        lightValue: 'rgba(255,255,255,0.82)',
        darkValue: 'rgba(19,31,58,0.78)',
        role: 'Sticky header, modals & Admin surfaces',
      },
      {
        variable: '--glass-border',
        lightValue: 'rgba(148,197,238,0.45)',
        darkValue: 'rgba(125,211,252,0.18)',
        role: 'Crisp 1px frosted border',
      },
      {
        variable: '--glass-border-accent',
        lightValue: 'rgba(56,189,248,0.55)',
        darkValue: 'rgba(103,232,249,0.42)',
        role: 'HUD corner reticles & hover edge',
      },
    ],
  },
  {
    group: 'Ink & Readability',
    items: [
      {
        variable: '--ink-primary',
        lightValue: '#0F1B2D',
        darkValue: '#EEF5FF',
        role: 'Primary headings & high-contrast body text',
      },
      {
        variable: '--ink-secondary',
        lightValue: '#334766',
        darkValue: '#B8CBE3',
        role: 'Supporting descriptions & summaries',
      },
      {
        variable: '--ink-muted',
        lightValue: '#647A99',
        darkValue: '#7A90B2',
        role: 'Captions, dates & HUD micro-labels',
      },
    ],
  },
  {
    group: 'Crystal & Cosmic Accents',
    items: [
      {
        variable: '--accent-primary',
        lightValue: '#0284C7',
        darkValue: '#38BDF8',
        role: 'Primary CTA, active focus & links',
      },
      {
        variable: '--accent-secondary',
        lightValue: '#6366F1',
        darkValue: '#A78BFA',
        role: 'Iridescent gradient stop & prism highlights',
      },
      {
        variable: '--accent-glow',
        lightValue: 'rgba(56,189,248,0.24)',
        darkValue: 'rgba(56,189,248,0.30)',
        role: 'Ambient halo & pointer specular sheen',
      },
    ],
  },
  {
    group: 'Semantic Status',
    items: [
      {
        variable: '--status-success',
        lightValue: '#059669',
        darkValue: '#34D399',
        role: 'PUBLISHED, healthy & connected states',
      },
      {
        variable: '--status-warning',
        lightValue: '#D97706',
        darkValue: '#FBBF24',
        role: 'DRAFT, EXPLORING & caution states',
      },
      {
        variable: '--status-danger',
        lightValue: '#DC2626',
        darkValue: '#F87171',
        role: 'Validation errors & destructive actions',
      },
    ],
  },
];

const copiedVar = ref<string | null>(null);
let copyTimer: ReturnType<typeof setTimeout> | null = null;

async function copyToken(variable: string) {
  if (!import.meta.client || !navigator?.clipboard) {
    return;
  }
  const snippet = `var(${variable})`;
  try {
    await navigator.clipboard.writeText(snippet);
    copiedVar.value = variable;
    if (copyTimer) {
      clearTimeout(copyTimer);
    }
    copyTimer = setTimeout(() => {
      copiedVar.value = null;
    }, 1500);
  } catch {
    // Ignore clipboard permission errors in restricted environments
  }
}

onUnmounted(() => {
  if (copyTimer) {
    clearTimeout(copyTimer);
  }
});
</script>

<template>
  <div class="space-y-8">
    <UiSectionHeader
      eyebrow="01 // Color System"
      title="Crystal Light & Cosmic Ice Tokens"
      subtitle="Click any token card to copy its CSS variable expression. Swatches reflect the active theme in real time."
    />

    <div class="space-y-6">
      <div v-for="group in tokenGroups" :key="group.group" class="space-y-3">
        <h3 class="font-mono text-xs font-medium uppercase tracking-[0.16em] text-(--ink-muted)">
          {{ group.group }}
        </h3>

        <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <button
            v-for="token in group.items"
            :key="token.variable"
            type="button"
            class="glass-panel group flex items-start gap-3.5 rounded-2xl p-4 text-left transition-all hover:border-(--glass-border-accent) cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent-primary)"
            @click="copyToken(token.variable)"
          >
            <span
              class="mt-0.5 h-10 w-10 shrink-0 rounded-xl border border-(--glass-border) shadow-sm"
              :style="{ background: `var(${token.variable})` }"
            />
            <div class="min-w-0 flex-1 space-y-1">
              <div class="flex items-center justify-between gap-2">
                <code class="truncate font-mono text-xs font-medium text-(--ink-primary)">
                  {{ token.variable }}
                </code>
                <span class="font-mono text-[10px] text-(--accent-primary)">
                  {{ copiedVar === token.variable ? 'Copied' : 'Copy' }}
                </span>
              </div>
              <p class="text-xs text-(--ink-secondary)">
                {{ token.role }}
              </p>
              <p class="font-mono text-[10px] text-(--ink-muted)">
                Light: {{ token.lightValue }} · Dark: {{ token.darkValue }}
              </p>
            </div>
          </button>
        </div>
      </div>
    </div>

    <UiGlassCard variant="subtle" padding="md">
      <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div class="space-y-1">
          <p class="font-mono text-xs font-medium text-(--accent-primary)">
            @nuxt/ui v4 Admin Synchronization (app/app.config.ts)
          </p>
          <p class="text-xs text-(--ink-secondary)">
            Admin CMS inside <code class="font-mono">layouts/admin.vue</code> binds
            <code class="font-mono">primary: 'sky'</code> and <code class="font-mono">neutral: 'slate'</code>
            without pulling <code class="font-mono">&lt;UApp&gt;</code> portals into Public pages.
          </p>
        </div>
        <div class="flex items-center gap-2">
          <UiStatusBadge label="primary: sky" tone="accent" />
          <UiStatusBadge label="neutral: slate" tone="neutral" />
        </div>
      </div>
    </UiGlassCard>
  </div>
</template>
