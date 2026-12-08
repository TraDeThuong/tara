import { z } from 'zod';
import { UserRoleSchema } from './enums.js';

export const LoginBodySchema = z.object({
  email: z.email('Please enter a valid email address.').max(255),
  password: z.string().min(1, 'Password is required.').max(256),
});

/** Length-based password policy (NIST SP 800-63B): no composition rules. */
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 256;

export const ChangePasswordBodySchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, 'Current password is required.')
      .max(PASSWORD_MAX_LENGTH),
    newPassword: z
      .string()
      .min(PASSWORD_MIN_LENGTH, `New password must be at least ${PASSWORD_MIN_LENGTH} characters.`)
      .max(PASSWORD_MAX_LENGTH, `New password must be at most ${PASSWORD_MAX_LENGTH} characters.`),
  })
  .refine((body) => body.newPassword !== body.currentPassword, {
    path: ['newPassword'],
    message: 'New password must be different from the current password.',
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
export type ChangePasswordPayload = z.infer<typeof ChangePasswordBodySchema>;
export type AuthUser = z.infer<typeof AuthUserSchema>;
export type AuthSessionData = z.infer<typeof AuthSessionDataSchema>;
