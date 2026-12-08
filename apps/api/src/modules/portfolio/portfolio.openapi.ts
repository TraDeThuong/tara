import '../../shared/openapi/extend-zod.js';
import {
  BulkCreateCertificationsBodySchema,
  BulkCreateEducationBodySchema,
  BulkCreateProjectsBodySchema,
  BulkCreateSkillsBodySchema,
  BulkCreateWorkExperiencesBodySchema,
  CertificationDtoSchema,
  CreateCertificationBodySchema,
  CreateEducationBodySchema,
  CreateProjectBodySchema,
  CreateSkillBodySchema,
  CreateWorkExperienceBodySchema,
  EducationDtoSchema,
  ListPortfolioRevisionsQuerySchema,
  PortfolioRevisionDtoSchema,
  ProfileDtoSchema,
  ProjectDtoSchema,
  ProjectSlugParamSchema,
  PublicPortfolioDataSchema,
  PublicProjectDetailDataSchema,
  SkillDtoSchema,
  UpdateCertificationBodySchema,
  UpdateEducationBodySchema,
  UpdateProfileBodySchema,
  UpdateProjectBodySchema,
  UpdateSkillBodySchema,
  UpdateWorkExperienceBodySchema,
  UuidParamSchema,
  WorkExperienceDtoSchema,
} from '@tara/contracts';
import { z, type ZodTypeAny } from 'zod';
import { ApiErrorSchema, openApiRegistry } from '../../shared/openapi/registry.js';

function dataEnvelope<T extends ZodTypeAny>(schema: T) {
  return z.object({ data: schema });
}

const PaginationMetaSchema = z.object({
  total: z.number().int(),
  page: z.number().int(),
  limit: z.number().int(),
});

const PublicPortfolioResponseSchema = openApiRegistry.register(
  'PublicPortfolioResponse',
  dataEnvelope(PublicPortfolioDataSchema),
);
const PublicProjectDetailResponseSchema = openApiRegistry.register(
  'PublicProjectDetailResponse',
  dataEnvelope(PublicProjectDetailDataSchema),
);
const ProfileResponseSchema = openApiRegistry.register(
  'ProfileResponse',
  dataEnvelope(ProfileDtoSchema),
);
const SkillResponseSchema = openApiRegistry.register(
  'SkillResponse',
  dataEnvelope(SkillDtoSchema),
);
const SkillListResponseSchema = openApiRegistry.register(
  'SkillListResponse',
  dataEnvelope(z.array(SkillDtoSchema)),
);
const WorkExperienceResponseSchema = openApiRegistry.register(
  'WorkExperienceResponse',
  dataEnvelope(WorkExperienceDtoSchema),
);
const WorkExperienceListResponseSchema = openApiRegistry.register(
  'WorkExperienceListResponse',
  dataEnvelope(z.array(WorkExperienceDtoSchema)),
);
const ProjectResponseSchema = openApiRegistry.register(
  'ProjectResponse',
  dataEnvelope(ProjectDtoSchema),
);
const ProjectListResponseSchema = openApiRegistry.register(
  'ProjectListResponse',
  dataEnvelope(z.array(ProjectDtoSchema)),
);
const EducationResponseSchema = openApiRegistry.register(
  'EducationResponse',
  dataEnvelope(EducationDtoSchema),
);
const EducationListResponseSchema = openApiRegistry.register(
  'EducationListResponse',
  dataEnvelope(z.array(EducationDtoSchema)),
);
const CertificationResponseSchema = openApiRegistry.register(
  'CertificationResponse',
  dataEnvelope(CertificationDtoSchema),
);
const CertificationListResponseSchema = openApiRegistry.register(
  'CertificationListResponse',
  dataEnvelope(z.array(CertificationDtoSchema)),
);
const PortfolioRevisionListResponseSchema = openApiRegistry.register(
  'PortfolioRevisionListResponse',
  z.object({
    data: z.array(PortfolioRevisionDtoSchema),
    meta: PaginationMetaSchema,
  }),
);

const UpdateProfileBodyOpenApi = openApiRegistry.register(
  'UpdateProfileBody',
  UpdateProfileBodySchema,
);
const CreateSkillBodyOpenApi = openApiRegistry.register(
  'CreateSkillBody',
  CreateSkillBodySchema,
);
const UpdateSkillBodyOpenApi = openApiRegistry.register(
  'UpdateSkillBody',
  UpdateSkillBodySchema,
);
const CreateWorkExperienceBodyOpenApi = openApiRegistry.register(
  'CreateWorkExperienceBody',
  CreateWorkExperienceBodySchema,
);
const UpdateWorkExperienceBodyOpenApi = openApiRegistry.register(
  'UpdateWorkExperienceBody',
  UpdateWorkExperienceBodySchema,
);
const CreateProjectBodyOpenApi = openApiRegistry.register(
  'CreateProjectBody',
  CreateProjectBodySchema,
);
const UpdateProjectBodyOpenApi = openApiRegistry.register(
  'UpdateProjectBody',
  UpdateProjectBodySchema,
);
const CreateEducationBodyOpenApi = openApiRegistry.register(
  'CreateEducationBody',
  CreateEducationBodySchema,
);
const UpdateEducationBodyOpenApi = openApiRegistry.register(
  'UpdateEducationBody',
  UpdateEducationBodySchema,
);
const CreateCertificationBodyOpenApi = openApiRegistry.register(
  'CreateCertificationBody',
  CreateCertificationBodySchema,
);
const UpdateCertificationBodyOpenApi = openApiRegistry.register(
  'UpdateCertificationBody',
  UpdateCertificationBodySchema,
);

const Error400 = {
  description: 'Request validation failed',
  content: { 'application/json': { schema: ApiErrorSchema } },
};
const Error401 = {
  description: 'Missing, invalid, or expired session',
  content: { 'application/json': { schema: ApiErrorSchema } },
};
const Error403 = {
  description: 'Origin mismatch (CSRF protection)',
  content: { 'application/json': { schema: ApiErrorSchema } },
};
const Error404 = {
  description: 'Resource not found',
  content: { 'application/json': { schema: ApiErrorSchema } },
};
const Error409 = {
  description: 'Unique constraint conflict',
  content: { 'application/json': { schema: ApiErrorSchema } },
};

// Public Portfolio
openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/public/portfolio',
  tags: ['Public Portfolio'],
  summary: 'Get full PUBLISHED portfolio payload (cached via MemoryCache)',
  responses: {
    200: {
      description: 'Published portfolio sections',
      content: { 'application/json': { schema: PublicPortfolioResponseSchema } },
    },
    404: Error404,
  },
});

openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/public/projects/{slug}',
  tags: ['Public Portfolio'],
  summary: 'Get a single PUBLISHED project detail by slug',
  request: {
    params: ProjectSlugParamSchema,
  },
  responses: {
    200: {
      description: 'Published project detail including gallery & video demo metadata',
      content: { 'application/json': { schema: PublicProjectDetailResponseSchema } },
    },
    400: Error400,
    404: Error404,
  },
});

// Admin Profile
openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/admin/profile',
  tags: ['Admin Portfolio'],
  summary: 'Get authenticated owner profile',
  security: [{ cookieAuth: [] }],
  responses: {
    200: {
      description: 'Owner profile',
      content: { 'application/json': { schema: ProfileResponseSchema } },
    },
    401: Error401,
    404: Error404,
  },
});

openApiRegistry.registerPath({
  method: 'put',
  path: '/api/v1/admin/profile',
  tags: ['Admin Portfolio'],
  summary: 'Create or update authenticated owner profile',
  security: [{ cookieAuth: [] }],
  request: {
    body: {
      required: true,
      content: { 'application/json': { schema: UpdateProfileBodyOpenApi } },
    },
  },
  responses: {
    200: {
      description: 'Updated owner profile',
      content: { 'application/json': { schema: ProfileResponseSchema } },
    },
    400: Error400,
    401: Error401,
    403: Error403,
    404: Error404,
  },
});

// Admin Skills
openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/admin/skills',
  tags: ['Admin Portfolio'],
  summary: 'List all skills (DRAFT and PUBLISHED) for authenticated owner',
  security: [{ cookieAuth: [] }],
  responses: {
    200: {
      description: 'Skills list',
      content: { 'application/json': { schema: SkillListResponseSchema } },
    },
    401: Error401,
  },
});

openApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/admin/skills',
  tags: ['Admin Portfolio'],
  summary: 'Create a skill',
  security: [{ cookieAuth: [] }],
  request: {
    body: {
      required: true,
      content: { 'application/json': { schema: CreateSkillBodyOpenApi } },
    },
  },
  responses: {
    201: {
      description: 'Created skill',
      content: { 'application/json': { schema: SkillResponseSchema } },
    },
    400: Error400,
    401: Error401,
    403: Error403,
    409: Error409,
  },
});

openApiRegistry.registerPath({
  method: 'patch',
  path: '/api/v1/admin/skills/{id}',
  tags: ['Admin Portfolio'],
  summary: 'Update a skill',
  security: [{ cookieAuth: [] }],
  request: {
    params: UuidParamSchema,
    body: {
      required: true,
      content: { 'application/json': { schema: UpdateSkillBodyOpenApi } },
    },
  },
  responses: {
    200: {
      description: 'Updated skill',
      content: { 'application/json': { schema: SkillResponseSchema } },
    },
    400: Error400,
    401: Error401,
    403: Error403,
    404: Error404,
    409: Error409,
  },
});

openApiRegistry.registerPath({
  method: 'delete',
  path: '/api/v1/admin/skills/{id}',
  tags: ['Admin Portfolio'],
  summary: 'Delete a skill',
  security: [{ cookieAuth: [] }],
  request: { params: UuidParamSchema },
  responses: {
    204: { description: 'Skill deleted' },
    400: Error400,
    401: Error401,
    403: Error403,
    404: Error404,
  },
});

// Admin Work Experiences
openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/admin/experiences',
  tags: ['Admin Portfolio'],
  summary: 'List all work experiences for authenticated owner',
  security: [{ cookieAuth: [] }],
  responses: {
    200: {
      description: 'Work experiences list',
      content: { 'application/json': { schema: WorkExperienceListResponseSchema } },
    },
    401: Error401,
  },
});

openApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/admin/experiences',
  tags: ['Admin Portfolio'],
  summary: 'Create a work experience',
  security: [{ cookieAuth: [] }],
  request: {
    body: {
      required: true,
      content: { 'application/json': { schema: CreateWorkExperienceBodyOpenApi } },
    },
  },
  responses: {
    201: {
      description: 'Created work experience',
      content: { 'application/json': { schema: WorkExperienceResponseSchema } },
    },
    400: Error400,
    401: Error401,
    403: Error403,
  },
});

openApiRegistry.registerPath({
  method: 'patch',
  path: '/api/v1/admin/experiences/{id}',
  tags: ['Admin Portfolio'],
  summary: 'Update a work experience',
  security: [{ cookieAuth: [] }],
  request: {
    params: UuidParamSchema,
    body: {
      required: true,
      content: { 'application/json': { schema: UpdateWorkExperienceBodyOpenApi } },
    },
  },
  responses: {
    200: {
      description: 'Updated work experience',
      content: { 'application/json': { schema: WorkExperienceResponseSchema } },
    },
    400: Error400,
    401: Error401,
    403: Error403,
    404: Error404,
  },
});

openApiRegistry.registerPath({
  method: 'delete',
  path: '/api/v1/admin/experiences/{id}',
  tags: ['Admin Portfolio'],
  summary: 'Delete a work experience',
  security: [{ cookieAuth: [] }],
  request: { params: UuidParamSchema },
  responses: {
    204: { description: 'Work experience deleted' },
    400: Error400,
    401: Error401,
    403: Error403,
    404: Error404,
  },
});

// Admin Projects
openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/admin/projects',
  tags: ['Admin Portfolio'],
  summary: 'List all projects for authenticated owner',
  security: [{ cookieAuth: [] }],
  responses: {
    200: {
      description: 'Projects list',
      content: { 'application/json': { schema: ProjectListResponseSchema } },
    },
    401: Error401,
  },
});

openApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/admin/projects',
  tags: ['Admin Portfolio'],
  summary: 'Create a project',
  security: [{ cookieAuth: [] }],
  request: {
    body: {
      required: true,
      content: { 'application/json': { schema: CreateProjectBodyOpenApi } },
    },
  },
  responses: {
    201: {
      description: 'Created project',
      content: { 'application/json': { schema: ProjectResponseSchema } },
    },
    400: Error400,
    401: Error401,
    403: Error403,
    404: Error404,
    409: Error409,
  },
});

openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/admin/projects/{id}',
  tags: ['Admin Portfolio'],
  summary: 'Get a single project by ID for authenticated owner',
  security: [{ cookieAuth: [] }],
  request: { params: UuidParamSchema },
  responses: {
    200: {
      description: 'Project detail',
      content: { 'application/json': { schema: ProjectResponseSchema } },
    },
    400: Error400,
    401: Error401,
    404: Error404,
  },
});

openApiRegistry.registerPath({
  method: 'patch',
  path: '/api/v1/admin/projects/{id}',
  tags: ['Admin Portfolio'],
  summary: 'Update a project',
  security: [{ cookieAuth: [] }],
  request: {
    params: UuidParamSchema,
    body: {
      required: true,
      content: { 'application/json': { schema: UpdateProjectBodyOpenApi } },
    },
  },
  responses: {
    200: {
      description: 'Updated project',
      content: { 'application/json': { schema: ProjectResponseSchema } },
    },
    400: Error400,
    401: Error401,
    403: Error403,
    404: Error404,
    409: Error409,
  },
});

openApiRegistry.registerPath({
  method: 'delete',
  path: '/api/v1/admin/projects/{id}',
  tags: ['Admin Portfolio'],
  summary: 'Delete a project',
  security: [{ cookieAuth: [] }],
  request: { params: UuidParamSchema },
  responses: {
    204: { description: 'Project deleted' },
    400: Error400,
    401: Error401,
    403: Error403,
    404: Error404,
  },
});

// Admin Education
openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/admin/education',
  tags: ['Admin Portfolio'],
  summary: 'List all education entries for authenticated owner',
  security: [{ cookieAuth: [] }],
  responses: {
    200: {
      description: 'Education list',
      content: { 'application/json': { schema: EducationListResponseSchema } },
    },
    401: Error401,
  },
});

openApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/admin/education',
  tags: ['Admin Portfolio'],
  summary: 'Create an education entry',
  security: [{ cookieAuth: [] }],
  request: {
    body: {
      required: true,
      content: { 'application/json': { schema: CreateEducationBodyOpenApi } },
    },
  },
  responses: {
    201: {
      description: 'Created education entry',
      content: { 'application/json': { schema: EducationResponseSchema } },
    },
    400: Error400,
    401: Error401,
    403: Error403,
  },
});

openApiRegistry.registerPath({
  method: 'patch',
  path: '/api/v1/admin/education/{id}',
  tags: ['Admin Portfolio'],
  summary: 'Update an education entry',
  security: [{ cookieAuth: [] }],
  request: {
    params: UuidParamSchema,
    body: {
      required: true,
      content: { 'application/json': { schema: UpdateEducationBodyOpenApi } },
    },
  },
  responses: {
    200: {
      description: 'Updated education entry',
      content: { 'application/json': { schema: EducationResponseSchema } },
    },
    400: Error400,
    401: Error401,
    403: Error403,
    404: Error404,
  },
});

openApiRegistry.registerPath({
  method: 'delete',
  path: '/api/v1/admin/education/{id}',
  tags: ['Admin Portfolio'],
  summary: 'Delete an education entry',
  security: [{ cookieAuth: [] }],
  request: { params: UuidParamSchema },
  responses: {
    204: { description: 'Education entry deleted' },
    400: Error400,
    401: Error401,
    403: Error403,
    404: Error404,
  },
});

// Admin Certifications
openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/admin/certifications',
  tags: ['Admin Portfolio'],
  summary: 'List all certifications for authenticated owner',
  security: [{ cookieAuth: [] }],
  responses: {
    200: {
      description: 'Certifications list',
      content: { 'application/json': { schema: CertificationListResponseSchema } },
    },
    401: Error401,
  },
});

openApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/admin/certifications',
  tags: ['Admin Portfolio'],
  summary: 'Create a certification',
  security: [{ cookieAuth: [] }],
  request: {
    body: {
      required: true,
      content: { 'application/json': { schema: CreateCertificationBodyOpenApi } },
    },
  },
  responses: {
    201: {
      description: 'Created certification',
      content: { 'application/json': { schema: CertificationResponseSchema } },
    },
    400: Error400,
    401: Error401,
    403: Error403,
    404: Error404,
  },
});

openApiRegistry.registerPath({
  method: 'patch',
  path: '/api/v1/admin/certifications/{id}',
  tags: ['Admin Portfolio'],
  summary: 'Update a certification',
  security: [{ cookieAuth: [] }],
  request: {
    params: UuidParamSchema,
    body: {
      required: true,
      content: { 'application/json': { schema: UpdateCertificationBodyOpenApi } },
    },
  },
  responses: {
    200: {
      description: 'Updated certification',
      content: { 'application/json': { schema: CertificationResponseSchema } },
    },
    400: Error400,
    401: Error401,
    403: Error403,
    404: Error404,
  },
});

openApiRegistry.registerPath({
  method: 'delete',
  path: '/api/v1/admin/certifications/{id}',
  tags: ['Admin Portfolio'],
  summary: 'Delete a certification',
  security: [{ cookieAuth: [] }],
  request: { params: UuidParamSchema },
  responses: {
    204: { description: 'Certification deleted' },
    400: Error400,
    401: Error401,
    403: Error403,
    404: Error404,
  },
});

// Admin Portfolio Revisions
openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/admin/portfolio/revisions',
  tags: ['Admin Portfolio'],
  summary: 'List append-only PortfolioRevision audit history',
  security: [{ cookieAuth: [] }],
  request: {
    query: ListPortfolioRevisionsQuerySchema,
  },
  responses: {
    200: {
      description: 'Paginated portfolio revision history',
      content: { 'application/json': { schema: PortfolioRevisionListResponseSchema } },
    },
    400: Error400,
    401: Error401,
  },
});

// ---------------------------------------------------------------------------
// Admin bulk import (DEC-049) — all-or-nothing create of up to 50 items
// ---------------------------------------------------------------------------

const BULK_IMPORT_ROUTES = [
  {
    path: '/api/v1/admin/skills/bulk',
    name: 'BulkCreateSkillsBody',
    body: BulkCreateSkillsBodySchema,
    response: SkillListResponseSchema,
    label: 'skills',
  },
  {
    path: '/api/v1/admin/experiences/bulk',
    name: 'BulkCreateWorkExperiencesBody',
    body: BulkCreateWorkExperiencesBodySchema,
    response: WorkExperienceListResponseSchema,
    label: 'work experiences',
  },
  {
    path: '/api/v1/admin/projects/bulk',
    name: 'BulkCreateProjectsBody',
    body: BulkCreateProjectsBodySchema,
    response: ProjectListResponseSchema,
    label: 'projects',
  },
  {
    path: '/api/v1/admin/education/bulk',
    name: 'BulkCreateEducationBody',
    body: BulkCreateEducationBodySchema,
    response: EducationListResponseSchema,
    label: 'education entries',
  },
  {
    path: '/api/v1/admin/certifications/bulk',
    name: 'BulkCreateCertificationsBody',
    body: BulkCreateCertificationsBodySchema,
    response: CertificationListResponseSchema,
    label: 'certifications',
  },
] as const;

for (const route of BULK_IMPORT_ROUTES) {
  openApiRegistry.registerPath({
    method: 'post',
    path: route.path,
    tags: ['Admin Portfolio'],
    summary: `Bulk create ${route.label} (structured import, all-or-nothing)`,
    description:
      'Creates 1–50 items in one transaction with one CREATED PortfolioRevision per item. ' +
      'Items are strict (unknown keys rejected) and carry no media references. ' +
      'Validation/conflict details use paths like `items.3.name`; on any error nothing is saved.',
    security: [{ cookieAuth: [] }],
    request: {
      body: {
        required: true,
        content: {
          'application/json': { schema: openApiRegistry.register(route.name, route.body) },
        },
      },
    },
    responses: {
      201: {
        description: `Created ${route.label}, in request order`,
        content: { 'application/json': { schema: route.response } },
      },
      400: Error400,
      401: Error401,
      403: Error403,
      409: Error409,
    },
  });
}
