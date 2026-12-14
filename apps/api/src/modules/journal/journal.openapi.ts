import '../../shared/openapi/extend-zod.js';
import {
  CreateJournalPostBodySchema,
  JournalPostDetailDtoSchema,
  JournalProfileDtoSchema,
  JournalSlugParamSchema,
  PublicJournalDataSchema,
  PublicJournalPostDetailDataSchema,
  UpdateJournalPostBodySchema,
  UpdateJournalProfileBodySchema,
  UuidParamSchema,
} from '@tara/contracts';
import { z, type ZodTypeAny } from 'zod';
import { ApiErrorSchema, openApiRegistry } from '../../shared/openapi/registry.js';

function dataEnvelope<T extends ZodTypeAny>(schema: T) {
  return z.object({ data: schema });
}

const PublicJournalResponseSchema = openApiRegistry.register(
  'PublicJournalResponse',
  dataEnvelope(PublicJournalDataSchema),
);

const PublicJournalPostDetailResponseSchema = openApiRegistry.register(
  'PublicJournalPostDetailResponse',
  dataEnvelope(PublicJournalPostDetailDataSchema),
);

const AdminJournalProfileResponseSchema = openApiRegistry.register(
  'AdminJournalProfileResponse',
  dataEnvelope(JournalProfileDtoSchema.nullable()),
);

const JournalProfileResponseSchema = openApiRegistry.register(
  'JournalProfileResponse',
  dataEnvelope(JournalProfileDtoSchema),
);

const JournalPostResponseSchema = openApiRegistry.register(
  'JournalPostResponse',
  dataEnvelope(JournalPostDetailDtoSchema),
);

const JournalPostListResponseSchema = openApiRegistry.register(
  'JournalPostListResponse',
  dataEnvelope(z.array(JournalPostDetailDtoSchema)),
);

const Error400 = {
  description: 'Validation error',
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
  description: 'Journal resource not found',
  content: { 'application/json': { schema: ApiErrorSchema } },
};

const Error409 = {
  description: 'Journal post slug conflict',
  content: { 'application/json': { schema: ApiErrorSchema } },
};

openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/public/journal',
  tags: ['Public Journal'],
  summary: 'Get published Journal showcase profile and published article summaries',
  responses: {
    200: {
      description: 'Published journal showcase and article directory',
      content: { 'application/json': { schema: PublicJournalResponseSchema } },
    },
    404: Error404,
  },
});

openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/public/journal/posts/{slug}',
  tags: ['Public Journal'],
  summary: 'Get a single PUBLISHED journal post by slug',
  request: {
    params: JournalSlugParamSchema,
  },
  responses: {
    200: {
      description: 'Published journal post with next article link',
      content: { 'application/json': { schema: PublicJournalPostDetailResponseSchema } },
    },
    400: Error400,
    404: Error404,
  },
});

openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/admin/journal/profile',
  tags: ['Admin Journal'],
  summary: 'Get the authenticated owner Journal showcase profile',
  security: [{ cookieAuth: [] }],
  responses: {
    200: {
      description: 'Owner journal showcase profile or null',
      content: { 'application/json': { schema: AdminJournalProfileResponseSchema } },
    },
    401: Error401,
  },
});

openApiRegistry.registerPath({
  method: 'put',
  path: '/api/v1/admin/journal/profile',
  tags: ['Admin Journal'],
  summary: 'Create or update the authenticated owner Journal showcase profile',
  security: [{ cookieAuth: [] }],
  request: {
    body: {
      required: true,
      content: {
        'application/json': {
          schema: UpdateJournalProfileBodySchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Saved journal showcase profile',
      content: { 'application/json': { schema: JournalProfileResponseSchema } },
    },
    400: Error400,
    401: Error401,
    403: Error403,
    404: Error404,
  },
});

openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/admin/journal/posts',
  tags: ['Admin Journal'],
  summary: 'List all journal posts (DRAFT and PUBLISHED) for the authenticated owner',
  security: [{ cookieAuth: [] }],
  responses: {
    200: {
      description: 'All owner journal posts',
      content: { 'application/json': { schema: JournalPostListResponseSchema } },
    },
    401: Error401,
  },
});

openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/admin/journal/posts/{id}',
  tags: ['Admin Journal'],
  summary: 'Get a single journal post by ID',
  security: [{ cookieAuth: [] }],
  request: {
    params: UuidParamSchema,
  },
  responses: {
    200: {
      description: 'Journal post details',
      content: { 'application/json': { schema: JournalPostResponseSchema } },
    },
    400: Error400,
    401: Error401,
    404: Error404,
  },
});

openApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/admin/journal/posts',
  tags: ['Admin Journal'],
  summary: 'Create a new journal post',
  security: [{ cookieAuth: [] }],
  request: {
    body: {
      required: true,
      content: {
        'application/json': {
          schema: CreateJournalPostBodySchema,
        },
      },
    },
  },
  responses: {
    201: {
      description: 'Created journal post',
      content: { 'application/json': { schema: JournalPostResponseSchema } },
    },
    400: Error400,
    401: Error401,
    403: Error403,
    404: Error404,
    409: Error409,
  },
});

openApiRegistry.registerPath({
  method: 'patch',
  path: '/api/v1/admin/journal/posts/{id}',
  tags: ['Admin Journal'],
  summary: 'Update or publish/unpublish a journal post',
  security: [{ cookieAuth: [] }],
  request: {
    params: UuidParamSchema,
    body: {
      required: true,
      content: {
        'application/json': {
          schema: UpdateJournalPostBodySchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Updated journal post',
      content: { 'application/json': { schema: JournalPostResponseSchema } },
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
  path: '/api/v1/admin/journal/posts/{id}',
  tags: ['Admin Journal'],
  summary: 'Delete a journal post and clean up unreferenced R2 cover media',
  security: [{ cookieAuth: [] }],
  request: {
    params: UuidParamSchema,
  },
  responses: {
    204: {
      description: 'Journal post deleted',
    },
    400: Error400,
    401: Error401,
    403: Error403,
    404: Error404,
  },
});
