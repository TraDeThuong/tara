<script setup lang="ts">
definePageMeta({
  layout: 'design-system',
});

if (!import.meta.dev) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Page Not Found',
  });
}

useSeoMeta({
  title: 'TARA — Design System & UI Catalog',
  robots: 'noindex, nofollow',
});

const sections = [
  { id: 'ds-overview', label: 'Architecture' },
  { id: 'ds-colors', label: 'Colors' },
  { id: 'ds-typography', label: 'Typography' },
  { id: 'ds-glass', label: 'Glass Surfaces' },
  { id: 'ds-components', label: 'Components (12)' },
  { id: 'ds-motion-3d', label: '3D & Motion' },
  { id: 'ds-utilities', label: 'Utilities' },
];
</script>

<template>
  <div>
    <div class="sticky top-14 z-30 border-b border-(--glass-border) bg-(--glass-bg)/80 backdrop-blur-md">
      <nav
        aria-label="Design system sections"
        class="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8"
      >
        <div class="flex items-center gap-1 overflow-x-auto">
          <a
            v-for="item in sections"
            :key="item.id"
            :href="`#${item.id}`"
            class="shrink-0 rounded-lg px-3 py-1 font-mono text-xs text-(--ink-secondary) transition-colors hover:bg-(--glass-bg-strong) hover:text-(--ink-primary)"
          >
            {{ item.label }}
          </a>
        </div>

        <UiCrystalButton
          to="/design-system/studio"
          variant="crystal"
          size="sm"
          class="hidden shrink-0 sm:inline-flex"
        >
          Open Studio →
        </UiCrystalButton>
      </nav>
    </div>

    <UiSectionFrame id="ds-overview" max-width="wide" spacious>
      <DesignSystemDsHeroOverview />
    </UiSectionFrame>

    <UiSectionFrame id="ds-colors" max-width="wide">
      <DesignSystemDsColorTokens />
    </UiSectionFrame>

    <UiSectionFrame id="ds-typography" max-width="wide">
      <DesignSystemDsTypography />
    </UiSectionFrame>

    <UiSectionFrame id="ds-glass" max-width="wide">
      <DesignSystemDsGlassMaterials />
    </UiSectionFrame>

    <UiSectionFrame id="ds-components" max-width="wide">
      <DesignSystemDsComponentGallery />
    </UiSectionFrame>

    <UiSectionFrame id="ds-motion-3d" max-width="wide">
      <DesignSystemDsMotionAndThree />
    </UiSectionFrame>

    <UiSectionFrame id="ds-utilities" max-width="wide">
      <DesignSystemDsUtilitiesPreview />
    </UiSectionFrame>
  </div>
</template>
