import type {
  ApiSuccessResponse,
  CertificationImportItem,
  EducationImportItem,
  ProjectImportItem,
  SkillImportItem,
  WorkExperienceImportItem,
  CertificationDto,
  CreateCertificationBody,
  CreateEducationBody,
  CreateProjectBody,
  CreateSkillBody,
  CreateWorkExperienceBody,
  EducationDto,
  ListPortfolioRevisionsQuery,
  PortfolioRevisionDto,
  ProfileDto,
  ProjectDto,
  PublicPortfolioData,
  PublicProjectDetailData,
  SkillDto,
  UpdateCertificationBody,
  UpdateEducationBody,
  UpdateProfileBody,
  UpdateProjectBody,
  UpdateSkillBody,
  UpdateWorkExperienceBody,
  WorkExperienceDto,
} from '@tara/contracts';

/**
 * Portfolio & Admin CMS API composable backed by `useApi()` and `@tara/contracts` DTOs.
 */
export function usePortfolio() {
  const api = useApi();

  // -------------------------------------------------------------------------
  // Public Endpoints (PUBLISHED only)
  // -------------------------------------------------------------------------

  async function getPublicPortfolio(): Promise<PublicPortfolioData> {
    return api.requestData<PublicPortfolioData>('/api/v1/public/portfolio');
  }

  async function getPublicProjectBySlug(slug: string): Promise<PublicProjectDetailData> {
    return api.requestData<PublicProjectDetailData>(
      `/api/v1/public/projects/${encodeURIComponent(slug)}`,
    );
  }

  // -------------------------------------------------------------------------
  // Admin Profile
  // -------------------------------------------------------------------------

  async function getAdminProfile(): Promise<ProfileDto> {
    return api.requestData<ProfileDto>('/api/v1/admin/profile');
  }

  async function updateAdminProfile(body: UpdateProfileBody): Promise<ProfileDto> {
    return api.requestData<ProfileDto>('/api/v1/admin/profile', {
      method: 'PUT',
      body,
    });
  }

  // -------------------------------------------------------------------------
  // Admin Skills
  // -------------------------------------------------------------------------

  async function listAdminSkills(): Promise<SkillDto[]> {
    return api.requestData<SkillDto[]>('/api/v1/admin/skills');
  }

  async function createAdminSkill(body: CreateSkillBody): Promise<SkillDto> {
    return api.requestData<SkillDto>('/api/v1/admin/skills', {
      method: 'POST',
      body,
    });
  }

  async function updateAdminSkill(id: string, body: UpdateSkillBody): Promise<SkillDto> {
    return api.requestData<SkillDto>(`/api/v1/admin/skills/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body,
    });
  }

  async function deleteAdminSkill(id: string): Promise<void> {
    await api.requestRaw<void>(`/api/v1/admin/skills/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  // -------------------------------------------------------------------------
  // Admin Work Experiences
  // -------------------------------------------------------------------------

  async function listAdminExperiences(): Promise<WorkExperienceDto[]> {
    return api.requestData<WorkExperienceDto[]>('/api/v1/admin/experiences');
  }

  async function createAdminExperience(
    body: CreateWorkExperienceBody,
  ): Promise<WorkExperienceDto> {
    return api.requestData<WorkExperienceDto>('/api/v1/admin/experiences', {
      method: 'POST',
      body,
    });
  }

  async function updateAdminExperience(
    id: string,
    body: UpdateWorkExperienceBody,
  ): Promise<WorkExperienceDto> {
    return api.requestData<WorkExperienceDto>(`/api/v1/admin/experiences/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body,
    });
  }

  async function deleteAdminExperience(id: string): Promise<void> {
    await api.requestRaw<void>(`/api/v1/admin/experiences/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  // -------------------------------------------------------------------------
  // Admin Projects
  // -------------------------------------------------------------------------

  async function listAdminProjects(): Promise<ProjectDto[]> {
    return api.requestData<ProjectDto[]>('/api/v1/admin/projects');
  }

  async function getAdminProject(id: string): Promise<ProjectDto> {
    return api.requestData<ProjectDto>(`/api/v1/admin/projects/${encodeURIComponent(id)}`);
  }

  async function createAdminProject(body: CreateProjectBody): Promise<ProjectDto> {
    return api.requestData<ProjectDto>('/api/v1/admin/projects', {
      method: 'POST',
      body,
    });
  }

  async function updateAdminProject(id: string, body: UpdateProjectBody): Promise<ProjectDto> {
    return api.requestData<ProjectDto>(`/api/v1/admin/projects/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body,
    });
  }

  async function deleteAdminProject(id: string): Promise<void> {
    await api.requestRaw<void>(`/api/v1/admin/projects/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  // -------------------------------------------------------------------------
  // Admin Education
  // -------------------------------------------------------------------------

  async function listAdminEducation(): Promise<EducationDto[]> {
    return api.requestData<EducationDto[]>('/api/v1/admin/education');
  }

  async function createAdminEducation(body: CreateEducationBody): Promise<EducationDto> {
    return api.requestData<EducationDto>('/api/v1/admin/education', {
      method: 'POST',
      body,
    });
  }

  async function updateAdminEducation(
    id: string,
    body: UpdateEducationBody,
  ): Promise<EducationDto> {
    return api.requestData<EducationDto>(`/api/v1/admin/education/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body,
    });
  }

  async function deleteAdminEducation(id: string): Promise<void> {
    await api.requestRaw<void>(`/api/v1/admin/education/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  // -------------------------------------------------------------------------
  // Admin Certifications
  // -------------------------------------------------------------------------

  async function listAdminCertifications(): Promise<CertificationDto[]> {
    return api.requestData<CertificationDto[]>('/api/v1/admin/certifications');
  }

  async function createAdminCertification(
    body: CreateCertificationBody,
  ): Promise<CertificationDto> {
    return api.requestData<CertificationDto>('/api/v1/admin/certifications', {
      method: 'POST',
      body,
    });
  }

  async function updateAdminCertification(
    id: string,
    body: UpdateCertificationBody,
  ): Promise<CertificationDto> {
    return api.requestData<CertificationDto>(
      `/api/v1/admin/certifications/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body,
      },
    );
  }

  async function deleteAdminCertification(id: string): Promise<void> {
    await api.requestRaw<void>(`/api/v1/admin/certifications/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  // -------------------------------------------------------------------------
  // Admin Portfolio Revisions (Audit Trail)
  // -------------------------------------------------------------------------

  async function listAdminRevisions(
    query?: Partial<ListPortfolioRevisionsQuery>,
  ): Promise<ApiSuccessResponse<PortfolioRevisionDto[]>> {
    return api.request<PortfolioRevisionDto[]>('/api/v1/admin/portfolio/revisions', {
      query,
    });
  }

  // -------------------------------------------------------------------------
  // Admin Bulk Import (DEC-049) — all-or-nothing, up to PORTFOLIO_BULK_MAX_ITEMS
  // -------------------------------------------------------------------------

  async function bulkCreateAdminSkills(items: SkillImportItem[]): Promise<SkillDto[]> {
    return api.requestData<SkillDto[]>('/api/v1/admin/skills/bulk', {
      method: 'POST',
      body: { items },
    });
  }

  async function bulkCreateAdminExperiences(
    items: WorkExperienceImportItem[],
  ): Promise<WorkExperienceDto[]> {
    return api.requestData<WorkExperienceDto[]>('/api/v1/admin/experiences/bulk', {
      method: 'POST',
      body: { items },
    });
  }

  async function bulkCreateAdminProjects(items: ProjectImportItem[]): Promise<ProjectDto[]> {
    return api.requestData<ProjectDto[]>('/api/v1/admin/projects/bulk', {
      method: 'POST',
      body: { items },
    });
  }

  async function bulkCreateAdminEducation(items: EducationImportItem[]): Promise<EducationDto[]> {
    return api.requestData<EducationDto[]>('/api/v1/admin/education/bulk', {
      method: 'POST',
      body: { items },
    });
  }

  async function bulkCreateAdminCertifications(
    items: CertificationImportItem[],
  ): Promise<CertificationDto[]> {
    return api.requestData<CertificationDto[]>('/api/v1/admin/certifications/bulk', {
      method: 'POST',
      body: { items },
    });
  }

  return {
    getPublicPortfolio,
    getPublicProjectBySlug,
    getAdminProfile,
    updateAdminProfile,
    listAdminSkills,
    createAdminSkill,
    updateAdminSkill,
    deleteAdminSkill,
    listAdminExperiences,
    createAdminExperience,
    updateAdminExperience,
    deleteAdminExperience,
    listAdminProjects,
    getAdminProject,
    createAdminProject,
    updateAdminProject,
    deleteAdminProject,
    listAdminEducation,
    createAdminEducation,
    updateAdminEducation,
    deleteAdminEducation,
    listAdminCertifications,
    createAdminCertification,
    updateAdminCertification,
    deleteAdminCertification,
    listAdminRevisions,
    bulkCreateAdminSkills,
    bulkCreateAdminExperiences,
    bulkCreateAdminProjects,
    bulkCreateAdminEducation,
    bulkCreateAdminCertifications,
  };
}
