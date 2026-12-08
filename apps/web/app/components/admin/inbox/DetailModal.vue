<script setup lang="ts">
import type { ContactMessageDto } from '@tara/contracts';
import { formatDateTime } from '~/utils/format';

const props = defineProps<{
  message: ContactMessageDto | null;
  busy?: boolean;
}>();

const emit = defineEmits<{
  close: [];
  toggleRead: [];
  delete: [];
}>();

const copiedEmail = ref(false);

const mailtoHref = computed(() => {
  if (!props.message) return '#';
  const subject = encodeURIComponent(`Re: ${props.message.subject}`);
  return `mailto:${props.message.senderEmail}?subject=${subject}`;
});

async function copyEmail() {
  if (!props.message || !import.meta.client) return;
  try {
    await navigator.clipboard.writeText(props.message.senderEmail);
    copiedEmail.value = true;
    setTimeout(() => {
      copiedEmail.value = false;
    }, 1500);
  } catch {
    copiedEmail.value = false;
  }
}
</script>

<template>
  <UModal
    :open="Boolean(message)"
    class="sm:max-w-2xl"
    @update:open="(val: boolean) => { if (!val) emit('close'); }"
  >
    <template #header>
      <div v-if="message" class="flex w-full flex-col gap-2 pr-6">
        <div class="flex flex-wrap items-center gap-2">
          <UBadge
            :color="message.isRead ? 'neutral' : 'primary'"
            variant="soft"
            size="xs"
            class="gap-1 font-mono uppercase"
          >
            <UIcon :name="message.isRead ? 'i-lucide-mail-open' : 'i-lucide-mail'" class="size-3.5" />
            {{ message.isRead ? 'Read' : 'Unread' }}
          </UBadge>

          <span class="inline-flex items-center gap-1 font-mono text-[11px] text-(--ink-muted)">
            <UIcon name="i-lucide-clock" class="size-3 opacity-70" />
            {{ formatDateTime(message.createdAt) }} UTC
          </span>
        </div>

        <h3 class="font-display text-lg font-bold text-(--ink-primary)">
          {{ message.subject }}
        </h3>

        <div class="flex flex-wrap items-center gap-2 text-xs text-(--ink-secondary)">
          <span class="font-semibold text-(--ink-primary)">{{ message.senderName }}</span>
          <span class="text-(--ink-muted)">·</span>
          <a
            :href="`mailto:${message.senderEmail}`"
            class="font-mono text-(--accent-primary) underline underline-offset-4"
          >
            {{ message.senderEmail }}
          </a>
          <button
            type="button"
            class="inline-flex cursor-pointer items-center gap-1 rounded-md border border-(--glass-border) px-2 py-0.5 font-mono text-[10px] text-(--ink-muted) transition-colors hover:border-(--glass-border-accent) hover:text-(--ink-primary)"
            @click="copyEmail"
          >
            <UIcon :name="copiedEmail ? 'i-lucide-check' : 'i-lucide-copy'" class="size-3" />
            {{ copiedEmail ? 'Copied' : 'Copy' }}
          </button>
        </div>
      </div>
    </template>

    <template #body>
      <div v-if="message" class="space-y-4">
        <div
          class="rounded-xl border border-(--glass-border) bg-(--surface-subtle)/65 p-4 text-sm leading-relaxed whitespace-pre-wrap break-words text-(--ink-primary)"
        >
          {{ message.message }}
        </div>

        <p v-if="message.readAt" class="font-mono text-[11px] text-(--ink-muted)">
          Marked read at {{ formatDateTime(message.readAt) }} UTC
        </p>
      </div>
    </template>

    <template #footer>
      <div v-if="message" class="flex w-full flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <UButton
            :href="mailtoHref"
            target="_blank"
            color="primary"
            variant="solid"
            icon="i-lucide-reply"
          >
            Reply via Email
          </UButton>
          <UButton
            color="neutral"
            variant="outline"
            :icon="message.isRead ? 'i-lucide-mail' : 'i-lucide-mail-open'"
            :loading="busy"
            @click="emit('toggleRead')"
          >
            {{ message.isRead ? 'Mark Unread' : 'Mark Read' }}
          </UButton>
        </div>

        <UButton
          color="error"
          variant="soft"
          icon="i-lucide-trash-2"
          :loading="busy"
          @click="emit('delete')"
        >
          Delete
        </UButton>
      </div>
    </template>
  </UModal>
</template>
