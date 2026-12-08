import {
  ContactListQuerySchema,
  CreateContactBodySchema,
  MarkContactReadBodySchema,
  UuidParamSchema,
  type ContactListQuery,
  type CreateContactBody,
  type MarkContactReadBody,
  type UuidParam,
} from '@tara/contracts';
import { Router } from 'express';
import { csrfOriginCheck } from '../../shared/middleware/csrf-origin.js';
import { publicContactLimiter } from '../../shared/middleware/rate-limiters.js';
import { requireAuth } from '../../shared/middleware/require-auth.js';
import { validateRequest } from '../../shared/middleware/validate-request.js';
import { sendSuccess } from '../../shared/types/api.js';
import {
  deleteAdminContactMessage,
  getAdminContactMessage,
  listAdminContactMessages,
  markAdminContactRead,
  submitPublicContact,
} from './contact.service.js';

export const publicContactRouter = Router();

publicContactRouter.post(
  '/contact',
  publicContactLimiter,
  validateRequest({ body: CreateContactBodySchema }),
  async (req, res) => {
    const body = req.validated!.body as CreateContactBody;
    const result = await submitPublicContact(body);
    sendSuccess(res, result, 201);
  },
);

export const adminContactRouter = Router();

adminContactRouter.use(requireAuth);

adminContactRouter.get(
  '/',
  validateRequest({ query: ContactListQuerySchema }),
  async (req, res) => {
    const query = req.validated!.query as ContactListQuery;
    const { items, meta } = await listAdminContactMessages(req.auth!.userId, query);
    sendSuccess(res, items, 200, meta);
  },
);

adminContactRouter.get(
  '/:id',
  validateRequest({ params: UuidParamSchema }),
  async (req, res) => {
    const { id } = req.validated!.params as UuidParam;
    const item = await getAdminContactMessage(req.auth!.userId, id);
    sendSuccess(res, item);
  },
);

adminContactRouter.patch(
  '/:id/read',
  csrfOriginCheck,
  validateRequest({ params: UuidParamSchema, body: MarkContactReadBodySchema }),
  async (req, res) => {
    const { id } = req.validated!.params as UuidParam;
    const { isRead } = req.validated!.body as MarkContactReadBody;
    const updated = await markAdminContactRead(req.auth!.userId, id, isRead);
    sendSuccess(res, updated);
  },
);

adminContactRouter.delete(
  '/:id',
  csrfOriginCheck,
  validateRequest({ params: UuidParamSchema }),
  async (req, res) => {
    const { id } = req.validated!.params as UuidParam;
    await deleteAdminContactMessage(req.auth!.userId, id);
    res.status(204).send();
  },
);
