import '../../shared/openapi/extend-zod.js';
import {
  AnalysisIdParamSchema,
  AnalyzeJdBodySchema,
  CompatibilityAnalysisDtoSchema,
  CompatibilityAnalysisSummaryDtoSchema,
  CreatePasteJdBodySchema,
  CvVersionIdParamSchema,
  EmploymentTypeSchema,
  ExportCvEventBodySchema,
  ExportCvEventResultDtoSchema,
  FetchUrlJdBodySchema,
  GenerateCvBodySchema,
  JdProcessingStatusSchema,
  JobDescriptionDtoSchema,
  PaginationQuerySchema,
  ProfileAiDigestStatusDtoSchema,
  ProfileContextExportDtoSchema,
  ProfileContextQuerySchema,
  RefreshProfileDigestBodySchema,
  StructureJdBodySchema,
  TailoredCvDtoSchema,
  TailoredCvSummaryDtoSchema,
  UpdateCvBodySchema,
  UpdateJdBodySchema,
  UuidParamSchema,
} from '@tara/contracts';
import { z, type ZodTypeAny } from 'zod';
import { ApiErrorSchema, openApiRegistry } from '../../shared/openapi/registry.js';

function dataEnvelope<T extends ZodTypeAny>(schema: T) {
  return z.object({ data: schema });
}

const JobDescriptionResponseSchema = openApiRegistry.register(
  'JobDescriptionResponse',
  dataEnvelope(JobDescriptionDtoSchema),
);

const CompatibilityAnalysisResponseSchema = openApiRegistry.register(
  'CompatibilityAnalysisResponse',
  dataEnvelope(CompatibilityAnalysisDtoSchema),
);

const CompatibilityAnalysisListResponseSchema = openApiRegistry.register(
  'CompatibilityAnalysisListResponse',
  dataEnvelope(z.array(CompatibilityAnalysisSummaryDtoSchema)),
);

const ProfileAiDigestStatusResponseSchema = openApiRegistry.register(
  'ProfileAiDigestStatusResponse',
  dataEnvelope(ProfileAiDigestStatusDtoSchema),
);

const ProfileContextExportResponseSchema = openApiRegistry.register(
  'ProfileContextExportResponse',
  dataEnvelope(ProfileContextExportDtoSchema),
);

const AnalyzeHeadersOpenApiSchema = z.object({
  'idempotency-key': z.string().min(1).max(128).optional(),
});

const JobDescriptionDetailResponseSchema = openApiRegistry.register(
  'JobDescriptionDetailResponse',
  dataEnvelope(
    z.object({
      jd: JobDescriptionDtoSchema,
      latestAnalysis: CompatibilityAnalysisSummaryDtoSchema.nullable(),
      cvVersionsCount: z.number().int(),
    }),
  ),
);

const JobDescriptionListResponseSchema = openApiRegistry.register(
  'JobDescriptionListResponse',
  z.object({
    data: z.array(JobDescriptionDtoSchema),
    meta: z.object({
      total: z.number().int(),
      page: z.number().int(),
      limit: z.number().int(),
    }),
  }),
);

const JdListOpenApiQuerySchema = PaginationQuerySchema.extend({
  status: JdProcessingStatusSchema.optional(),
});

const PdfUploadOpenApiBodySchema = z.object({
  file: z.string().openapi({ format: 'binary' }),
  title: z.string().optional(),
  company: z.string().optional(),
  location: z.string().optional(),
  employmentType: EmploymentTypeSchema.optional(),
});

const Error400 = {
  description: 'Validation or extraction input error',
  content: { 'application/json': { schema: ApiErrorSchema } },
};
const Error401 = {
  description: 'Authentication required',
  content: { 'application/json': { schema: ApiErrorSchema } },
};
const Error403 = {
  description: 'CSRF check or SSRF guard blocked request',
  content: { 'application/json': { schema: ApiErrorSchema } },
};
const Error404 = {
  description: 'Job description or analysis not found',
  content: { 'application/json': { schema: ApiErrorSchema } },
};
const Error409 = {
  description: 'Idempotency-Key conflict',
  content: { 'application/json': { schema: ApiErrorSchema } },
};
const Error413 = {
  description: 'Payload exceeds size limit',
  content: { 'application/json': { schema: ApiErrorSchema } },
};
const Error415 = {
  description: 'Invalid PDF signature',
  content: { 'application/json': { schema: ApiErrorSchema } },
};
const Error422 = {
  description: 'Extraction or LLM structured output validation failed',
  content: { 'application/json': { schema: ApiErrorSchema } },
};
const Error429 = {
  description: 'Rate limit exceeded',
  content: { 'application/json': { schema: ApiErrorSchema } },
};
const Error502 = {
  description: 'LLM provider error',
  content: { 'application/json': { schema: ApiErrorSchema } },
};
const Error503 = {
  description: 'LLM provider not configured',
  content: { 'application/json': { schema: ApiErrorSchema } },
};
const Error504 = {
  description: 'Upstream request timed out',
  content: { 'application/json': { schema: ApiErrorSchema } },
};

openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/admin/career-ai/profile-digest',
  tags: ['Career AI'],
  summary: 'Get pre-compiled Profile AI Digest status and token savings estimate',
  security: [{ cookieAuth: [] }],
  responses: {
    200: {
      description: 'Profile AI Digest status',
      content: { 'application/json': { schema: ProfileAiDigestStatusResponseSchema } },
    },
    401: Error401,
  },
});

openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/admin/career-ai/profile-context',
  tags: ['Career AI'],
  summary: 'Export clean, UUID-free Profile Markdown (digest & full) for external AI assistants',
  security: [{ cookieAuth: [] }],
  request: {
    query: ProfileContextQuerySchema,
  },
  responses: {
    200: {
      description: 'Clean Markdown profile context export',
      content: { 'application/json': { schema: ProfileContextExportResponseSchema } },
    },
    400: Error400,
    401: Error401,
  },
});

openApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/admin/career-ai/profile-digest/refresh',
  tags: ['Career AI'],
  summary: 'Build or refresh pre-compiled Profile AI Digest using the fast-tier LLM',
  security: [{ cookieAuth: [] }],
  request: {
    body: {
      required: false,
      content: { 'application/json': { schema: RefreshProfileDigestBodySchema } },
    },
  },
  responses: {
    200: {
      description: 'Profile AI Digest refreshed',
      content: { 'application/json': { schema: ProfileAiDigestStatusResponseSchema } },
    },
    400: Error400,
    401: Error401,
    403: Error403,
    422: Error422,
    429: Error429,
    502: Error502,
    503: Error503,
    504: Error504,
  },
});

openApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/admin/career-ai/jds',
  tags: ['Career AI'],
  summary: 'Create a Job Description from pasted text',
  security: [{ cookieAuth: [] }],
  request: {
    body: {
      required: true,
      content: { 'application/json': { schema: CreatePasteJdBodySchema } },
    },
  },
  responses: {
    201: {
      description: 'Job description created',
      content: { 'application/json': { schema: JobDescriptionResponseSchema } },
    },
    400: Error400,
    401: Error401,
    403: Error403,
  },
});

openApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/admin/career-ai/jds/upload-pdf',
  tags: ['Career AI'],
  summary: 'Create a Job Description by extracting text from an uploaded PDF',
  security: [{ cookieAuth: [] }],
  request: {
    body: {
      required: true,
      content: { 'multipart/form-data': { schema: PdfUploadOpenApiBodySchema } },
    },
  },
  responses: {
    201: {
      description: 'PDF extracted and Job description created',
      content: { 'application/json': { schema: JobDescriptionResponseSchema } },
    },
    400: Error400,
    401: Error401,
    403: Error403,
    413: Error413,
    415: Error415,
    422: Error422,
  },
});

openApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/admin/career-ai/jds/fetch-url',
  tags: ['Career AI'],
  summary: 'Create a Job Description by fetching a job posting URL (SSRF-guarded)',
  security: [{ cookieAuth: [] }],
  request: {
    body: {
      required: true,
      content: { 'application/json': { schema: FetchUrlJdBodySchema } },
    },
  },
  responses: {
    201: {
      description: 'URL fetched and Job description created',
      content: { 'application/json': { schema: JobDescriptionResponseSchema } },
    },
    400: Error400,
    401: Error401,
    403: Error403,
    413: Error413,
    422: Error422,
    504: Error504,
  },
});

openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/admin/career-ai/jds',
  tags: ['Career AI'],
  summary: 'List owner Job Descriptions',
  security: [{ cookieAuth: [] }],
  request: { query: JdListOpenApiQuerySchema },
  responses: {
    200: {
      description: 'Paginated job descriptions',
      content: { 'application/json': { schema: JobDescriptionListResponseSchema } },
    },
    401: Error401,
  },
});

openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/admin/career-ai/jds/{id}',
  tags: ['Career AI'],
  summary: 'Get Job Description detail with latest analysis summary',
  security: [{ cookieAuth: [] }],
  request: { params: UuidParamSchema },
  responses: {
    200: {
      description: 'Job description detail',
      content: { 'application/json': { schema: JobDescriptionDetailResponseSchema } },
    },
    401: Error401,
    404: Error404,
  },
});

openApiRegistry.registerPath({
  method: 'patch',
  path: '/api/v1/admin/career-ai/jds/{id}',
  tags: ['Career AI'],
  summary: 'Update Job Description metadata/text or confirm READY (triggers eager structuring)',
  security: [{ cookieAuth: [] }],
  request: {
    params: UuidParamSchema,
    body: {
      required: true,
      content: { 'application/json': { schema: UpdateJdBodySchema } },
    },
  },
  responses: {
    200: {
      description: 'Job description updated',
      content: { 'application/json': { schema: JobDescriptionResponseSchema } },
    },
    400: Error400,
    401: Error401,
    403: Error403,
    404: Error404,
    422: Error422,
    502: Error502,
    503: Error503,
    504: Error504,
  },
});

openApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/admin/career-ai/jds/{id}/structure',
  tags: ['Career AI'],
  summary: 'Extract and cache structured JD requirements (REQ-01..NN)',
  security: [{ cookieAuth: [] }],
  request: {
    params: UuidParamSchema,
    body: {
      required: false,
      content: { 'application/json': { schema: StructureJdBodySchema } },
    },
  },
  responses: {
    200: {
      description: 'Structured JD requirements populated or returned from cache',
      content: { 'application/json': { schema: JobDescriptionResponseSchema } },
    },
    400: Error400,
    401: Error401,
    403: Error403,
    404: Error404,
    422: Error422,
    429: Error429,
    502: Error502,
    503: Error503,
    504: Error504,
  },
});

openApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/admin/career-ai/jds/{id}/analyze',
  tags: ['Career AI'],
  summary:
    'Run deterministic hybrid compatibility analysis (supports Idempotency-Key & optional SSE progress stream)',
  security: [{ cookieAuth: [] }],
  request: {
    params: UuidParamSchema,
    headers: AnalyzeHeadersOpenApiSchema,
    body: {
      required: false,
      content: { 'application/json': { schema: AnalyzeJdBodySchema } },
    },
  },
  responses: {
    200: {
      description: 'Reused matching compatibility analysis or SSE progress stream',
      content: {
        'application/json': { schema: CompatibilityAnalysisResponseSchema },
        'text/event-stream': { schema: z.string() },
      },
    },
    201: {
      description: 'Compatibility analysis created',
      content: { 'application/json': { schema: CompatibilityAnalysisResponseSchema } },
    },
    400: Error400,
    401: Error401,
    403: Error403,
    404: Error404,
    409: Error409,
    422: Error422,
    429: Error429,
    502: Error502,
    503: Error503,
    504: Error504,
  },
});

openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/admin/career-ai/jds/{id}/analyses',
  tags: ['Career AI'],
  summary: 'List compatibility analysis history for a Job Description',
  security: [{ cookieAuth: [] }],
  request: { params: UuidParamSchema },
  responses: {
    200: {
      description: 'Compatibility analysis summaries',
      content: { 'application/json': { schema: CompatibilityAnalysisListResponseSchema } },
    },
    401: Error401,
    404: Error404,
  },
});

openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/admin/career-ai/analyses/{analysisId}',
  tags: ['Career AI'],
  summary: 'Get full 18-section compatibility analysis report with profile snapshot',
  security: [{ cookieAuth: [] }],
  request: { params: AnalysisIdParamSchema },
  responses: {
    200: {
      description: 'Full compatibility analysis report',
      content: { 'application/json': { schema: CompatibilityAnalysisResponseSchema } },
    },
    401: Error401,
    404: Error404,
  },
});

openApiRegistry.registerPath({
  method: 'delete',
  path: '/api/v1/admin/career-ai/jds/{id}',
  tags: ['Career AI'],
  summary: 'Delete a Job Description and cascaded analyses/CVs',
  security: [{ cookieAuth: [] }],
  request: { params: UuidParamSchema },
  responses: {
    204: { description: 'Deleted' },
    401: Error401,
    403: Error403,
    404: Error404,
  },
});

// ---------------------------------------------------------------------------
// Tailored CV Versions & Export (Step 4.4)
// ---------------------------------------------------------------------------

const TailoredCvResponseSchema = openApiRegistry.register(
  'TailoredCvResponse',
  dataEnvelope(TailoredCvDtoSchema),
);

const TailoredCvListResponseSchema = openApiRegistry.register(
  'TailoredCvListResponse',
  dataEnvelope(z.array(TailoredCvSummaryDtoSchema)),
);

const ExportCvEventResponseSchema = openApiRegistry.register(
  'ExportCvEventResponse',
  dataEnvelope(ExportCvEventResultDtoSchema),
);

const CvError404 = {
  description: 'Job description, analysis, or CV version not found',
  content: { 'application/json': { schema: ApiErrorSchema } },
};

openApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/admin/career-ai/jds/{id}/cvs/generate',
  tags: ['Career AI'],
  summary:
    'Generate a grounded tailored CV version (new monotonic versionNumber; supports Idempotency-Key)',
  security: [{ cookieAuth: [] }],
  request: {
    params: UuidParamSchema,
    headers: AnalyzeHeadersOpenApiSchema,
    body: {
      required: false,
      content: { 'application/json': { schema: GenerateCvBodySchema } },
    },
  },
  responses: {
    200: {
      description: 'Existing CV version returned for a repeated Idempotency-Key',
      content: { 'application/json': { schema: TailoredCvResponseSchema } },
    },
    201: {
      description: 'Tailored CV version created',
      content: { 'application/json': { schema: TailoredCvResponseSchema } },
    },
    400: Error400,
    401: Error401,
    403: Error403,
    404: CvError404,
    409: Error409,
    422: Error422,
    429: Error429,
    502: Error502,
    503: Error503,
    504: Error504,
  },
});

openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/admin/career-ai/jds/{id}/cvs',
  tags: ['Career AI'],
  summary: 'List tailored CV versions for a Job Description (newest first)',
  security: [{ cookieAuth: [] }],
  request: { params: UuidParamSchema },
  responses: {
    200: {
      description: 'Tailored CV version summaries',
      content: { 'application/json': { schema: TailoredCvListResponseSchema } },
    },
    401: Error401,
    404: CvError404,
  },
});

openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/admin/career-ai/cvs/{versionId}',
  tags: ['Career AI'],
  summary: 'Get a tailored CV version with full CvContent',
  security: [{ cookieAuth: [] }],
  request: { params: CvVersionIdParamSchema },
  responses: {
    200: {
      description: 'Tailored CV version',
      content: { 'application/json': { schema: TailoredCvResponseSchema } },
    },
    401: Error401,
    404: CvError404,
  },
});

openApiRegistry.registerPath({
  method: 'patch',
  path: '/api/v1/admin/career-ai/cvs/{versionId}',
  tags: ['Career AI'],
  summary: 'Edit a tailored CV version (never mutates the base Profile)',
  security: [{ cookieAuth: [] }],
  request: {
    params: CvVersionIdParamSchema,
    body: { content: { 'application/json': { schema: UpdateCvBodySchema } } },
  },
  responses: {
    200: {
      description: 'Tailored CV version updated',
      content: { 'application/json': { schema: TailoredCvResponseSchema } },
    },
    400: Error400,
    401: Error401,
    403: Error403,
    404: CvError404,
  },
});

openApiRegistry.registerPath({
  method: 'delete',
  path: '/api/v1/admin/career-ai/cvs/{versionId}',
  tags: ['Career AI'],
  summary: 'Delete a tailored CV version',
  security: [{ cookieAuth: [] }],
  request: { params: CvVersionIdParamSchema },
  responses: {
    204: { description: 'Tailored CV version deleted' },
    400: Error400,
    401: Error401,
    403: Error403,
    404: CvError404,
  },
});

openApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/admin/career-ai/cvs/{versionId}/export-event',
  tags: ['Career AI'],
  summary:
    'Record a Print-to-PDF or Markdown export (returns deterministic Markdown for MARKDOWN)',
  security: [{ cookieAuth: [] }],
  request: {
    params: CvVersionIdParamSchema,
    body: { content: { 'application/json': { schema: ExportCvEventBodySchema } } },
  },
  responses: {
    200: {
      description: 'Export recorded',
      content: { 'application/json': { schema: ExportCvEventResponseSchema } },
    },
    400: Error400,
    401: Error401,
    403: Error403,
    404: CvError404,
    422: Error422,
  },
});
