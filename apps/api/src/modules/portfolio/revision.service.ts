import type {
  ContentStatus,
  ListPortfolioRevisionsQuery,
  PortfolioEntityType,
  PortfolioRevisionAction,
  PortfolioRevisionDto,
  SkillProficiency,
} from '@tara/contracts';
import { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../shared/db/prisma.js';
import { mapPortfolioRevisionDto } from './portfolio.mappers.js';

export interface RecordPortfolioRevisionInput {
  ownerId: string;
  entityType: PortfolioEntityType;
  entityId: string;
  action: PortfolioRevisionAction;
  summary: string;
  beforeJson?: unknown | null;
  afterJson?: unknown | null;
}

function toJsonField(
  value: unknown | null | undefined,
): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput {
  if (value === undefined || value === null) {
    return Prisma.DbNull;
  }
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

/**
 * Append an immutable audit trail entry inside the caller's Prisma transaction (`DEC-030`).
 */
export async function recordPortfolioRevision(
  tx: Prisma.TransactionClient,
  input: RecordPortfolioRevisionInput,
): Promise<void> {
  await tx.portfolioRevision.create({
    data: {
      ownerId: input.ownerId,
      entityType: input.entityType,
      entityId: input.entityId,
      action: input.action,
      summary: input.summary,
      beforeJson: toJsonField(input.beforeJson),
      afterJson: toJsonField(input.afterJson),
    },
  });
}

/**
 * Derive the semantic revision action for Admin updates across Portfolio entities.
 */
export function resolveUpdateAction(
  entityType: PortfolioEntityType,
  before: { status?: ContentStatus; proficiency?: SkillProficiency },
  after: { status?: ContentStatus; proficiency?: SkillProficiency },
): PortfolioRevisionAction {
  if (before.status === 'DRAFT' && after.status === 'PUBLISHED') {
    return 'PUBLISHED';
  }
  if (before.status === 'PUBLISHED' && after.status === 'DRAFT') {
    return 'UNPUBLISHED';
  }
  if (
    entityType === 'SKILL' &&
    before.proficiency !== undefined &&
    after.proficiency !== undefined &&
    before.proficiency !== after.proficiency
  ) {
    return 'PROFICIENCY_CHANGED';
  }
  return 'UPDATED';
}

/**
 * List append-only portfolio revisions for the authenticated owner with pagination and filters.
 */
export async function listPortfolioRevisions(
  ownerId: string,
  query: ListPortfolioRevisionsQuery,
): Promise<{
  items: PortfolioRevisionDto[];
  meta: { total: number; page: number; limit: number };
}> {
  const where: Prisma.PortfolioRevisionWhereInput = {
    ownerId,
    ...(query.entityType ? { entityType: query.entityType } : {}),
    ...(query.entityId ? { entityId: query.entityId } : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [total, rows] = await Promise.all([
    prisma.portfolioRevision.count({ where }),
    prisma.portfolioRevision.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }],
      skip,
      take: query.limit,
    }),
  ]);

  return {
    items: rows.map(mapPortfolioRevisionDto),
    meta: {
      total,
      page: query.page,
      limit: query.limit,
    },
  };
}
