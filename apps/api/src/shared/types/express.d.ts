import type { RequestContext } from '../types/api.js';

export interface ValidatedRequestData {
  body?: unknown;
  params?: unknown;
  query?: unknown;
}

declare global {
  namespace Express {
    interface Request {
      auth?: RequestContext;
      validated?: ValidatedRequestData;
    }
  }
}

export {};
