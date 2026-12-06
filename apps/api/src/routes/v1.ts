import { Router } from 'express';
import { authRouter } from '../modules/auth/index.js';

export const v1Router = Router();

v1Router.use('/admin/auth', authRouter);
