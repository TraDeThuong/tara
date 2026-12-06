import crypto from 'node:crypto';
import type { AuthUser, UserRole } from '@tara/contracts';
import type { CookieOptions } from 'express';
import { env } from '../../shared/config/env.js';
import { prisma } from '../../shared/db/prisma.js';
import { AppError } from '../../shared/errors/app-error.js';
import { verifyPassword } from './password.js';

const SESSION_TOKEN_BYTES = 32;
const DUMMY_PASSWORD_HASH = `${'0'.repeat(32)}:${'0'.repeat(128)}`;

export interface LoginInput {
  email: string;
  password: string;
  userAgent?: string | null;
  ipAddress?: string | null;
}

export interface LoginResult {
  rawToken: string;
  expiresAt: Date;
  user: AuthUser;
}

export interface AuthenticatedSession {
  sessionId: string;
  user: AuthUser;
}

function toAuthUser(user: {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}): AuthUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  };
}

/**
 * Compute deterministic SHA-256 hex digest of an opaque session token for DB storage/lookup.
 */
export function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

/**
 * Generate a 256-bit cryptographically random opaque session token.
 */
export function generateSessionToken(): string {
  return crypto.randomBytes(SESSION_TOKEN_BYTES).toString('base64url');
}

/**
 * Cookie attributes for active `HttpOnly` session cookies.
 */
export function getSessionCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
    maxAge: env.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
  };
}

/**
 * Cookie attributes passed to `res.clearCookie` (matching path/flags without `maxAge`/`expires`).
 */
export function getClearSessionCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
  };
}

/**
 * Authenticate an admin user with email + password and issue an opaque DB-backed session.
 */
export async function loginWithPassword(input: LoginInput): Promise<LoginResult> {
  const normalizedEmail = input.email.trim().toLowerCase();

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      passwordHash: true,
    },
  });

  // Always run scrypt verification even on unknown emails to reduce timing side-channels.
  const passwordValid = await verifyPassword(
    input.password,
    user ? user.passwordHash : DUMMY_PASSWORD_HASH,
  );

  if (!user || !user.isActive || !passwordValid) {
    throw AppError.unauthorized('INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + env.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  await prisma.session.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt,
      userAgent: input.userAgent ? input.userAgent.slice(0, 512) : null,
      ipAddress: input.ipAddress ? input.ipAddress.slice(0, 128) : null,
    },
  });

  return {
    rawToken,
    expiresAt,
    user: toAuthUser(user),
  };
}

/**
 * Resolve an active, unexpired session from an opaque cookie token.
 */
export async function getSessionByToken(rawToken: string): Promise<AuthenticatedSession | null> {
  if (!rawToken) {
    return null;
  }

  const tokenHash = hashSessionToken(rawToken);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      expiresAt: true,
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          isActive: true,
        },
      },
    },
  });

  if (!session) {
    return null;
  }

  if (session.expiresAt.getTime() <= Date.now()) {
    void prisma.session.deleteMany({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  if (!session.user.isActive) {
    return null;
  }

  return {
    sessionId: session.id,
    user: toAuthUser(session.user),
  };
}

/**
 * Revoke a session record in PostgreSQL (idempotent via `deleteMany`).
 */
export async function revokeSession(sessionId: string): Promise<void> {
  await prisma.session.deleteMany({
    where: { id: sessionId },
  });
}
