import { z } from 'zod';
import { PaginationQuerySchema } from './api.js';

export const CreateContactBodySchema = z.object({
  senderName: z
    .string()
    .trim()
    .min(2, 'Please enter your name (at least 2 characters).')
    .max(120, 'Name must be at most 120 characters.'),
  senderEmail: z
    .string()
    .trim()
    .email('Please enter a valid email address.')
    .max(255, 'Email must be at most 255 characters.'),
  subject: z
    .string()
    .trim()
    .min(3, 'Subject must be at least 3 characters.')
    .max(200, 'Subject must be at most 200 characters.'),
  message: z
    .string()
    .trim()
    .min(10, 'Message must be at least 10 characters.')
    .max(5000, 'Message must be at most 5000 characters.'),
});

export const CreateContactResponseSchema = z.object({
  id: z.uuid(),
  createdAt: z.iso.datetime(),
});

export const ContactMessageDtoSchema = z.object({
  id: z.uuid(),
  senderName: z.string(),
  senderEmail: z.string(),
  subject: z.string(),
  message: z.string(),
  isRead: z.boolean(),
  readAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});

export const MarkContactReadBodySchema = z.object({
  isRead: z.boolean(),
});

export const ContactListQuerySchema = PaginationQuerySchema.extend({
  isRead: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const ContactListMetaSchema = z.object({
  total: z.number().int().nonnegative(),
  unreadCount: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
});

export type CreateContactBody = z.infer<typeof CreateContactBodySchema>;
export type CreateContactResponse = z.infer<typeof CreateContactResponseSchema>;
export type ContactMessageDto = z.infer<typeof ContactMessageDtoSchema>;
export type MarkContactReadBody = z.infer<typeof MarkContactReadBodySchema>;
export type ContactListQuery = z.infer<typeof ContactListQuerySchema>;
export type ContactListMeta = z.infer<typeof ContactListMetaSchema>;
