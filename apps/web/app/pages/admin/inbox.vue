<script setup lang="ts">
import type { ContactMessageDto } from '@tara/contracts';
import type { InboxReadFilter } from '~/components/admin/inbox/FilterBar.vue';

/**
 * Contact Inbox page — data loading, filter, read/unread toggle and delete handlers.
 * UI lives in `components/admin/inbox/*`: FilterBar · ListRow · Pagination · DetailModal.
 */
definePageMeta({
  layout: 'admin',
  middleware: 'auth',
});

useSeoMeta({
  title: 'Contact Inbox — TARA Admin',
  robots: 'noindex, nofollow',
});

const contact = useContact();
const toast = useAppToast();
const confirm = useConfirm();

const page = ref(1);
const PAGE_SIZE_OPTIONS = [10, 20, 50];
const limit = ref(10);
const readFilter = ref<InboxReadFilter>('ALL');
const selectedMessage = ref<ContactMessageDto | null>(null);
const busyId = ref<string | null>(null);

function toIsReadParam(filter: InboxReadFilter): boolean | undefined {
  if (filter === 'UNREAD') return false;
  if (filter === 'READ') return true;
  return undefined;
}

const {
  data: response,
  pending,
  refresh,
} = await useAsyncData(
  () => `admin-inbox-${readFilter.value}-${page.value}-${limit.value}`,
  () =>
    contact.listAdminMessages({
      page: page.value,
      limit: limit.value,
      isRead: toIsReadParam(readFilter.value),
    }),
  {
    watch: [readFilter, page, limit],
  },
);

watch([readFilter, limit], () => {
  page.value = 1;
});

const messages = computed(() => response.value?.data ?? []);
const total = computed(() => Number(response.value?.meta?.total ?? 0));
const unreadCount = computed(() => Number(response.value?.meta?.unreadCount ?? contact.unreadCount.value));
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit.value)));

async function openMessage(message: ContactMessageDto) {
  selectedMessage.value = message;
  if (!message.isRead) {
    try {
      const updated = await contact.markAdminMessageRead(message.id, true);
      selectedMessage.value = updated;
      await refresh();
    } catch (err) {
      toast.fromError(err, 'Failed to mark message as read');
    }
  }
}

async function handleToggleRead(message: ContactMessageDto) {
  if (busyId.value) return;
  busyId.value = message.id;
  try {
    const updated = await contact.markAdminMessageRead(message.id, !message.isRead);
    if (selectedMessage.value?.id === message.id) {
      selectedMessage.value = updated;
    }
    await refresh();
    toast.success(updated.isRead ? 'Marked as read' : 'Marked as unread');
  } catch (err) {
    toast.fromError(err, 'Failed to update message status');
  } finally {
    busyId.value = null;
  }
}

async function handleDelete(message: ContactMessageDto) {
  const confirmed = await confirm.open({
    eyebrow: 'Contact Inbox',
    title: 'Delete contact message?',
    description: `Remove the message "${message.subject}" from ${message.senderName}? This action cannot be undone.`,
    tone: 'danger',
    confirmLabel: 'Delete Message',
  });
  if (!confirmed) return;

  busyId.value = message.id;
  try {
    await contact.deleteAdminMessage(message.id);
    if (selectedMessage.value?.id === message.id) {
      selectedMessage.value = null;
    }
    await refresh();
    toast.success('Message deleted');
  } catch (err) {
    toast.fromError(err, 'Failed to delete message');
  } finally {
    busyId.value = null;
  }
}
</script>

<template>
  <div class="space-y-5">
    <AdminPageHeader
      title="Contact"
      title-accent="Inbox"
      description="Messages submitted from the public portfolio contact form. Instant Gmail alerts include a Reply-To header for direct replies."
    >
      <UButton
        variant="outline"
        color="neutral"
        icon="i-lucide-refresh-cw"
        :loading="pending"
        class="rounded-xl! border-(--glass-border) bg-(--glass-bg)/65 px-4! py-2! text-sm backdrop-blur-md"
        @click="refresh()"
      >
        Refresh
      </UButton>
    </AdminPageHeader>

    <AdminInboxFilterBar
      v-model:read-filter="readFilter"
      :total="total"
      :unread-count="unreadCount"
      :page="page"
      :total-pages="totalPages"
    />

    <UiGlassCard variant="crystal" padding="md">
      <UiLoading v-if="pending && !response" variant="section" label="Loading inbox messages..." />

      <UiEmptyState
        v-else-if="messages.length === 0"
        title="No messages found"
        description="Incoming recruiter and visitor messages from the public contact form will appear here."
      />

      <div v-else class="divide-y divide-(--glass-border)">
        <AdminInboxListRow
          v-for="msg in messages"
          :key="msg.id"
          :message="msg"
          :busy="busyId === msg.id"
          @open="openMessage(msg)"
          @toggle-read="handleToggleRead(msg)"
          @delete="handleDelete(msg)"
        />
      </div>

      <AdminInboxPagination
        v-if="total > 0"
        v-model:page="page"
        v-model:page-size="limit"
        :total="total"
        :page-size-options="PAGE_SIZE_OPTIONS"
      />
    </UiGlassCard>

    <AdminInboxDetailModal
      :message="selectedMessage"
      :busy="Boolean(selectedMessage && busyId === selectedMessage.id)"
      @close="selectedMessage = null"
      @toggle-read="selectedMessage && handleToggleRead(selectedMessage)"
      @delete="selectedMessage && handleDelete(selectedMessage)"
    />
  </div>
</template>
