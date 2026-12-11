import { Router } from 'express';
import { authRouter } from '../modules/auth/index.js';
import { adminCareerAiRouter } from '../modules/career-ai/index.js';
import { adminContactRouter, publicContactRouter } from '../modules/contact/index.js';
import { adminInsightsRouter } from '../modules/insights/index.js';
import { adminJournalRouter, publicJournalRouter } from '../modules/journal/index.js';
import { mediaRouter } from '../modules/media/index.js';
import { adminPortfolioRouter, publicPortfolioRouter } from '../modules/portfolio/index.js';

export const v1Router = Router();

v1Router.use('/public', publicPortfolioRouter);
v1Router.use('/public', publicContactRouter);
v1Router.use('/public', publicJournalRouter);
v1Router.use('/admin/auth', authRouter);
v1Router.use('/admin/media', mediaRouter);
v1Router.use('/admin/contact-messages', adminContactRouter);
v1Router.use('/admin/journal', adminJournalRouter);
v1Router.use('/admin/career-ai', adminCareerAiRouter);
v1Router.use('/admin/insights', adminInsightsRouter);
v1Router.use('/admin', adminPortfolioRouter);
