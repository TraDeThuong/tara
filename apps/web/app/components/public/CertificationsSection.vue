<script setup lang="ts">
import type { CertificationDto } from '@tara/contracts';

const props = defineProps<{
  certifications: CertificationDto[];
}>();

const activeIndex = ref(0);
const activeCert = computed(
  () => props.certifications[activeIndex.value] ?? props.certifications[0] ?? null,
);

const lightboxCert = ref<CertificationDto | null>(null);

watch(
  () => props.certifications.length,
  (length) => {
    if (activeIndex.value >= length) {
      activeIndex.value = 0;
    }
  },
);

function selectFolder(index: number) {
  if (index < 0 || index >= props.certifications.length) return;
  activeIndex.value = index;
}

function handleTablistKeydown(event: KeyboardEvent) {
  const total = props.certifications.length;
  if (total <= 1) return;

  if (event.key === 'ArrowDown') {
    event.preventDefault();
    selectFolder((activeIndex.value + 1) % total);
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    selectFolder((activeIndex.value - 1 + total) % total);
  } else if (event.key === 'Home') {
    event.preventDefault();
    selectFolder(0);
  } else if (event.key === 'End') {
    event.preventDefault();
    selectFolder(total - 1);
  }
}

function closeLightbox() {
  lightboxCert.value = null;
}

function handleWindowKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && lightboxCert.value) {
    closeLightbox();
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleWindowKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleWindowKeydown);
});
</script>

<template>
  <UiSectionFrame id="certifications" fullscreen max-width="wide">
    <UiSectionHeader
      eyebrow="05 // Certifications"
      title="Certifications"
      subtitle="Verified engineering credentials and technical specializations."
      style-variant="hud-split"
      class="mb-6!"
    />

    <div
      v-if="activeCert"
      class="grid items-start gap-8 lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,0.65fr)] lg:gap-10"
    >
      <!-- Left: Large Certification Detail Screen -->
      <div data-reveal class="relative min-w-0">
        <!-- Beam connecting folder stack to the detail screen (desktop) -->
        <span
          class="certs-beam pointer-events-none absolute top-28 left-full hidden h-px w-10 lg:block"
          aria-hidden="true"
        />

        <PublicCertificationsDetailScreen
          :cert="activeCert"
          :index="activeIndex"
          :total="certifications.length"
          @preview="lightboxCert = $event"
        />
      </div>

      <!-- Right: 1-Column Vertical Stack of Sculpted Folders -->
      <div
        data-reveal
        role="tablist"
        aria-label="Certifications"
        aria-orientation="vertical"
        class="flex flex-col gap-3 py-1 lg:max-w-[390px]"
        @keydown="handleTablistKeydown"
      >
        <PublicCertificationsFolderCard
          v-for="(cert, idx) in certifications"
          :key="cert.id"
          :cert="cert"
          :index="idx"
          :active="idx === activeIndex"
          @select="selectFolder(idx)"
        />
      </div>
    </div>

    <UiEmptyState
      v-else
      title="No certifications published"
      description="Verified credentials will show here once published."
    />

    <!-- Pure-Tailwind Certificate Lightbox -->
    <Teleport to="body">
      <div
        v-if="lightboxCert?.image?.publicUrl"
        role="dialog"
        aria-modal="true"
        :aria-label="`${lightboxCert.name} certificate preview`"
        class="fixed inset-0 z-50 flex items-center justify-center bg-(--overlay-scrim) p-4 backdrop-blur-md"
        @click.self="closeLightbox"
      >
        <div class="relative w-full max-w-3xl overflow-hidden glass-elevated rounded-2xl">
          <div class="flex items-center justify-between gap-4 border-b border-(--glass-border) px-5 py-3.5">
            <div class="min-w-0">
              <h4 class="truncate font-display text-base font-bold text-(--ink-primary)">
                {{ lightboxCert.name }}
              </h4>
              <p class="truncate text-xs text-(--accent-primary)">
                {{ lightboxCert.issuer }}
              </p>
            </div>
            <button
              type="button"
              aria-label="Close certificate preview"
              class="rounded-lg border border-(--glass-border) px-2.5 py-1 font-mono text-xs text-(--ink-secondary) transition hover:border-(--glass-border-accent) hover:text-(--ink-primary)"
              @click="closeLightbox"
            >
              ESC ✕
            </button>
          </div>

          <div class="flex max-h-[75vh] items-center justify-center bg-(--surface-subtle) p-4">
            <img
              :src="lightboxCert.image.publicUrl"
              :alt="`${lightboxCert.name} certificate`"
              class="max-h-[68vh] w-auto rounded-lg object-contain"
            />
          </div>

          <div
            v-if="lightboxCert.credentialUrl || lightboxCert.credentialId"
            class="flex flex-wrap items-center justify-between gap-2 border-t border-(--glass-border) px-5 py-3 text-xs text-(--ink-secondary)"
          >
            <span v-if="lightboxCert.credentialId" class="font-mono">
              ID: {{ lightboxCert.credentialId }}
            </span>
            <a
              v-if="lightboxCert.credentialUrl"
              :href="lightboxCert.credentialUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="font-mono text-(--accent-primary) underline underline-offset-4 hover:opacity-80"
            >
              Verify Credential ↗
            </a>
          </div>
        </div>
      </div>
    </Teleport>
  </UiSectionFrame>
</template>

<style scoped>
.certs-beam {
  background: linear-gradient(270deg, transparent, var(--accent-primary));
  box-shadow: 0 0 10px var(--accent-glow);
}
</style>
