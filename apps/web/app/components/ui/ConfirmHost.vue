<script setup lang="ts">
const { state, confirmAction, cancelAction } = useConfirm();
</script>

<template>
  <UiConfirmModal
    :open="state.open"
    :title="state.options?.title ?? ''"
    :description="state.options?.description"
    :eyebrow="state.options?.eyebrow"
    :tone="state.options?.tone ?? 'danger'"
    :confirm-label="state.options?.confirmLabel ?? 'Confirm'"
    :cancel-label="state.options?.cancelLabel ?? 'Cancel'"
    :loading="state.loading"
    @confirm="confirmAction"
    @cancel="cancelAction"
  />
</template>
