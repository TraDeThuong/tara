<script setup lang="ts">
import { ChangePasswordBodySchema, PASSWORD_MIN_LENGTH } from '@tara/contracts';
import type { FormError } from '@nuxt/ui';
import { ApiClientError } from '~/types/api';

definePageMeta({
  layout: 'admin',
  middleware: 'auth',
});

useSeoMeta({
  title: 'Account & Security — TARA Admin',
  robots: 'noindex, nofollow',
});

const { user, changePassword } = useAuth();
const toast = useAppToast();

const form = useTemplateRef('form');
const saving = ref(false);
const formError = ref<string | null>(null);
const showPasswords = ref(false);

const state = reactive({
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
});

// The API contract (ChangePasswordBodySchema) covers policy; confirmation is a UI-only check.
function validateConfirm(values: Partial<typeof state>): FormError[] {
  if (values.confirmPassword && values.confirmPassword !== values.newPassword) {
    return [{ name: 'confirmPassword', message: 'Passwords do not match.' }];
  }
  if (!values.confirmPassword) {
    return [{ name: 'confirmPassword', message: 'Please confirm the new password.' }];
  }
  return [];
}

function resetForm() {
  state.currentPassword = '';
  state.newPassword = '';
  state.confirmPassword = '';
  form.value?.clear();
}

async function handleSubmit() {
  if (saving.value) return;
  formError.value = null;
  saving.value = true;

  try {
    await changePassword({
      currentPassword: state.currentPassword,
      newPassword: state.newPassword,
    });
    resetForm();
    toast.success('Password updated', 'Other devices have been signed out.');
  } catch (err) {
    if (err instanceof ApiClientError && err.code === 'INVALID_CURRENT_PASSWORD') {
      form.value?.setErrors([{ name: 'currentPassword', message: err.message }], 'currentPassword');
    } else {
      formError.value =
        err instanceof ApiClientError ? err.message : 'Unable to change password.';
    }
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="mx-auto max-w-2xl space-y-4 sm:space-y-6">
    <!-- Account summary -->
    <UiGlassCard variant="crystal" padding="none" class="p-4 sm:p-6">
      <div class="flex items-center gap-3.5">
        <div
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-(--glass-border-accent) bg-(--accent-primary)/15 font-display text-base font-bold text-(--accent-primary)"
          aria-hidden="true"
        >
          {{ user?.name?.charAt(0).toUpperCase() || 'A' }}
        </div>
        <div class="min-w-0 flex-1">
          <p class="truncate font-display text-base font-bold text-(--ink-primary)">{{ user?.name }}</p>
          <p class="truncate text-xs text-(--ink-muted)">{{ user?.email }}</p>
        </div>
        <UiStatusBadge v-if="user" :label="user.role" tone="accent" />
      </div>
    </UiGlassCard>

    <!-- Change password -->
    <UiGlassCard variant="crystal" padding="none" class="p-4 sm:p-8">
      <div class="space-y-5">
        <div class="border-b border-(--glass-border) pb-4">
          <p class="hidden font-mono text-xs uppercase tracking-[0.16em] text-(--accent-primary) sm:block">
            Security
          </p>
          <h1 class="font-display text-lg font-bold text-(--ink-primary) sm:text-xl">
            Change Password
          </h1>
          <p class="mt-1 text-xs text-(--ink-muted)">
            Changing your password signs out every other device.
          </p>
        </div>

        <UAlert
          v-if="formError"
          color="error"
          variant="soft"
          icon="i-lucide-alert-circle"
          title="Unable to change password"
          :description="formError"
        />

        <UForm
          ref="form"
          :schema="ChangePasswordBodySchema"
          :validate="validateConfirm"
          :state="state"
          class="space-y-4"
          @submit="handleSubmit"
        >
          <UFormField name="currentPassword" label="Current password" required>
            <UInput
              v-model="state.currentPassword"
              :type="showPasswords ? 'text' : 'password'"
              autocomplete="current-password"
              class="w-full"
            />
          </UFormField>

          <UFormField
            name="newPassword"
            label="New password"
            :hint="`At least ${PASSWORD_MIN_LENGTH} characters`"
            help="A passphrase of a few unrelated words works well."
            required
          >
            <UInput
              v-model="state.newPassword"
              :type="showPasswords ? 'text' : 'password'"
              autocomplete="new-password"
              class="w-full"
            />
          </UFormField>

          <UFormField name="confirmPassword" label="Confirm new password" required>
            <UInput
              v-model="state.confirmPassword"
              :type="showPasswords ? 'text' : 'password'"
              autocomplete="new-password"
              class="w-full"
            />
          </UFormField>

          <UCheckbox v-model="showPasswords" label="Show passwords" />

          <div class="flex justify-end border-t border-(--glass-border) pt-4">
            <UButton
              type="submit"
              color="primary"
              size="lg"
              icon="i-lucide-key-round"
              :loading="saving"
              class="w-full justify-center sm:w-auto"
            >
              Update Password
            </UButton>
          </div>
        </UForm>
      </div>
    </UiGlassCard>
  </div>
</template>
