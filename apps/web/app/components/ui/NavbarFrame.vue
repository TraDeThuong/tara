<script setup lang="ts">
export type NavbarFrameStyle =
  | 'floating-glass'
  | 'hud-bar'
  | 'pill-dock'
  | 'minimal-clean';

export interface NavbarLinkItem {
  label: string;
  href: string;
}

const props = withDefaults(
  defineProps<{
    styleVariant?: NavbarFrameStyle;
    brand?: string;
    links?: NavbarLinkItem[];
  }>(),
  {
    styleVariant: 'floating-glass',
    brand: 'BRAND',
    links: () => [
      { label: 'Overview', href: '#overview' },
      { label: 'Modules', href: '#modules' },
      { label: 'Timeline', href: '#timeline' },
      { label: 'Contact', href: '#contact' },
    ],
  },
);

const containerClass = computed(() => {
  switch (props.styleVariant) {
    case 'hud-bar':
      return 'glass-panel glass-hud-frame rounded-xl px-4 sm:px-5';
    case 'pill-dock':
      return 'glass-crystal mx-auto max-w-3xl rounded-full px-5 sm:px-6';
    case 'minimal-clean':
      return 'border-b border-(--glass-border) bg-transparent px-2';
    case 'floating-glass':
    default:
      return 'glass-panel-strong rounded-2xl px-4 sm:px-5';
  }
});
</script>

<template>
  <div
    class="flex h-14 items-center justify-between gap-4 transition-all duration-300"
    :class="containerClass"
  >
    <div class="flex items-center gap-2.5 font-display text-xs font-bold tracking-[0.14em] text-(--ink-primary) sm:text-sm">
      <span
        aria-hidden="true"
        class="h-2.5 w-2.5 rotate-45 rounded-[2px] bg-gradient-to-br from-(--accent-primary) to-(--accent-secondary)"
      />
      <span>{{ brand }}</span>
    </div>

    <nav aria-label="Preview navigation" class="hidden items-center gap-1 md:flex">
      <a
        v-for="link in links"
        :key="link.label"
        :href="link.href"
        class="rounded-lg px-3 py-1.5 text-xs font-medium text-(--ink-secondary) transition-colors hover:bg-(--glass-bg) hover:text-(--ink-primary)"
        @click.prevent
      >
        {{ link.label }}
      </a>
    </nav>

    <div class="flex items-center gap-2">
      <slot name="actions">
        <UiCrystalButton variant="glass" size="sm" :shape="styleVariant === 'pill-dock' ? 'pill' : 'soft'">
          Action
        </UiCrystalButton>
      </slot>
    </div>
  </div>
</template>
