import type { Response } from 'express';
import {
  PaginationQuerySchema,
  type ApiErrorBody,
  type ApiErrorResponse,
  type ApiMeta,
  type ApiSuccessResponse,
  type AuthUser,
  type PaginationQuery,
  type UserRole,
} from '@tara/contracts';

export {
  PaginationQuerySchema,
  type ApiErrorBody,
  type ApiErrorResponse,
  type ApiMeta,
  type ApiSuccessResponse,
  type AuthUser,
  type PaginationQuery,
  type UserRole,
};

export interface RequestContext {
  userId: string;
  ownerId: string;
  sessionId: string;
  role: UserRole;
  user: AuthUser;
}

/**
 * Send a standardized `{ data, meta? }` API success payload.
 */
export function sendSuccess<T>(
  res: Response,
  data: T,
  statusCode = 200,
  meta?: ApiMeta,
): Response<ApiSuccessResponse<T>> {
  const payload: ApiSuccessResponse<T> = meta ? { data, meta } : { data };
  return res.status(statusCode).json(payload);
}
