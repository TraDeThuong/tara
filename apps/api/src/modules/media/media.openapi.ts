import {
  MediaPresignBodySchema,
  MediaPresignResponseSchema,
  UuidParamSchema,
} from '@tara/contracts';
import { z } from 'zod';
import { ApiErrorSchema, openApiRegistry } from '../../shared/openapi/registry.js';

const PresignSuccessSchema = z.object({
  data: MediaPresignResponseSchema,
});

openApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/admin/media/presign',
  tags: ['Admin Media'],
  summary: 'Create a Cloudflare R2 presigned upload URL and PENDING MediaAsset',
  security: [{ cookieAuth: [] }],
  request: {
    body: {
      required: true,
      content: {
        'application/json': {
          schema: MediaPresignBodySchema,
        },
      },
    },
  },
  responses: {
    201: {
      description: 'Presigned upload URL created',
      content: {
        'application/json': {
          schema: PresignSuccessSchema,
        },
      },
    },
    400: {
      description: 'Validation error',
      content: {
        'application/json': {
          schema: ApiErrorSchema,
        },
      },
    },
    401: {
      description: 'Authentication required',
      content: {
        'application/json': {
          schema: ApiErrorSchema,
        },
      },
    },
    415: {
      description: 'Unsupported media MIME type',
      content: {
        'application/json': {
          schema: ApiErrorSchema,
        },
      },
    },
    503: {
      description: 'Media storage is not configured',
      content: {
        'application/json': {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

openApiRegistry.registerPath({
  method: 'delete',
  path: '/api/v1/admin/media/{id}',
  tags: ['Admin Media'],
  summary: 'Delete an unreferenced MediaAsset and its R2 object',
  security: [{ cookieAuth: [] }],
  request: {
    params: UuidParamSchema,
  },
  responses: {
    204: {
      description: 'MediaAsset deleted',
    },
    401: {
      description: 'Authentication required',
      content: {
        'application/json': {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: 'MediaAsset not found',
      content: {
        'application/json': {
          schema: ApiErrorSchema,
        },
      },
    },
    409: {
      description: 'MediaAsset is currently referenced by portfolio content',
      content: {
        'application/json': {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});
