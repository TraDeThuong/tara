import { z } from 'zod';
import { MediaPurposeSchema } from './enums.js';

export const MEDIA_MAX_SIZE_BYTES = 5 * 1024 * 1024;
export const MEDIA_ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AllowedMediaMimeType = (typeof MEDIA_ALLOWED_MIME_TYPES)[number];

export const MediaPresignBodySchema = z.object({
  filename: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(100),
  sizeBytes: z.number().int().min(1).max(MEDIA_MAX_SIZE_BYTES),
  purpose: MediaPurposeSchema,
});

export type MediaPresignBody = z.infer<typeof MediaPresignBodySchema>;

export const MediaPresignResponseSchema = z.object({
  assetId: z.string().uuid(),
  uploadUrl: z.string().url(),
  publicUrl: z.string().url(),
  expiresIn: z.number().int().positive(),
});

export type MediaPresignResponse = z.infer<typeof MediaPresignResponseSchema>;
