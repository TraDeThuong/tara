import '../../shared/openapi/extend-zod.js';
import {
  AssessmentIdParamSchema,
  InsightsHistoryQuerySchema,
  PortfolioAssessmentDtoSchema,
  PortfolioAssessmentHistoryPointSchema,
  PortfolioInsightsOverviewResponseSchema,
  RefreshInsightsBodySchema,
} from '@tara/contracts';
import { z, type ZodTypeAny } from 'zod';
import { ApiErrorSchema, openApiRegistry } from '../../shared/openapi/registry.js';

function dataEnvelope<T extends ZodTypeAny>(schema: T) {
  return z.object({ data: schema });
}

const InsightsOverviewResponseSchema = openApiRegistry.register(
  'PortfolioInsightsOverviewResponse',
  dataEnvelope(PortfolioInsightsOverviewResponseSchema),
);

const InsightsHistoryListResponseSchema = openApiRegistry.register(
  'PortfolioInsightsHistoryResponse',
  dataEnvelope(z.array(PortfolioAssessmentHistoryPointSchema)),
);

const PortfolioAssessmentResponseSchema = openApiRegistry.register(
  'PortfolioAssessmentResponse',
  dataEnvelope(PortfolioAssessmentDtoSchema.nullable()),
);

const Error400 = {
  description: 'Validation or empty published portfolio error',
  content: { 'application/json': { schema: ApiErrorSchema } },
};
const Error401 = {
  description: 'Authentication required',
  content: { 'application/json': { schema: ApiErrorSchema } },
};
const Error403 = {
  description: 'CSRF origin check failed',
  content: { 'application/json': { schema: ApiErrorSchema } },
};
const Error404 = {
  description: 'Portfolio assessment not found',
  content: { 'application/json': { schema: ApiErrorSchema } },
};
const Error429 = {
  description: 'Rate limit exceeded',
  content: { 'application/json': { schema: ApiErrorSchema } },
};
const Error503 = {
  description: 'LLM provider unavailable or not configured',
  content: { 'application/json': { schema: ApiErrorSchema } },
};

openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/admin/insights',
  tags: ['Portfolio Insights'],
  security: [{ SessionCookie: [] }],
  summary:
    'Get live deterministic published analytics, latest AI assessment, sync status, and score history',
  responses: {
    200: {
      description: 'Portfolio insights overview',
      content: { 'application/json': { schema: InsightsOverviewResponseSchema } },
    },
    401: Error401,
  },
});

openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/admin/insights/history',
  tags: ['Portfolio Insights'],
  security: [{ SessionCookie: [] }],
  summary: 'List historical READY portfolio assessment checkpoints',
  request: {
    query: InsightsHistoryQuerySchema,
  },
  responses: {
    200: {
      description: 'Historical assessment checkpoints',
      content: { 'application/json': { schema: InsightsHistoryListResponseSchema } },
    },
    401: Error401,
  },
});

openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/admin/insights/assessments/{assessmentId}',
  tags: ['Portfolio Insights'],
  security: [{ SessionCookie: [] }],
  summary: 'Retrieve a specific portfolio assessment snapshot by ID',
  request: {
    params: AssessmentIdParamSchema,
  },
  responses: {
    200: {
      description: 'Portfolio assessment detail',
      content: { 'application/json': { schema: PortfolioAssessmentResponseSchema } },
    },
    401: Error401,
    404: Error404,
  },
});

openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/admin/insights/events',
  tags: ['Portfolio Insights'],
  security: [{ SessionCookie: [] }],
  summary: 'Subscribe to real-time SSE sync events for auto-publish portfolio assessments',
  responses: {
    200: {
      description: 'Server-Sent Events stream (`connected`, `sync`)',
      content: { 'text/event-stream': { schema: z.string() } },
    },
    401: Error401,
  },
});

openApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/admin/insights/refresh',
  tags: ['Portfolio Insights'],
  security: [{ SessionCookie: [] }],
  summary: 'Manually run or force-rebuild the published Portfolio & Journal AI assessment',
  request: {
    body: {
      required: false,
      content: { 'application/json': { schema: RefreshInsightsBodySchema } },
    },
  },
  responses: {
    200: {
      description: 'Completed or reused portfolio assessment',
      content: { 'application/json': { schema: PortfolioAssessmentResponseSchema } },
    },
    400: Error400,
    401: Error401,
    403: Error403,
    429: Error429,
    503: Error503,
  },
});
