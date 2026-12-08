import type {
  ApiSuccessResponse,
  ContactMessageDto,
  CreateContactBody,
  CreateContactResponse,
} from '@tara/contracts';

/**
 * Public Contact submission & Admin Inbox API composable backed by `useApi()`.
 */
export function useContact() {
  const api = useApi();
  const unreadCount = useState<number>('admin-inbox-unread-count', () => 0);

  async function submitPublicContact(body: CreateContactBody): Promise<CreateContactResponse> {
    return api.requestData<CreateContactResponse>('/api/v1/public/contact', {
      method: 'POST',
      body,
    });
  }

  async function listAdminMessages(params?: {
    isRead?: boolean;
    page?: number;
    limit?: number;
  }): Promise<ApiSuccessResponse<ContactMessageDto[]>> {
    const response = await api.request<ContactMessageDto[]>('/api/v1/admin/contact-messages', {
      query: {
        page: params?.page ?? 1,
        limit: params?.limit ?? 10,
        ...(params?.isRead !== undefined ? { isRead: String(params.isRead) } : {}),
      },
    });

    if (typeof response.meta?.unreadCount === 'number') {
      unreadCount.value = response.meta.unreadCount;
    }

    return response;
  }

  async function refreshUnreadCount(): Promise<number> {
    try {
      const response = await api.request<ContactMessageDto[]>('/api/v1/admin/contact-messages', {
        query: {
          isRead: 'false',
          page: 1,
          limit: 1,
        },
      });
      const count = typeof response.meta?.unreadCount === 'number' ? response.meta.unreadCount : 0;
      unreadCount.value = count;
      return count;
    } catch {
      return unreadCount.value;
    }
  }

  async function getAdminMessage(id: string): Promise<ContactMessageDto> {
    return api.requestData<ContactMessageDto>(
      `/api/v1/admin/contact-messages/${encodeURIComponent(id)}`,
    );
  }

  async function markAdminMessageRead(id: string, isRead: boolean): Promise<ContactMessageDto> {
    return api.requestData<ContactMessageDto>(
      `/api/v1/admin/contact-messages/${encodeURIComponent(id)}/read`,
      {
        method: 'PATCH',
        body: { isRead },
      },
    );
  }

  async function deleteAdminMessage(id: string): Promise<void> {
    await api.requestRaw<void>(`/api/v1/admin/contact-messages/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  return {
    unreadCount,
    submitPublicContact,
    listAdminMessages,
    refreshUnreadCount,
    getAdminMessage,
    markAdminMessageRead,
    deleteAdminMessage,
  };
}
