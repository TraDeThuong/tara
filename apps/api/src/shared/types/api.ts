import type { Response } from 'express';

export interface ApiMeta {
  total?: number;
  page?: number;
  limit?: number;
  [key: string]: unknown;
}

export interface ApiSuccessResponse<T> {
  data: T;
  meta?: ApiMeta;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: unknown;
}

export interface ApiErrorResponse {
  error: ApiErrorBody;
}

export interface RequestContext {
  ownerId: string;
  userRole: 'OWNER' | 'USER';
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
