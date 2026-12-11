import type {
  InsightsSyncEvent,
  PortfolioAssessmentDto,
  PortfolioAssessmentHistoryPoint,
  PortfolioInsightsOverviewResponse,
} from '@tara/contracts';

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
 * Admin Portfolio & Journal Insights API composable backed by `useApi()`.
 */
export function useInsights() {
  const api = useApi();

  async function getOverview(): Promise<PortfolioInsightsOverviewResponse> {
    return api.requestData<PortfolioInsightsOverviewResponse>('/api/v1/admin/insights');
  }

  async function listHistory(
    limit = 20,
  ): Promise<PortfolioAssessmentHistoryPoint[]> {
    return api.requestData<PortfolioAssessmentHistoryPoint[]>(
      '/api/v1/admin/insights/history',
      { query: { limit } },
    );
  }

  async function getAssessment(
    assessmentId: string,
  ): Promise<PortfolioAssessmentDto> {
    return api.requestData<PortfolioAssessmentDto>(
      `/api/v1/admin/insights/assessments/${encodeURIComponent(assessmentId)}`,
    );
  }

  async function refreshInsights(
    force = false,
  ): Promise<PortfolioAssessmentDto | null> {
    return api.requestData<PortfolioAssessmentDto | null>(
      '/api/v1/admin/insights/refresh',
      {
        method: 'POST',
        body: { force },
      },
    );
  }

  /**
   * Subscribe to real-time SSE sync events using fetch + credentials so cookies
   * and same-origin/CORS headers work identically to standard API calls.
   */
  function connectSyncEvents(
    onEvent: (event: InsightsSyncEvent) => void,
    onError?: (err: unknown) => void,
  ): () => void {
    const controller = new AbortController();
    let closed = false;

    const run = async () => {
      try {
        const response = await fetch(`${api.baseURL}/api/v1/admin/insights/events`, {
          method: 'GET',
          credentials: 'include',
          headers: { Accept: 'text/event-stream' },
          signal: controller.signal,
        });

        if (!response.ok || !response.body) {
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        try {
          while (!closed) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const parts = buffer.split(/\r?\n\r?\n/);
            buffer = parts.pop() ?? '';

            for (const part of parts) {
              const parsed = parseSseFrame(part);
              if (!parsed || parsed.event !== 'sync') continue;
              try {
                const payload = JSON.parse(parsed.data) as InsightsSyncEvent;
                onEvent(payload);
              } catch {
                // Ignore malformed SSE payload
              }
            }
          }
        } finally {
          reader.releaseLock();
        }
      } catch (err) {
        if (!closed && err instanceof Error && err.name !== 'AbortError') {
          onError?.(err);
        }
      }
    };

    void run();

    return () => {
      closed = true;
      controller.abort();
    };
  }

  return {
    getOverview,
    listHistory,
    getAssessment,
    refreshInsights,
    connectSyncEvents,
  };
}
