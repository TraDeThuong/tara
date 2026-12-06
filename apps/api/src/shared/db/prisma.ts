import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { PrismaClient } from '../../generated/prisma/client.js';
import { env } from '../config/env.js';

interface PrismaState {
  pool: Pool;
  prisma: PrismaClient;
}

const globalForPrisma = globalThis as typeof globalThis & {
  __taraPrismaState?: PrismaState;
};

function createPrismaState(): PrismaState {
  const pool = new Pool({ connectionString: env.DATABASE_URL });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  return { pool, prisma };
}

const state = globalForPrisma.__taraPrismaState ?? createPrismaState();

if (env.NODE_ENV !== 'production') {
  globalForPrisma.__taraPrismaState = state;
}

export const prisma: PrismaClient = state.prisma;

/**
 * Close the Prisma client and underlying PostgreSQL connection pool gracefully.
 */
export async function disconnectPrisma(): Promise<void> {
  await state.prisma.$disconnect();
  await state.pool.end();
}
