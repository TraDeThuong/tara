<script setup lang="ts">
/**
 * Portal-free ATS print view (`layouts/print.vue`, no `<UApp>`): renders the saved
 * CV version with selectable text for Browser Print-to-PDF (`DEC-014`, `DEC-039`).
 */
definePageMeta({
  layout: 'print',
  middleware: 'auth',
});

const route = useRoute();
const careerAi = useCareerAi();
const versionId = computed(() => String(route.params.versionId));

const { data: cv, error } = await useAsyncData(
  () => `admin-career-ai-cv-print-${versionId.value}`,
  () => careerAi.getCv(versionId.value),
);

useHead(() => ({
  // Browsers use the document title as the default PDF file name.
  title: cv.value
    ? `${cv.value.contentJson.header.fullName} - CV - ${cv.value.title}`
    : 'Tailored CV',
  meta: [{ name: 'robots', content: 'noindex, nofollow' }],
}));

const printing = ref(false);

async function handlePrint() {
  if (!cv.value || printing.value) return;
  printing.value = true;
  try {
    window.print();
    // Recording the export is best-effort; it must never block printing.
    await careerAi.recordCvExport(cv.value.id, 'PRINT_PDF').catch(() => {});
  } finally {
    printing.value = false;
  }
}

onMounted(() => {
  if (route.query.autoprint === '1' && cv.value) {
    // Let fonts/layout settle before opening the print dialog.
    window.setTimeout(handlePrint, 300);
  }
});
</script>

<template>
  <div class="min-h-screen bg-neutral-100 py-6 print:bg-white print:py-0">
    <div
      class="no-print mx-auto mb-4 flex w-full max-w-[210mm] flex-wrap items-center justify-between gap-3 px-4 text-sm text-neutral-700 sm:px-0"
    >
      <NuxtLink
        :to="`/admin/career-ai/cvs/${versionId}`"
        class="inline-flex items-center gap-1.5 rounded-md border border-neutral-300 bg-white px-3 py-1.5 font-medium text-neutral-800 hover:bg-neutral-50"
      >
        ← Back to CV Studio
      </NuxtLink>
      <p class="hidden text-xs text-neutral-500 md:block">
        In the print dialog choose “Save as PDF”, paper A4, and disable headers &amp; footers.
      </p>
      <button
        type="button"
        class="inline-flex items-center gap-1.5 rounded-md bg-neutral-900 px-3 py-1.5 font-medium text-white hover:bg-neutral-700 disabled:opacity-60"
        :disabled="!cv || printing"
        @click="handlePrint"
      >
        Print / Save as PDF
      </button>
    </div>

    <p
      v-if="error || !cv"
      class="no-print mx-auto max-w-[210mm] rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
    >
      This CV version could not be loaded. It may have been deleted.
    </p>

    <div
      v-else
      class="cv-sheet mx-auto w-full max-w-[210mm] bg-white px-[14mm] py-[12mm] shadow-sm ring-1 ring-neutral-200"
    >
      <CvDocument :content="cv.contentJson" :template="cv.templateId" />
    </div>
  </div>
</template>
