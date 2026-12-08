import '../../shared/openapi/extend-zod.js';
import {
  ContactListMetaSchema,
  ContactMessageDtoSchema,
  CreateContactBodySchema,
  CreateContactResponseSchema,
  MarkContactReadBodySchema,
  PaginationQuerySchema,
  UuidParamSchema,
} from '@tara/contracts';
import { z, type ZodTypeAny } from 'zod';
import { ApiErrorSchema, openApiRegistry } from '../../shared/openapi/registry.js';

function dataEnvelope<T extends ZodTypeAny>(schema: T) {
  return z.object({ data: schema });
}

const CreateContactSuccessSchema = openApiRegistry.register(
  'CreateContactResponse',
  dataEnvelope(CreateContactResponseSchema),
);

const ContactMessageResponseSchema = openApiRegistry.register(
  'ContactMessageResponse',
  dataEnvelope(ContactMessageDtoSchema),
);

const ContactMessageListResponseSchema = openApiRegistry.register(
  'ContactMessageListResponse',
  z.object({
    data: z.array(ContactMessageDtoSchema),
    meta: ContactListMetaSchema,
  }),
);

// OpenAPI-safe query schema (avoids .transform() inside zod-to-openapi)
const ContactListOpenApiQuerySchema = PaginationQuerySchema.extend({
  isRead: z.enum(['true', 'false']).optional(),
});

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
  description: 'Contact message not found',
  content: { 'application/json': { schema: ApiErrorSchema } },
};

const Error429 = {
  description: 'Rate limit exceeded',
  content: { 'application/json': { schema: ApiErrorSchema } },
};

openApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/public/contact',
  tags: ['Public Contact'],
  summary: 'Submit a public contact message (rate-limited; sends optional Gmail notification)',
  request: {
    body: {
      required: true,
      content: {
        'application/json': {
          schema: CreateContactBodySchema,
        },
      },
    },
  },
  responses: {
    201: {
      description: 'Contact message persisted',
      content: { 'application/json': { schema: CreateContactSuccessSchema } },
    },
    400: Error400,
    429: Error429,
  },
});

openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/admin/contact-messages',
  tags: ['Admin Inbox'],
  summary: 'List paginated contact messages with unreadCount metadata',
  security: [{ cookieAuth: [] }],
  request: {
    query: ContactListOpenApiQuerySchema,
  },
  responses: {
    200: {
      description: 'Paginated contact messages',
      content: { 'application/json': { schema: ContactMessageListResponseSchema } },
    },
    400: Error400,
    401: Error401,
  },
});

openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/admin/contact-messages/{id}',
  tags: ['Admin Inbox'],
  summary: 'Get a single contact message by ID',
  security: [{ cookieAuth: [] }],
  request: {
    params: UuidParamSchema,
  },
  responses: {
    200: {
      description: 'Contact message details',
      content: { 'application/json': { schema: ContactMessageResponseSchema } },
    },
    400: Error400,
    401: Error401,
    404: Error404,
  },
});

openApiRegistry.registerPath({
  method: 'patch',
  path: '/api/v1/admin/contact-messages/{id}/read',
  tags: ['Admin Inbox'],
  summary: 'Mark a contact message as read or unread',
  security: [{ cookieAuth: [] }],
  request: {
    params: UuidParamSchema,
    body: {
      required: true,
      content: {
        'application/json': {
          schema: MarkContactReadBodySchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Updated contact message',
      content: { 'application/json': { schema: ContactMessageResponseSchema } },
    },
    400: Error400,
    401: Error401,
    403: Error403,
    404: Error404,
  },
});

openApiRegistry.registerPath({
  method: 'delete',
  path: '/api/v1/admin/contact-messages/{id}',
  tags: ['Admin Inbox'],
  summary: 'Delete a contact message',
  security: [{ cookieAuth: [] }],
  request: {
    params: UuidParamSchema,
  },
  responses: {
    204: {
      description: 'Contact message deleted',
    },
    400: Error400,
    401: Error401,
    403: Error403,
    404: Error404,
  },
});
