import type { NitroFetchOptions, NitroFetchRequest } from 'nitropack';
import {
  ApiClientError,
  type ApiErrorResponse,
  type ApiSuccessResponse,
  type HealthCheckResponse,
} from '~/types/api';

type FetchOptions = NitroFetchOptions<NitroFetchRequest>;

function isApiErrorResponse(value: unknown): value is ApiErrorResponse {
  if (typeof value !== 'object' || value === null || !('error' in value)) {
    return false;
  }
  const err = (value as { error?: unknown }).error;
  return (
    typeof err === 'object' &&
    err !== null &&
    typeof (err as { code?: unknown }).code === 'string' &&
    typeof (err as { message?: unknown }).message === 'string'
  );
}

function toApiClientError(err: unknown): ApiClientError {
  if (err instanceof ApiClientError) {
    return err;
  }

  const fetchErr = err as {
    statusCode?: number;
    status?: number;
    data?: unknown;
    message?: string;
  };
  const statusCode = fetchErr?.statusCode ?? fetchErr?.status ?? 500;

  if (isApiErrorResponse(fetchErr?.data)) {
    return new ApiClientError(
      statusCode,
      fetchErr.data.error.code,
      fetchErr.data.error.message,
      fetchErr.data.error.details,
    );
  }

  return new ApiClientError(
    statusCode,
    'NETWORK_OR_UNKNOWN_ERROR',
    fetchErr?.message || 'Unable to reach API server.',
  );
}

/**
 * Typed API client composable for TARA `apps/api`.
 * Handles SSR vs. client base URLs, `HttpOnly` cookie and request ID forwarding on SSR,
 * and standardized `{ data, meta? }` / `{ error }` payloads.
 */
export function useApi() {
  const config = useRuntimeConfig();
  const ssrHeaders = import.meta.server ? useRequestHeaders(['cookie', 'x-request-id']) : undefined;

  const rawBaseUrl =
    import.meta.server && config.apiBase ? config.apiBase : config.public.apiBase;
  const baseURL = rawBaseUrl.replace(/\/+$/, '');

  async function requestRaw<T>(path: string, options: FetchOptions = {}): Promise<T> {
    const mergedHeaders = new Headers(options.headers as HeadersInit | undefined);
    if (import.meta.server && ssrHeaders?.cookie && !mergedHeaders.has('cookie')) {
      mergedHeaders.set('cookie', ssrHeaders.cookie);
    }
    if (import.meta.server && ssrHeaders?.['x-request-id']) {
      mergedHeaders.set('x-request-id', ssrHeaders['x-request-id']);
    }

    try {
      return (await $fetch<T>(path, {
        ...options,
        baseURL,
        credentials: 'include',
        headers: mergedHeaders,
      })) as T;
    } catch (error) {
      throw toApiClientError(error);
    }
  }

  async function request<T>(
    path: string,
    options: FetchOptions = {},
  ): Promise<ApiSuccessResponse<T>> {
    return requestRaw<ApiSuccessResponse<T>>(path, options);
  }

  async function requestData<T>(path: string, options: FetchOptions = {}): Promise<T> {
    const response = await request<T>(path, options);
    return response.data;
  }

  async function checkHealth(): Promise<HealthCheckResponse> {
    return requestRaw<HealthCheckResponse>('/health');
  }

  return {
    baseURL,
    requestRaw,
    request,
    requestData,
    checkHealth,
  };
}
