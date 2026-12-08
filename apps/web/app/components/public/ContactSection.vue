<script setup lang="ts">
/** "06 // Connect" call-to-action block at the bottom of the home page. */
defineProps<{
  contactEmail?: string | null;
}>();
</script>

<template>
  <UiSectionFrame id="contact" fullscreen fit-footer>
    <UiSectionHeader
      eyebrow="06 // Connect"
      title="Get in Touch"
      subtitle="Interested in collaborating or discussing engineering roles? Reach out directly."
      style-variant="hud-split"
    />

    <UiGlassCard variant="prism" padding="lg" data-reveal>
      <div class="flex flex-col justify-between gap-6 md:flex-row md:items-center">
        <div class="space-y-2">
          <p class="font-display text-xl font-bold text-(--ink-primary)">
            Let's build something resilient together
          </p>
          <p class="max-w-xl text-sm leading-relaxed text-(--ink-secondary)">
            <template v-if="contactEmail">
              Direct email is open at
              <a
                :href="`mailto:${contactEmail}`"
                class="font-mono text-(--accent-primary) underline underline-offset-4"
              >
                {{ contactEmail }}
              </a>.
            </template>
            Interactive contact form with instant Admin Inbox delivery arrives in Step 3.6.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <UiCrystalButton
            v-if="contactEmail"
            :href="`mailto:${contactEmail}`"
            variant="primary"
            size="md"
          >
            Send Email ↗
          </UiCrystalButton>
          <UiCrystalButton href="#about" variant="glass" size="md">
            Back to Top
          </UiCrystalButton>
        </div>
      </div>
    </UiGlassCard>
  </UiSectionFrame>
</template>
