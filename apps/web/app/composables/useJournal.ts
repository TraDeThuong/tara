import type {
  CreateJournalPostBody,
  JournalPostDetailDto,
  JournalProfileDto,
  PublicJournalData,
  PublicJournalPostDetailData,
  UpdateJournalPostBody,
  UpdateJournalProfileBody,
} from '@tara/contracts';

/**
 * Journal Showcase & Blog API composable backed by `useApi()` and `@tara/contracts` DTOs.
 */
export function useJournal() {
  const api = useApi();

  // -------------------------------------------------------------------------
  // Public Endpoints (PUBLISHED only)
  // -------------------------------------------------------------------------

  async function getPublicJournal(): Promise<PublicJournalData> {
    return api.requestData<PublicJournalData>('/api/v1/public/journal');
  }

  async function getPublicJournalPostBySlug(slug: string): Promise<PublicJournalPostDetailData> {
    return api.requestData<PublicJournalPostDetailData>(
      `/api/v1/public/journal/posts/${encodeURIComponent(slug)}`,
    );
  }

  // -------------------------------------------------------------------------
  // Admin Journal Profile (Tab 1)
  // -------------------------------------------------------------------------

  async function getAdminJournalProfile(): Promise<JournalProfileDto | null> {
    return api.requestData<JournalProfileDto | null>('/api/v1/admin/journal/profile');
  }

  async function updateAdminJournalProfile(
    body: UpdateJournalProfileBody,
  ): Promise<JournalProfileDto> {
    return api.requestData<JournalProfileDto>('/api/v1/admin/journal/profile', {
      method: 'PUT',
      body,
    });
  }

  // -------------------------------------------------------------------------
  // Admin Journal Posts (Tab 2)
  // -------------------------------------------------------------------------

  async function listAdminJournalPosts(): Promise<JournalPostDetailDto[]> {
    return api.requestData<JournalPostDetailDto[]>('/api/v1/admin/journal/posts');
  }

  async function getAdminJournalPostById(id: string): Promise<JournalPostDetailDto> {
    return api.requestData<JournalPostDetailDto>(
      `/api/v1/admin/journal/posts/${encodeURIComponent(id)}`,
    );
  }

  async function createAdminJournalPost(
    body: CreateJournalPostBody,
  ): Promise<JournalPostDetailDto> {
    return api.requestData<JournalPostDetailDto>('/api/v1/admin/journal/posts', {
      method: 'POST',
      body,
    });
  }

  async function updateAdminJournalPost(
    id: string,
    body: UpdateJournalPostBody,
  ): Promise<JournalPostDetailDto> {
    return api.requestData<JournalPostDetailDto>(
      `/api/v1/admin/journal/posts/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body,
      },
    );
  }

  async function deleteAdminJournalPost(id: string): Promise<void> {
    await api.requestRaw<void>(`/api/v1/admin/journal/posts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  return {
    getPublicJournal,
    getPublicJournalPostBySlug,
    getAdminJournalProfile,
    updateAdminJournalProfile,
    listAdminJournalPosts,
    getAdminJournalPostById,
    createAdminJournalPost,
    updateAdminJournalPost,
    deleteAdminJournalPost,
  };
}
