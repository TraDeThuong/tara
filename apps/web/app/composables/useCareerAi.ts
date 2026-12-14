import type {
  AnalyzeProgressEvent,
  ApiErrorResponse,
  ApiSuccessResponse,
  CompatibilityAnalysisDto,
  CompatibilityAnalysisSummaryDto,
  CreatePasteJdBody,
  CvExportFormat,
  EmploymentType,
  ExportCvEventResultDto,
  FetchUrlJdBody,
  JdProcessingStatus,
  JobDescriptionDto,
  ProfileAiDigestStatusDto,
  ProfileContextExportDto,
  StructureJdBody,
  TailoredCvDto,
  TailoredCvSummaryDto,
  UpdateCvBody,
  UpdateJdBody,
} from '@tara/contracts';
import { ApiClientError } from '~/types/api';

export interface JdDetailResponse {
  jd: JobDescriptionDto;
  latestAnalysis: CompatibilityAnalysisSummaryDto | null;
  cvVersionsCount: number;
}

export interface PdfJdMetadata {
  title?: string;
  company?: string;
  location?: string;
  employmentType?: EmploymentType;
}

export interface AnalyzeJdOptions {
  forceReanalyze?: boolean;
  idempotencyKey?: string;
  onProgress?: (event: AnalyzeProgressEvent) => void;
}

export interface GenerateCvInput {
  compatibilityAnalysisId?: string;
  templateId?: TailoredCvDto['templateId'];
  title?: string;
  idempotencyKey?: string;
}

export interface AnalyzeJdResult {
  analysis: CompatibilityAnalysisDto;
  reused: boolean;
}

interface SseDonePayload {
  stage: 'done';
  message: string;
  reused: boolean;
  analysis: CompatibilityAnalysisDto;
}

interface SseErrorPayload {
  stage: 'error';
  error: {
    code: string;
    message: string;
    statusCode: number;
  };
}

function parseSseFrame(frame: string): { event: string; data: string } | null {
  const lines = frame.split(/\r?\n/);
  let eventName = 'message';
  const dataLines: string[] = [];

  for (const line of lines) {
    if (!line || line.startsWith(':')) continue;
    if (line.startsWith('event:')) {
      eventName = line.slice(6).trim();
    } else if (line.startsWith('data:')) {
      dataLines.push(line.slice(5).trimStart());
    }
  }

  if (dataLines.length === 0) return null;
  return { event: eventName, data: dataLines.join('\n') };
}

/**
 * Admin Career AI API composable backed by `useApi()`.
 */
export function useCareerAi() {
  const api = useApi();

  async function listJds(params?: {
    page?: number;
    limit?: number;
    status?: JdProcessingStatus;
  }): Promise<ApiSuccessResponse<JobDescriptionDto[]>> {
    return api.request<JobDescriptionDto[]>('/api/v1/admin/career-ai/jds', {
      query: {
        page: params?.page ?? 1,
        limit: params?.limit ?? 10,
        ...(params?.status ? { status: params.status } : {}),
      },
    });
  }

  async function getJdDetail(id: string): Promise<JdDetailResponse> {
    return api.requestData<JdDetailResponse>(
      `/api/v1/admin/career-ai/jds/${encodeURIComponent(id)}`,
    );
  }

  async function createPasteJd(body: CreatePasteJdBody): Promise<JobDescriptionDto> {
    return api.requestData<JobDescriptionDto>('/api/v1/admin/career-ai/jds', {
      method: 'POST',
      body,
    });
  }

  async function uploadPdfJd(
    file: File,
    metadata?: PdfJdMetadata,
  ): Promise<JobDescriptionDto> {
    const formData = new FormData();
    formData.append('file', file);
    if (metadata?.title?.trim()) formData.append('title', metadata.title.trim());
    if (metadata?.company?.trim()) formData.append('company', metadata.company.trim());
    if (metadata?.location?.trim()) formData.append('location', metadata.location.trim());
    if (metadata?.employmentType) {
      formData.append('employmentType', metadata.employmentType);
    }

    return api.requestData<JobDescriptionDto>(
      '/api/v1/admin/career-ai/jds/upload-pdf',
      {
        method: 'POST',
        body: formData,
      },
    );
  }

  async function fetchUrlJd(body: FetchUrlJdBody): Promise<JobDescriptionDto> {
    return api.requestData<JobDescriptionDto>(
      '/api/v1/admin/career-ai/jds/fetch-url',
      {
        method: 'POST',
        body,
      },
    );
  }

  async function updateJd(id: string, body: UpdateJdBody): Promise<JobDescriptionDto> {
    return api.requestData<JobDescriptionDto>(
      `/api/v1/admin/career-ai/jds/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body,
      },
    );
  }

  async function structureJd(
    id: string,
    body?: Partial<StructureJdBody>,
  ): Promise<JobDescriptionDto> {
    return api.requestData<JobDescriptionDto>(
      `/api/v1/admin/career-ai/jds/${encodeURIComponent(id)}/structure`,
      {
        method: 'POST',
        body: { forceRestructure: body?.forceRestructure ?? false },
      },
    );
  }

  async function deleteJd(id: string): Promise<void> {
    await api.requestRaw<void>(
      `/api/v1/admin/career-ai/jds/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
  }

  async function listJdAnalyses(
    jdId: string,
  ): Promise<CompatibilityAnalysisSummaryDto[]> {
    return api.requestData<CompatibilityAnalysisSummaryDto[]>(
      `/api/v1/admin/career-ai/jds/${encodeURIComponent(jdId)}/analyses`,
    );
  }

  async function getAnalysis(analysisId: string): Promise<CompatibilityAnalysisDto> {
    return api.requestData<CompatibilityAnalysisDto>(
      `/api/v1/admin/career-ai/analyses/${encodeURIComponent(analysisId)}`,
    );
  }

  async function getProfileDigestStatus(): Promise<ProfileAiDigestStatusDto> {
    return api.requestData<ProfileAiDigestStatusDto>(
      '/api/v1/admin/career-ai/profile-digest',
    );
  }

  async function getProfileContext(options?: {
    redactPii?: boolean;
  }): Promise<ProfileContextExportDto> {
    return api.requestData<ProfileContextExportDto>(
      '/api/v1/admin/career-ai/profile-context',
      {
        query: {
          redactPii: options?.redactPii ? 'true' : 'false',
        },
      },
    );
  }

  async function refreshProfileDigest(force = false): Promise<ProfileAiDigestStatusDto> {
    return api.requestData<ProfileAiDigestStatusDto>(
      '/api/v1/admin/career-ai/profile-digest/refresh',
      {
        method: 'POST',
        body: { force },
      },
    );
  }

  async function analyzeJd(
    jdId: string,
    options?: AnalyzeJdOptions,
  ): Promise<AnalyzeJdResult> {
    const url = `${api.baseURL}/api/v1/admin/career-ai/jds/${encodeURIComponent(jdId)}/analyze`;
    const headers: Record<string, string> = {
      Accept: 'text/event-stream, application/json',
      'Content-Type': 'application/json',
    };
    if (options?.idempotencyKey) {
      headers['Idempotency-Key'] = options.idempotencyKey;
    }

    const response = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify({ forceReanalyze: options?.forceReanalyze ?? false }),
    });

    if (!response.ok) {
      let parsedError: ApiErrorResponse | null = null;
      try {
        parsedError = (await response.json()) as ApiErrorResponse;
      } catch {
        parsedError = null;
      }
      if (parsedError?.error?.code && parsedError.error.message) {
        throw new ApiClientError(
          response.status,
          parsedError.error.code,
          parsedError.error.message,
          parsedError.error.details,
        );
      }
      throw new ApiClientError(
        response.status,
        'ANALYSIS_REQUEST_FAILED',
        `Compatibility analysis failed with status ${response.status}.`,
      );
    }

    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.includes('text/event-stream')) {
      const payload = (await response.json()) as ApiSuccessResponse<CompatibilityAnalysisDto>;
      return {
        analysis: payload.data,
        reused: response.status === 200,
      };
    }

    if (!response.body) {
      throw new ApiClientError(
        502,
        'STREAM_UNAVAILABLE',
        'SSE response stream was empty.',
      );
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let finalResult: AnalyzeJdResult | null = null;

    const handleFrame = (rawFrame: string) => {
      const parsedFrame = parseSseFrame(rawFrame);
      if (!parsedFrame) return;

      if (parsedFrame.event === 'progress') {
        const progress = JSON.parse(parsedFrame.data) as AnalyzeProgressEvent;
        options?.onProgress?.(progress);
      } else if (parsedFrame.event === 'done') {
        const done = JSON.parse(parsedFrame.data) as SseDonePayload;
        finalResult = {
          analysis: done.analysis,
          reused: done.reused,
        };
      } else if (parsedFrame.event === 'error') {
        const errPayload = JSON.parse(parsedFrame.data) as SseErrorPayload;
        throw new ApiClientError(
          errPayload.error.statusCode || 500,
          errPayload.error.code || 'ANALYSIS_FAILED',
          errPayload.error.message || 'Compatibility analysis failed.',
        );
      }
    };

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split(/\r?\n\r?\n/);
        buffer = parts.pop() ?? '';
        for (const part of parts) {
          handleFrame(part);
        }
      }

      buffer += decoder.decode();
      if (buffer.trim()) {
        for (const part of buffer.split(/\r?\n\r?\n/)) {
          handleFrame(part);
        }
      }
    } finally {
      reader.releaseLock();
    }

    if (!finalResult) {
      throw new ApiClientError(
        502,
        'STREAM_INTERRUPTED',
        'Compatibility analysis stream ended before completion.',
      );
    }

    return finalResult;
  }

  async function generateCv(jdId: string, input?: GenerateCvInput): Promise<TailoredCvDto> {
    const { idempotencyKey, ...body } = input ?? {};
    return api.requestData<TailoredCvDto>(
      `/api/v1/admin/career-ai/jds/${encodeURIComponent(jdId)}/cvs/generate`,
      {
        method: 'POST',
        body,
        ...(idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : {}),
      },
    );
  }

  async function listJdCvs(jdId: string): Promise<TailoredCvSummaryDto[]> {
    return api.requestData<TailoredCvSummaryDto[]>(
      `/api/v1/admin/career-ai/jds/${encodeURIComponent(jdId)}/cvs`,
    );
  }

  async function getCv(versionId: string): Promise<TailoredCvDto> {
    return api.requestData<TailoredCvDto>(
      `/api/v1/admin/career-ai/cvs/${encodeURIComponent(versionId)}`,
    );
  }

  async function updateCv(versionId: string, body: UpdateCvBody): Promise<TailoredCvDto> {
    return api.requestData<TailoredCvDto>(
      `/api/v1/admin/career-ai/cvs/${encodeURIComponent(versionId)}`,
      { method: 'PATCH', body },
    );
  }

  async function deleteCv(versionId: string): Promise<void> {
    await api.requestRaw<void>(
      `/api/v1/admin/career-ai/cvs/${encodeURIComponent(versionId)}`,
      { method: 'DELETE' },
    );
  }

  async function recordCvExport(
    versionId: string,
    format: CvExportFormat,
  ): Promise<ExportCvEventResultDto> {
    return api.requestData<ExportCvEventResultDto>(
      `/api/v1/admin/career-ai/cvs/${encodeURIComponent(versionId)}/export-event`,
      { method: 'POST', body: { format } },
    );
  }

  return {
    listJds,
    getJdDetail,
    createPasteJd,
    uploadPdfJd,
    fetchUrlJd,
    updateJd,
    structureJd,
    deleteJd,
    listJdAnalyses,
    getAnalysis,
    analyzeJd,
    getProfileDigestStatus,
    getProfileContext,
    refreshProfileDigest,
    generateCv,
    listJdCvs,
    getCv,
    updateCv,
    deleteCv,
    recordCvExport,
  };
}
