export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;
  public readonly isOperational = true;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, AppError.prototype);
  }

  static badRequest(code: string, message: string, details?: unknown): AppError {
    return new AppError(400, code, message, details);
  }

  static unauthorized(code = 'UNAUTHORIZED', message = 'Authentication required.'): AppError {
    return new AppError(401, code, message);
  }

  static forbidden(code = 'FORBIDDEN', message = 'Access denied.'): AppError {
    return new AppError(403, code, message);
  }

  static notFound(code = 'NOT_FOUND', message = 'Resource not found.'): AppError {
    return new AppError(404, code, message);
  }

  static conflict(code = 'CONFLICT', message = 'Resource conflict.', details?: unknown): AppError {
    return new AppError(409, code, message, details);
  }

  static unprocessable(
    code = 'UNPROCESSABLE_ENTITY',
    message = 'Unprocessable entity.',
    details?: unknown,
  ): AppError {
    return new AppError(422, code, message, details);
  }

  static internal(
    code = 'INTERNAL_SERVER_ERROR',
    message = 'An unexpected error occurred.',
  ): AppError {
    return new AppError(500, code, message);
  }
}
