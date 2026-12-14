import {
  AnalysisIdParamSchema,
  AnalyzeJdBodySchema,
  CreatePasteJdBodySchema,
  CvVersionIdParamSchema,
  EmploymentTypeSchema,
  ExportCvEventBodySchema,
  FetchUrlJdBodySchema,
  GenerateCvBodySchema,
  JdListQuerySchema,
  ProfileContextQuerySchema,
  RefreshProfileDigestBodySchema,
  StructureJdBodySchema,
  UpdateCvBodySchema,
  UpdateJdBodySchema,
  UuidParamSchema,
  type AnalysisIdParam,
  type AnalyzeJdBody,
  type CreatePasteJdBody,
  type CvVersionIdParam,
  type ExportCvEventBody,
  type FetchUrlJdBody,
  type GenerateCvBody,
  type JdListQuery,
  type ProfileContextQuery,
  type RefreshProfileDigestBody,
  type StructureJdBody,
  type UpdateCvBody,
  type UpdateJdBody,
  type UuidParam,
} from '@tara/contracts';
import { type NextFunction, type Request, type Response, Router } from 'express';
import multer, { MulterError } from 'multer';
import { z } from 'zod';
import { AppError } from '../../shared/errors/app-error.js';
import { logger } from '../../shared/logging/logger.js';
import { csrfOriginCheck } from '../../shared/middleware/csrf-origin.js';
import { careerAiLimiter } from '../../shared/middleware/rate-limiters.js';
import { requireAuth } from '../../shared/middleware/require-auth.js';
import { validateRequest } from '../../shared/middleware/validate-request.js';
import { sendSuccess } from '../../shared/types/api.js';
import {
  getExternalProfileContext,
  getProfileDigestStatus,
  refreshProfileDigest,
} from './analysis/index.js';
import {
  analyzeJobDescription,
  createPasteJd,
  createPdfJd,
  createUrlJd,
  deleteJd,
  getCompatibilityAnalysis,
  getJdDetail,
  listJdAnalyses,
  listJds,
  structureJobDescription,
  updateJd,
} from './career-ai.service.js';
import {
  deleteTailoredCv,
  generateTailoredCv,
  getTailoredCv,
  listJdCvVersions,
  recordCvExportEvent,
  updateTailoredCv,
} from './cv/index.js';
import { PDF_MAX_BYTES } from './ingestion/index.js';

const optionalFormText = z.preprocess(
  (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
  z.string().trim().min(1).max(200).optional(),
);

const optionalFormEmploymentType = z.preprocess(
  (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
  EmploymentTypeSchema.optional(),
);

const PdfMetadataBodySchema = z.object({
  title: optionalFormText,
  company: optionalFormText,
  location: optionalFormText,
  employmentType: optionalFormEmploymentType,
});

const OptionalStructureJdBodySchema = z.preprocess(
  (val) => (val === undefined ? {} : val),
  StructureJdBodySchema,
);

const OptionalAnalyzeJdBodySchema = z.preprocess(
  (val) => (val === undefined ? {} : val),
  AnalyzeJdBodySchema,
);

const OptionalGenerateCvBodySchema = z.preprocess(
  (val) => (val === undefined ? {} : val),
  GenerateCvBodySchema,
);

const OptionalRefreshDigestBodySchema = z.preprocess(
  (val) => (val === undefined ? {} : val),
  RefreshProfileDigestBodySchema,
);

function parseIdempotencyKeyHeader(req: Request): string | undefined {
  const raw = req.header('idempotency-key');
  if (raw === undefined) return undefined;
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > 128) {
    throw AppError.badRequest(
      'VALIDATION_ERROR',
      'Idempotency-Key header must be between 1 and 128 characters.',
    );
  }
  return trimmed;
}

function serializeSseError(err: unknown): {
  code: string;
  message: string;
  statusCode: number;
} {
  if (err instanceof AppError) {
    return {
      code: err.code,
      message: err.message,
      statusCode: err.statusCode,
    };
  }
  return {
    code: 'INTERNAL_SERVER_ERROR',
    message: 'An unexpected error occurred during compatibility analysis.',
    statusCode: 500,
  };
}

const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: PDF_MAX_BYTES,
    files: 1,
  },
}).single('file');

function handlePdfUpload(req: Request, res: Response, next: NextFunction): void {
  pdfUpload(req, res, (err: unknown) => {
    if (err instanceof MulterError && err.code === 'LIMIT_FILE_SIZE') {
      next(new AppError(413, 'PAYLOAD_TOO_LARGE', 'PDF file exceeds the 5MB limit.'));
      return;
    }
    if (err instanceof MulterError) {
      next(AppError.badRequest('UPLOAD_ERROR', err.message));
      return;
    }
    if (err) {
      next(err);
      return;
    }
    next();
  });
}

export const adminCareerAiRouter = Router();

adminCareerAiRouter.use(requireAuth);

adminCareerAiRouter.get(
  '/profile-digest',
  async (req, res) => {
    const status = await getProfileDigestStatus(req.auth!.userId);
    sendSuccess(res, status);
  },
);

adminCareerAiRouter.get(
  '/profile-context',
  validateRequest({ query: ProfileContextQuerySchema }),
  async (req, res) => {
    const query = req.validated!.query as ProfileContextQuery;
    const exported = await getExternalProfileContext(req.auth!.userId, {
      redactPii: query.redactPii,
    });
    sendSuccess(res, exported);
  },
);

adminCareerAiRouter.post(
  '/profile-digest/refresh',
  csrfOriginCheck,
  careerAiLimiter,
  validateRequest({ body: OptionalRefreshDigestBodySchema }),
  async (req, res) => {
    const body = req.validated!.body as RefreshProfileDigestBody;
    const status = await refreshProfileDigest(req.auth!.userId, {
      force: body.force,
    });
    sendSuccess(res, status);
  },
);

adminCareerAiRouter.post(
  '/jds',
  csrfOriginCheck,
  validateRequest({ body: CreatePasteJdBodySchema }),
  async (req, res) => {
    const body = req.validated!.body as CreatePasteJdBody;
    const created = await createPasteJd(req.auth!.userId, body);
    sendSuccess(res, created, 201);
  },
);

adminCareerAiRouter.post(
  '/jds/upload-pdf',
  csrfOriginCheck,
  careerAiLimiter,
  handlePdfUpload,
  validateRequest({ body: PdfMetadataBodySchema }),
  async (req, res) => {
    const metadata = req.validated!.body as z.infer<typeof PdfMetadataBodySchema>;
    const created = await createPdfJd(req.auth!.userId, req.file, metadata);
    sendSuccess(res, created, 201);
  },
);

adminCareerAiRouter.post(
  '/jds/fetch-url',
  csrfOriginCheck,
  careerAiLimiter,
  validateRequest({ body: FetchUrlJdBodySchema }),
  async (req, res) => {
    const body = req.validated!.body as FetchUrlJdBody;
    const created = await createUrlJd(req.auth!.userId, body);
    sendSuccess(res, created, 201);
  },
);

adminCareerAiRouter.get(
  '/jds',
  validateRequest({ query: JdListQuerySchema }),
  async (req, res) => {
    const query = req.validated!.query as JdListQuery;
    const { items, meta } = await listJds(req.auth!.userId, query);
    sendSuccess(res, items, 200, meta);
  },
);

adminCareerAiRouter.get(
  '/jds/:id',
  validateRequest({ params: UuidParamSchema }),
  async (req, res) => {
    const { id } = req.validated!.params as UuidParam;
    const detail = await getJdDetail(req.auth!.userId, id);
    sendSuccess(res, detail);
  },
);

adminCareerAiRouter.patch(
  '/jds/:id',
  csrfOriginCheck,
  validateRequest({ params: UuidParamSchema, body: UpdateJdBodySchema }),
  async (req, res) => {
    const { id } = req.validated!.params as UuidParam;
    const body = req.validated!.body as UpdateJdBody;
    const updated = await updateJd(req.auth!.userId, id, body);
    sendSuccess(res, updated);
  },
);

adminCareerAiRouter.post(
  '/jds/:id/structure',
  csrfOriginCheck,
  careerAiLimiter,
  validateRequest({ params: UuidParamSchema, body: OptionalStructureJdBodySchema }),
  async (req, res) => {
    const { id } = req.validated!.params as UuidParam;
    const body = req.validated!.body as StructureJdBody;
    const structured = await structureJobDescription(req.auth!.userId, id, {
      forceRestructure: body.forceRestructure,
    });
    sendSuccess(res, structured);
  },
);

adminCareerAiRouter.post(
  '/jds/:id/analyze',
  csrfOriginCheck,
  careerAiLimiter,
  validateRequest({ params: UuidParamSchema, body: OptionalAnalyzeJdBodySchema }),
  async (req, res) => {
    const { id } = req.validated!.params as UuidParam;
    const body = req.validated!.body as AnalyzeJdBody;
    const idempotencyKey = parseIdempotencyKeyHeader(req);
    const wantsSse = Boolean(req.headers.accept?.includes('text/event-stream'));

    if (!wantsSse) {
      const result = await analyzeJobDescription(req.auth!.userId, id, {
        forceReanalyze: body.forceReanalyze,
        idempotencyKey,
      });
      sendSuccess(res, result.analysis, result.reused ? 200 : 201);
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    let clientDisconnected = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientDisconnected = true;
      }
    });

    const writeEvent = (eventName: string, payload: unknown) => {
      if (clientDisconnected || res.writableEnded) return;
      res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    const heartbeat = setInterval(() => {
      if (!clientDisconnected && !res.writableEnded) {
        res.write(': heartbeat\n\n');
      }
    }, 8000);

    try {
      const result = await analyzeJobDescription(req.auth!.userId, id, {
        forceReanalyze: body.forceReanalyze,
        idempotencyKey,
        onProgress: (event) => {
          writeEvent('progress', event);
        },
      });

      writeEvent('done', {
        stage: 'done',
        message: result.reused
          ? 'Loaded matching compatibility analysis.'
          : 'Compatibility analysis complete.',
        reused: result.reused,
        analysis: result.analysis,
      });
    } catch (err) {
      if (!(err instanceof AppError)) {
        logger.error({ err, jdId: id }, 'Unhandled error in compatibility analysis SSE stream');
      }
      writeEvent('error', {
        stage: 'error',
        error: serializeSseError(err),
      });
    } finally {
      clearInterval(heartbeat);
      if (!res.writableEnded) {
        res.end();
      }
    }
  },
);

adminCareerAiRouter.get(
  '/jds/:id/analyses',
  validateRequest({ params: UuidParamSchema }),
  async (req, res) => {
    const { id } = req.validated!.params as UuidParam;
    const items = await listJdAnalyses(req.auth!.userId, id);
    sendSuccess(res, items);
  },
);

adminCareerAiRouter.get(
  '/analyses/:analysisId',
  validateRequest({ params: AnalysisIdParamSchema }),
  async (req, res) => {
    const { analysisId } = req.validated!.params as AnalysisIdParam;
    const analysis = await getCompatibilityAnalysis(req.auth!.userId, analysisId);
    sendSuccess(res, analysis);
  },
);

adminCareerAiRouter.post(
  '/jds/:id/cvs/generate',
  csrfOriginCheck,
  careerAiLimiter,
  validateRequest({ params: UuidParamSchema, body: OptionalGenerateCvBodySchema }),
  async (req, res) => {
    const { id } = req.validated!.params as UuidParam;
    const body = req.validated!.body as GenerateCvBody;
    const idempotencyKey = parseIdempotencyKeyHeader(req);
    const result = await generateTailoredCv(req.auth!.userId, id, body, { idempotencyKey });
    sendSuccess(res, result.cv, result.reused ? 200 : 201);
  },
);

adminCareerAiRouter.get(
  '/jds/:id/cvs',
  validateRequest({ params: UuidParamSchema }),
  async (req, res) => {
    const { id } = req.validated!.params as UuidParam;
    const items = await listJdCvVersions(req.auth!.userId, id);
    sendSuccess(res, items);
  },
);

adminCareerAiRouter.get(
  '/cvs/:versionId',
  validateRequest({ params: CvVersionIdParamSchema }),
  async (req, res) => {
    const { versionId } = req.validated!.params as CvVersionIdParam;
    const cv = await getTailoredCv(req.auth!.userId, versionId);
    sendSuccess(res, cv);
  },
);

adminCareerAiRouter.patch(
  '/cvs/:versionId',
  csrfOriginCheck,
  validateRequest({ params: CvVersionIdParamSchema, body: UpdateCvBodySchema }),
  async (req, res) => {
    const { versionId } = req.validated!.params as CvVersionIdParam;
    const body = req.validated!.body as UpdateCvBody;
    const cv = await updateTailoredCv(req.auth!.userId, versionId, body);
    sendSuccess(res, cv);
  },
);

adminCareerAiRouter.delete(
  '/cvs/:versionId',
  csrfOriginCheck,
  validateRequest({ params: CvVersionIdParamSchema }),
  async (req, res) => {
    const { versionId } = req.validated!.params as CvVersionIdParam;
    await deleteTailoredCv(req.auth!.userId, versionId);
    res.status(204).send();
  },
);

adminCareerAiRouter.post(
  '/cvs/:versionId/export-event',
  csrfOriginCheck,
  validateRequest({ params: CvVersionIdParamSchema, body: ExportCvEventBodySchema }),
  async (req, res) => {
    const { versionId } = req.validated!.params as CvVersionIdParam;
    const body = req.validated!.body as ExportCvEventBody;
    const result = await recordCvExportEvent(req.auth!.userId, versionId, body.format);
    sendSuccess(res, result);
  },
);

adminCareerAiRouter.delete(
  '/jds/:id',
  csrfOriginCheck,
  validateRequest({ params: UuidParamSchema }),
  async (req, res) => {
    const { id } = req.validated!.params as UuidParam;
    await deleteJd(req.auth!.userId, id);
    res.status(204).send();
  },
);
