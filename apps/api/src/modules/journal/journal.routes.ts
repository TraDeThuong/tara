import {
  CreateJournalPostBodySchema,
  JournalSlugParamSchema,
  UpdateJournalPostBodySchema,
  UpdateJournalProfileBodySchema,
  UuidParamSchema,
  type CreateJournalPostBody,
  type JournalSlugParam,
  type UpdateJournalPostBody,
  type UpdateJournalProfileBody,
  type UuidParam,
} from '@tara/contracts';
import { Router } from 'express';
import { csrfOriginCheck } from '../../shared/middleware/csrf-origin.js';
import { requireAuth } from '../../shared/middleware/require-auth.js';
import { validateRequest } from '../../shared/middleware/validate-request.js';
import { sendSuccess } from '../../shared/types/api.js';
import {
  createAdminJournalPost,
  deleteAdminJournalPost,
  getAdminJournalPostById,
  getAdminJournalProfile,
  getPublicJournal,
  getPublicJournalPostBySlug,
  listAdminJournalPosts,
  updateAdminJournalPost,
  upsertAdminJournalProfile,
} from './journal.service.js';

export const publicJournalRouter = Router();

publicJournalRouter.get('/journal', async (_req, res) => {
  const data = await getPublicJournal();
  sendSuccess(res, data);
});

publicJournalRouter.get(
  '/journal/posts/:slug',
  validateRequest({ params: JournalSlugParamSchema }),
  async (req, res) => {
    const { slug } = req.validated!.params as JournalSlugParam;
    const data = await getPublicJournalPostBySlug(slug);
    sendSuccess(res, data);
  },
);

export const adminJournalRouter = Router();

adminJournalRouter.use(requireAuth);

adminJournalRouter.get('/profile', async (req, res) => {
  const profile = await getAdminJournalProfile(req.auth!.userId);
  sendSuccess(res, profile);
});

adminJournalRouter.put(
  '/profile',
  csrfOriginCheck,
  validateRequest({ body: UpdateJournalProfileBodySchema }),
  async (req, res) => {
    const body = req.validated!.body as UpdateJournalProfileBody;
    const updated = await upsertAdminJournalProfile(req.auth!.userId, body);
    sendSuccess(res, updated);
  },
);

adminJournalRouter.get('/posts', async (req, res) => {
  const posts = await listAdminJournalPosts(req.auth!.userId);
  sendSuccess(res, posts);
});

adminJournalRouter.get(
  '/posts/:id',
  validateRequest({ params: UuidParamSchema }),
  async (req, res) => {
    const { id } = req.validated!.params as UuidParam;
    const post = await getAdminJournalPostById(req.auth!.userId, id);
    sendSuccess(res, post);
  },
);

adminJournalRouter.post(
  '/posts',
  csrfOriginCheck,
  validateRequest({ body: CreateJournalPostBodySchema }),
  async (req, res) => {
    const body = req.validated!.body as CreateJournalPostBody;
    const created = await createAdminJournalPost(req.auth!.userId, body);
    sendSuccess(res, created, 201);
  },
);

adminJournalRouter.patch(
  '/posts/:id',
  csrfOriginCheck,
  validateRequest({ params: UuidParamSchema, body: UpdateJournalPostBodySchema }),
  async (req, res) => {
    const { id } = req.validated!.params as UuidParam;
    const body = req.validated!.body as UpdateJournalPostBody;
    const updated = await updateAdminJournalPost(req.auth!.userId, id, body);
    sendSuccess(res, updated);
  },
);

adminJournalRouter.delete(
  '/posts/:id',
  csrfOriginCheck,
  validateRequest({ params: UuidParamSchema }),
  async (req, res) => {
    const { id } = req.validated!.params as UuidParam;
    await deleteAdminJournalPost(req.auth!.userId, id);
    res.status(204).send();
  },
);
