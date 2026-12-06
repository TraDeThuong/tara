import { z } from 'zod';
import { UserRoleSchema } from './enums.js';

export const LoginBodySchema = z.object({
  email: z.email('Please enter a valid email address.').max(255),
  password: z.string().min(1, 'Password is required.').max(256),
});

export const AuthUserSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  name: z.string(),
  role: UserRoleSchema,
});

export const AuthSessionDataSchema = z.object({
  user: AuthUserSchema,
});

export type LoginPayload = z.infer<typeof LoginBodySchema>;
export type AuthUser = z.infer<typeof AuthUserSchema>;
export type AuthSessionData = z.infer<typeof AuthSessionDataSchema>;
