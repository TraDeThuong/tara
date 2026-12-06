export type {
  ApiErrorBody,
  ApiErrorResponse,
  ApiMeta,
  ApiSuccessResponse,
  AuthSessionData,
  AuthUser,
  HealthCheckResponse,
  LoginPayload,
  PaginationQuery,
} from '@tara/contracts';

export class ApiClientError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}
