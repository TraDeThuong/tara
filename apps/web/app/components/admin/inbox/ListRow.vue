<script setup lang="ts">
import type { ContactMessageDto } from '@tara/contracts';
import { formatDateTime } from '~/utils/format';

defineProps<{
  message: ContactMessageDto;
  busy?: boolean;
}>();

const emit = defineEmits<{
  open: [];
  toggleRead: [];
  delete: [];
}>();
</script>

<template>
  <div
    class="group flex flex-col gap-3 rounded-xl px-3 py-3.5 transition-colors hover:bg-(--surface-subtle)/60 sm:flex-row sm:items-center sm:justify-between"
    :class="!message.isRead ? 'bg-(--accent-primary)/5' : ''"
  >
    <button
      type="button"
      class="flex min-w-0 flex-1 cursor-pointer items-start gap-3 text-left"
      @click="emit('open')"
    >
      <span class="mt-1.5 flex h-2.5 w-2.5 shrink-0 items-center justify-center">
        <span
          v-if="!message.isRead"
          class="h-2.5 w-2.5 rounded-full bg-(--accent-primary) shadow-[0_0_8px_var(--accent-primary)]"
          title="Unread message"
        />
        <span
          v-else
          class="h-2 w-2 rounded-full border border-(--glass-border-accent)"
          title="Read message"
        />
      </span>

      <div class="min-w-0 flex-1 space-y-1">
        <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span
            class="truncate text-sm"
            :class="!message.isRead ? 'font-bold text-(--ink-primary)' : 'font-medium text-(--ink-secondary)'"
          >
            {{ message.senderName }}
          </span>
          <span class="truncate font-mono text-xs text-(--ink-muted)">
            &lt;{{ message.senderEmail }}&gt;
          </span>
          <UBadge
            :color="!message.isRead ? 'primary' : 'neutral'"
            variant="soft"
            size="xs"
            class="font-mono text-[10px] uppercase"
          >
            {{ message.isRead ? 'Read' : 'Unread' }}
          </UBadge>
        </div>

        <p
          class="truncate text-sm"
          :class="!message.isRead ? 'font-semibold text-(--ink-primary)' : 'text-(--ink-primary)'"
        >
          {{ message.subject }}
        </p>

        <p class="line-clamp-1 text-xs text-(--ink-muted)">
          {{ message.message }}
        </p>
      </div>
    </button>

    <div class="flex shrink-0 items-center justify-between gap-2 pl-5 sm:justify-end sm:pl-0">
      <span class="font-mono text-[11px] text-(--ink-muted)">
        {{ formatDateTime(message.createdAt) }}
      </span>

      <div class="flex items-center gap-1">
        <UButton
          size="xs"
          color="neutral"
          variant="ghost"
          icon="i-lucide-eye"
          title="Open message"
          aria-label="Open message"
          @click="emit('open')"
        />
        <UButton
          size="xs"
          color="neutral"
          variant="ghost"
          :icon="message.isRead ? 'i-lucide-mail' : 'i-lucide-mail-open'"
          :title="message.isRead ? 'Mark as unread' : 'Mark as read'"
          :aria-label="message.isRead ? 'Mark as unread' : 'Mark as read'"
          :loading="busy"
          @click="emit('toggleRead')"
        />
        <UButton
          size="xs"
          color="error"
          variant="ghost"
          icon="i-lucide-trash-2"
          title="Delete message"
          aria-label="Delete message"
          :loading="busy"
          @click="emit('delete')"
        />
      </div>
    </div>
  </div>
</template>
