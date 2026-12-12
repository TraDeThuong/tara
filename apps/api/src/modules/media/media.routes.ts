import { MediaPresignBodySchema, UuidParamSchema, type MediaPresignBody, type UuidParam } from '@tara/contracts';
import { Router } from 'express';
import { csrfOriginCheck } from '../../shared/middleware/csrf-origin.js';
import { mediaPresignLimiter } from '../../shared/middleware/rate-limiters.js';
import { requireAuth } from '../../shared/middleware/require-auth.js';
import { validateRequest } from '../../shared/middleware/validate-request.js';
import { sendSuccess } from '../../shared/types/api.js';
import { createPresignedMediaUpload, deleteMediaAsset } from './media.service.js';

export const mediaRouter = Router();

mediaRouter.use(requireAuth);

mediaRouter.post(
  '/presign',
  csrfOriginCheck,
  mediaPresignLimiter,
  validateRequest({ body: MediaPresignBodySchema }),
  async (req, res) => {
    const body = req.validated!.body as MediaPresignBody;
    const result = await createPresignedMediaUpload(req.auth!.userId, body);
    sendSuccess(res, result, 201);
  },
);

mediaRouter.delete(
  '/:id',
  csrfOriginCheck,
  validateRequest({ params: UuidParamSchema }),
  async (req, res) => {
    const { id } = req.validated!.params as UuidParam;
    await deleteMediaAsset(req.auth!.userId, id);
    res.status(204).send();
  },
);
