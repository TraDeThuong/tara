<script setup lang="ts">
/** Custom crystal cursor. Logic: composables/useCrystalCursor.ts · Styles: assets/css/crystal-cursor.css */
const { rootRef, coreNodeRef, ringNodeRef } = useCrystalCursor();
</script>

<template>
  <Teleport to="body">
    <div
      ref="rootRef"
      aria-hidden="true"
      data-visible="false"
      data-state="default"
      data-pressed="false"
      class="tara-crystal-cursor pointer-events-none fixed inset-0 z-[2147483647] overflow-hidden select-none print:hidden"
    >
      <!-- Smooth Trailing Outer Ring / Frame -->
      <div ref="ringNodeRef" class="tara-cursor-ring-node">
        <div class="tara-cursor-ring">
          <span class="tara-cursor-tick tara-cursor-tick--top" />
          <span class="tara-cursor-tick tara-cursor-tick--bottom" />
        </div>
      </div>

      <!-- Zero-Latency Precision Core (Diamond / Pinpoint / Laser I-Beam) -->
      <div ref="coreNodeRef" class="tara-cursor-core-node">
        <div class="tara-cursor-core">
          <span class="tara-cursor-ibeam-cap tara-cursor-ibeam-cap--top" />
          <span class="tara-cursor-ibeam-cap tara-cursor-ibeam-cap--bottom" />
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style src="~/assets/css/crystal-cursor.css"></style>
