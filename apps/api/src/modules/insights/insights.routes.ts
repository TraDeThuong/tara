import {
  AssessmentIdParamSchema,
  InsightsHistoryQuerySchema,
  RefreshInsightsBodySchema,
  type AssessmentIdParam,
  type InsightsHistoryQuery,
  type RefreshInsightsBody,
} from '@tara/contracts';
import { Router } from 'express';
import { z } from 'zod';
import { csrfOriginCheck } from '../../shared/middleware/csrf-origin.js';
import { careerAiLimiter } from '../../shared/middleware/rate-limiters.js';
import { requireAuth } from '../../shared/middleware/require-auth.js';
import { validateRequest } from '../../shared/middleware/validate-request.js';
import { sendSuccess } from '../../shared/types/api.js';
import { insightsScheduler } from './insights-scheduler.js';
import {
  getAssessmentById,
  getInsightsOverview,
  listInsightsHistory,
} from './insights.service.js';

const OptionalRefreshInsightsBodySchema = z.preprocess(
  (val) => (val === undefined ? {} : val),
  RefreshInsightsBodySchema,
);

export const adminInsightsRouter = Router();

adminInsightsRouter.use(requireAuth);

adminInsightsRouter.get('/', async (req, res) => {
  const overview = await getInsightsOverview(req.auth!.userId, insightsScheduler);
  sendSuccess(res, overview);
});

adminInsightsRouter.get(
  '/history',
  validateRequest({ query: InsightsHistoryQuerySchema }),
  async (req, res) => {
    const { limit } = req.validated!.query as InsightsHistoryQuery;
    const items = await listInsightsHistory(req.auth!.userId, limit);
    sendSuccess(res, items);
  },
);

adminInsightsRouter.get(
  '/assessments/:assessmentId',
  validateRequest({ params: AssessmentIdParamSchema }),
  async (req, res) => {
    const { assessmentId } = req.validated!.params as AssessmentIdParam;
    const assessment = await getAssessmentById(req.auth!.userId, assessmentId);
    sendSuccess(res, assessment);
  },
);

adminInsightsRouter.get('/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const ownerId = req.auth!.userId;
  const writeEvent = (eventName: string, payload: unknown) => {
    if (res.writableEnded) return;
    res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
  };

  writeEvent('connected', {
    syncState: insightsScheduler.isRunning(ownerId)
      ? 'RUNNING'
      : insightsScheduler.isQueued(ownerId)
        ? 'QUEUED'
        : 'UP_TO_DATE',
    assessmentId: null,
    publishedSnapshotHash: '',
    message: 'Listening for portfolio insights updates.',
    timestamp: new Date().toISOString(),
  });

  const unsubscribe = insightsScheduler.subscribe(ownerId, (event) => {
    writeEvent('sync', event);
  });

  const heartbeat = setInterval(() => {
    if (!res.writableEnded) {
      res.write(': heartbeat\n\n');
    }
  }, 15_000);

  req.on('close', () => {
    clearInterval(heartbeat);
    unsubscribe();
    if (!res.writableEnded) {
      res.end();
    }
  });
});

adminInsightsRouter.post(
  '/refresh',
  csrfOriginCheck,
  careerAiLimiter,
  validateRequest({ body: OptionalRefreshInsightsBodySchema }),
  async (req, res) => {
    const body = req.validated!.body as RefreshInsightsBody;
    const assessment = await insightsScheduler.triggerManualRefresh(
      req.auth!.userId,
      body.force,
    );
    sendSuccess(res, assessment);
  },
);
