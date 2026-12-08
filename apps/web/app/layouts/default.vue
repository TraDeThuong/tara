<template>
  <div class="crystal-ambient-bg relative flex min-h-screen flex-col text-(--ink-primary)">
    <PublicAmbientBackdrop />

    <PublicSiteHeader class="relative z-20" data-site-header />

    <main class="relative z-10 flex-1">
      <slot />
    </main>

    <PublicSiteFooter class="relative z-10" data-site-footer />

    <UiSystemFeedback />
  </div>
</template>
