import {
  CAREER_AI_SCHEMA_VERSION,
  ProfileAiDigestContentSchema,
  type EvidenceSourceType,
  type ProfileAiDigestContent,
  type ProfileAiDigestDto,
  type ProfileAiDigestProjectItem,
  type ProfileAiDigestStatusDto,
  type ProfileContextExportDto,
  type ProfileDigestStatus,
} from '@tara/contracts';
import { Queue, Worker } from 'bullmq';
import type { Prisma, ProfileAiDigest } from '../../../generated/prisma/client.js';
import { env, isLlmConfigured, isRedisConfigured } from '../../../shared/config/env.js';
import { prisma } from '../../../shared/db/prisma.js';
import { AppError } from '../../../shared/errors/app-error.js';
import { logger } from '../../../shared/logging/logger.js';
import {
  parseRedisConnectionOptions,
  registerQueueForDiagnostics,
  registerQueueShutdownHook,
  toBullMqJobError,
} from '../../../shared/queues/redis-connection.js';
import {
  buildProfileDigestPrompt,
  getLlmProvider,
  PROFILE_DIGEST_PROMPT_VERSION,
  type LlmProvider,
} from '../llm/index.js';
import {
  estimateTokenCount,
  formatCompactProfileContext,
  formatExternalProfileMarkdown,
} from './profile-prompt-formatter.js';
import {
  isValidSnapshotSourceId,
  prismaProfileSnapshotPort,
  type OwnerProfileSnapshotResult,
  type ProfileSnapshot,
  type ProfileSnapshotPort,
} from './profile-snapshot.port.js';

export const PROFILE_DIGEST_DEBOUNCE_MS = 10_000;
export const PROFILE_DIGEST_QUEUE_NAME = 'tara-profile-digest';

interface ProfileDigestJobData {
  ownerId: string;
}

let digestQueue: Queue<ProfileDigestJobData> | null = null;
let digestWorker: Worker<ProfileDigestJobData> | null = null;

function getDigestQueue(): Queue<ProfileDigestJobData> {
  if (digestQueue) {
    return digestQueue;
  }
  if (!env.REDIS_URL) {
    throw new Error('REDIS_URL is required for BullMQ ProfileAiDigest queue');
  }

  const queue = new Queue<ProfileDigestJobData>(PROFILE_DIGEST_QUEUE_NAME, {
    connection: parseRedisConnectionOptions(env.REDIS_URL),
  });
  queue.on('error', (err) => {
    logger.warn({ err, queue: PROFILE_DIGEST_QUEUE_NAME }, 'BullMQ profile-digest queue error');
  });

  digestQueue = queue;
  registerQueueForDiagnostics(PROFILE_DIGEST_QUEUE_NAME, queue as unknown as Queue);
  registerQueueShutdownHook(PROFILE_DIGEST_QUEUE_NAME, closeProfileDigestQueue);
  return queue;
}

export function startProfileDigestWorker(): void {
  if (!isRedisConfigured() || !env.REDIS_URL || digestWorker) {
    return;
  }

  // Ensure queue & shutdown hook are registered before jobs arrive.
  getDigestQueue();

  const worker = new Worker<ProfileDigestJobData>(
    PROFILE_DIGEST_QUEUE_NAME,
    async (job) => {
      try {
        await refreshProfileDigest(job.data.ownerId, { force: false });
      } catch (err) {
        throw toBullMqJobError(err);
      }
    },
    {
      connection: parseRedisConnectionOptions(env.REDIS_URL),
      concurrency: 2,
    },
  );

  worker.on('failed', (job, err) => {
    const attempts = job?.opts.attempts ?? 1;
    const attemptsMade = job?.attemptsMade ?? 0;
    logger.warn(
      {
        queue: PROFILE_DIGEST_QUEUE_NAME,
        jobId: job?.id,
        ownerId: job?.data.ownerId,
        attemptsMade,
        maxAttempts: attempts,
        deadLetter: attemptsMade >= attempts || err.name === 'UnrecoverableError',
        err,
      },
      'BullMQ profile-digest job failed',
    );
  });

  worker.on('error', (err) => {
    logger.warn({ err, queue: PROFILE_DIGEST_QUEUE_NAME }, 'BullMQ profile-digest worker error');
  });

  digestWorker = worker;
  logger.info({ queue: PROFILE_DIGEST_QUEUE_NAME }, 'BullMQ profile-digest worker started');
}

export async function closeProfileDigestQueue(): Promise<void> {
  const worker = digestWorker;
  const queue = digestQueue;
  digestWorker = null;
  digestQueue = null;

  if (worker) {
    await worker.close();
  }
  if (queue) {
    await queue.close();
  }
}

const debounceTimers = new Map<string, NodeJS.Timeout>();
const inFlightByOwner = new Map<string, Promise<ProfileAiDigestStatusDto>>();

function decimalToNumber(value: { toNumber(): number } | null | undefined): number | null {
  return value ? value.toNumber() : null;
}

function isSnapshotEmpty(snapshot: ProfileSnapshot): boolean {
  return (
    snapshot.profile === null &&
    snapshot.skills.length === 0 &&
    snapshot.experiences.length === 0 &&
    snapshot.projects.length === 0 &&
    snapshot.education.length === 0 &&
    snapshot.certifications.length === 0
  );
}

function isDigestRowFresh(
  row: Pick<
    ProfileAiDigest,
    'profileSnapshotHash' | 'digestSchemaVersion' | 'promptVersion'
  > | null,
  currentSnapshotHash: string,
): boolean {
  if (!row) return false;
  return (
    row.profileSnapshotHash === currentSnapshotHash &&
    row.digestSchemaVersion === CAREER_AI_SCHEMA_VERSION &&
    row.promptVersion === PROFILE_DIGEST_PROMPT_VERSION
  );
}

function toProfileAiDigestDto(row: ProfileAiDigest): ProfileAiDigestDto {
  return {
    id: row.id,
    profileSnapshotHash: row.profileSnapshotHash,
    digestSchemaVersion: row.digestSchemaVersion,
    promptVersion: row.promptVersion,
    estimatedTokens: row.estimatedTokens,
    provider: row.provider,
    model: row.model,
    inputTokens: row.inputTokens,
    outputTokens: row.outputTokens,
    latencyMs: row.latencyMs,
    estimatedCostUsd: decimalToNumber(row.estimatedCostUsd),
    updatedAt: row.updatedAt.toISOString(),
    digestJson: row.digestJson as ProfileAiDigestContent,
  };
}

function buildStatusDto(
  row: ProfileAiDigest | null,
  snapshotResult: OwnerProfileSnapshotResult,
): ProfileAiDigestStatusDto {
  const fallbackText = formatCompactProfileContext(snapshotResult.snapshot, null);
  const status: ProfileDigestStatus = !row
    ? 'MISSING'
    : isDigestRowFresh(row, snapshotResult.snapshotHash)
      ? 'FRESH'
      : 'STALE';

  return {
    status,
    currentSnapshotHash: snapshotResult.snapshotHash,
    currentRawTokensEstimate: estimateTokenCount(snapshotResult.snapshotJson),
    compactFallbackTokensEstimate: estimateTokenCount(fallbackText),
    digest: row ? toProfileAiDigestDto(row) : null,
  };
}

/**
 * Verify all project `sourceId` references in the LLM digest against `validSourceIds`,
 * stripping unknown IDs and deduplicating entries.
 */
export function sanitizeProfileAiDigest(
  raw: ProfileAiDigestContent,
  validSourceIds: Map<string, EvidenceSourceType>,
): ProfileAiDigestContent {
  const seenProjectIds = new Set<string>();
  const projectDigests: ProfileAiDigestProjectItem[] = [];

  for (const item of raw.projectDigests) {
    const sourceId = item.sourceId.trim();
    if (
      !sourceId ||
      seenProjectIds.has(sourceId) ||
      !isValidSnapshotSourceId(validSourceIds, sourceId, 'PROJECT')
    ) {
      continue;
    }
    const keyFacts = item.keyFacts
      .map((fact) => fact.trim())
      .filter((fact) => fact.length > 0)
      .slice(0, 8);
    if (keyFacts.length === 0) continue;
    seenProjectIds.add(sourceId);
    projectDigests.push({ sourceId, keyFacts });
  }

  const bioFacts = raw.bioFacts
    .map((fact) => fact.trim())
    .filter((fact) => fact.length > 0)
    .slice(0, 8);

  const coreDomains = Array.from(
    new Set(
      raw.coreDomains
        .map((domain) => domain.trim())
        .filter((domain) => domain.length > 0),
    ),
  ).slice(0, 10);

  return ProfileAiDigestContentSchema.parse({
    schemaVersion: CAREER_AI_SCHEMA_VERSION,
    bioFacts,
    projectDigests,
    coreDomains,
  });
}

export async function getProfileDigestStatus(
  ownerId: string,
  options?: { snapshotPort?: ProfileSnapshotPort },
): Promise<ProfileAiDigestStatusDto> {
  const snapshotPort = options?.snapshotPort ?? prismaProfileSnapshotPort;
  const [snapshotResult, row] = await Promise.all([
    snapshotPort.getSnapshot(ownerId),
    prisma.profileAiDigest.findUnique({ where: { ownerId } }),
  ]);

  return buildStatusDto(row, snapshotResult);
}

async function runProfileDigestRefresh(
  ownerId: string,
  options?: {
    force?: boolean;
    provider?: LlmProvider;
    snapshotPort?: ProfileSnapshotPort;
  },
): Promise<ProfileAiDigestStatusDto> {
  const snapshotPort = options?.snapshotPort ?? prismaProfileSnapshotPort;
  const [snapshotResult, existingRow] = await Promise.all([
    snapshotPort.getSnapshot(ownerId),
    prisma.profileAiDigest.findUnique({ where: { ownerId } }),
  ]);

  if (isSnapshotEmpty(snapshotResult.snapshot)) {
    throw AppError.badRequest(
      'PROFILE_SNAPSHOT_EMPTY',
      'Add your Profile or Portfolio items before building an AI profile digest.',
    );
  }

  if (
    !options?.force &&
    existingRow &&
    isDigestRowFresh(existingRow, snapshotResult.snapshotHash)
  ) {
    return buildStatusDto(existingRow, snapshotResult);
  }

  const prosePayload = {
    profile: snapshotResult.snapshot.profile
      ? {
          id: snapshotResult.snapshot.profile.id,
          headline: snapshotResult.snapshot.profile.headline,
          bioShort: snapshotResult.snapshot.profile.bioShort,
          bioLong: snapshotResult.snapshot.profile.bioLong,
        }
      : null,
    projects: snapshotResult.snapshot.projects.map((proj) => ({
      sourceId: proj.id,
      title: proj.title,
      role: proj.role,
      summary: proj.summary,
      description: proj.description,
      contributions: proj.contributions,
      techStack: proj.techStack,
    })),
    experiences: snapshotResult.snapshot.experiences.map((exp) => ({
      sourceId: exp.id,
      company: exp.company,
      role: exp.role,
      summary: exp.summary,
      achievements: exp.achievements,
      techStack: exp.techStack,
    })),
  };

  const prompt = buildProfileDigestPrompt(JSON.stringify(prosePayload));
  const provider = options?.provider ?? getLlmProvider();

  const llmResult = await provider.generateStructured({
    schemaName: 'ProfileAiDigestContent',
    schema: ProfileAiDigestContentSchema,
    systemPrompt: prompt.systemPrompt,
    userPrompt: prompt.userPrompt,
    promptVersion: prompt.promptVersion,
    modelTier: 'fast',
    temperature: 0.1,
    maxOutputTokens: 2048,
  });

  const sanitizedDigest = sanitizeProfileAiDigest(
    llmResult.data,
    snapshotResult.validSourceIds,
  );
  const compactPromptText = formatCompactProfileContext(
    snapshotResult.snapshot,
    sanitizedDigest,
  );
  const estimatedTokens = estimateTokenCount(compactPromptText);

  const saved = await prisma.profileAiDigest.upsert({
    where: { ownerId },
    create: {
      ownerId,
      profileSnapshotHash: snapshotResult.snapshotHash,
      digestSchemaVersion: CAREER_AI_SCHEMA_VERSION,
      promptVersion: llmResult.usage.promptVersion,
      digestJson: sanitizedDigest as unknown as Prisma.InputJsonValue,
      compactPromptText,
      estimatedTokens,
      provider: llmResult.usage.provider,
      model: llmResult.usage.model,
      inputTokens: llmResult.usage.inputTokens,
      outputTokens: llmResult.usage.outputTokens,
      latencyMs: llmResult.usage.latencyMs,
      estimatedCostUsd: llmResult.usage.estimatedCostUsd,
    },
    update: {
      profileSnapshotHash: snapshotResult.snapshotHash,
      digestSchemaVersion: CAREER_AI_SCHEMA_VERSION,
      promptVersion: llmResult.usage.promptVersion,
      digestJson: sanitizedDigest as unknown as Prisma.InputJsonValue,
      compactPromptText,
      estimatedTokens,
      provider: llmResult.usage.provider,
      model: llmResult.usage.model,
      inputTokens: llmResult.usage.inputTokens,
      outputTokens: llmResult.usage.outputTokens,
      latencyMs: llmResult.usage.latencyMs,
      estimatedCostUsd: llmResult.usage.estimatedCostUsd,
    },
  });

  return buildStatusDto(saved, snapshotResult);
}

/**
 * Rebuild or verify the owner's `ProfileAiDigest` using the fast-tier LLM.
 * Coalesces concurrent calls for the same owner to prevent duplicate token spend.
 */
export async function refreshProfileDigest(
  ownerId: string,
  options?: {
    force?: boolean;
    provider?: LlmProvider;
    snapshotPort?: ProfileSnapshotPort;
  },
): Promise<ProfileAiDigestStatusDto> {
  const existingTimer = debounceTimers.get(ownerId);
  if (existingTimer) {
    clearTimeout(existingTimer);
    debounceTimers.delete(ownerId);
  }
  if (isRedisConfigured()) {
    void (async () => {
      try {
        const queue = getDigestQueue();
        const pendingJobId = await queue.getDeduplicationJobId(`digest:${ownerId}`);
        if (pendingJobId) {
          const pendingJob = await queue.getJob(pendingJobId);
          if (pendingJob && (await pendingJob.isDelayed())) {
            await pendingJob.remove().catch(() => undefined);
          }
        }
      } catch (err) {
        logger.warn({ err, ownerId }, 'Unable to cancel pending delayed profile-digest job');
      }
    })();
  }

  const existingPromise = inFlightByOwner.get(ownerId);
  if (existingPromise && !options?.force) {
    return existingPromise;
  }

  const runPromise = runProfileDigestRefresh(ownerId, options).finally(() => {
    if (inFlightByOwner.get(ownerId) === runPromise) {
      inFlightByOwner.delete(ownerId);
    }
  });
  inFlightByOwner.set(ownerId, runPromise);
  return runPromise;
}

/**
 * Schedule a debounced background refresh of `ProfileAiDigest` when published
 * Portfolio content changes. Uses `timer.unref()` so short-lived processes exit cleanly.
 */
export function scheduleProfileDigestRefresh(
  ownerId: string,
  delayMs = PROFILE_DIGEST_DEBOUNCE_MS,
): void {
  if (!isLlmConfigured()) {
    return;
  }

  if (isRedisConfigured()) {
    void getDigestQueue()
      .add(
        'refresh-digest',
        { ownerId },
        {
          delay: delayMs,
          deduplication: {
            id: `digest:${ownerId}`,
            reschedule: true,
            keepLastIfActive: true,
          },
          attempts: 4,
          backoff: { type: 'exponential', delay: 5_000 },
          removeOnComplete: { count: 25 },
          removeOnFail: { count: 50 },
        },
      )
      .catch((err) => {
        logger.warn({ err, ownerId }, 'Failed to enqueue BullMQ profile-digest job');
      });
    return;
  }

  const existingTimer = debounceTimers.get(ownerId);
  if (existingTimer) {
    clearTimeout(existingTimer);
  }

  const timer = setTimeout(() => {
    debounceTimers.delete(ownerId);
    void refreshProfileDigest(ownerId, { force: false }).catch((err) => {
      logger.warn({ err, ownerId }, 'Background ProfileAiDigest refresh failed');
    });
  }, delayMs);

  timer.unref();
  debounceTimers.set(ownerId, timer);
}

/**
 * Resolve the compact profile context for compatibility analysis:
 * - Uses pre-compiled Option A+B `compactPromptText` when `ProfileAiDigest` matches `snapshotHash`
 * - Otherwise returns deterministic Option A fallback immediately and schedules a background digest build.
 */
export async function resolveCompactProfileContext(
  ownerId: string,
  snapshotResult: OwnerProfileSnapshotResult,
): Promise<{
  promptText: string;
  usedAiDigest: boolean;
  estimatedTokens: number;
}> {
  const row = await prisma.profileAiDigest.findUnique({ where: { ownerId } });

  if (row && isDigestRowFresh(row, snapshotResult.snapshotHash)) {
    const parsedDigest = ProfileAiDigestContentSchema.safeParse(row.digestJson);
    if (parsedDigest.success) {
      // Re-render from the stored digest so deterministic formatter upgrades
      // (experience totals, EXPIRED tags) apply without rebuilding the digest.
      const promptText = formatCompactProfileContext(
        snapshotResult.snapshot,
        parsedDigest.data,
      );
      return {
        promptText,
        usedAiDigest: true,
        estimatedTokens: estimateTokenCount(promptText),
      };
    }
  }

  const promptText = formatCompactProfileContext(snapshotResult.snapshot, null);
  scheduleProfileDigestRefresh(ownerId, 1000);

  return {
    promptText,
    usedAiDigest: false,
    estimatedTokens: estimateTokenCount(promptText),
  };
}

/**
 * Export clean, UUID-free Markdown representations of the owner's portfolio
 * (`digest` and `full` variants) for external AI assistants (zero LLM calls).
 */
export async function getExternalProfileContext(
  ownerId: string,
  options?: {
    redactPii?: boolean;
    snapshotPort?: ProfileSnapshotPort;
    now?: Date;
  },
): Promise<ProfileContextExportDto> {
  const now = options?.now ?? new Date();
  const redactPii = options?.redactPii ?? false;
  const snapshotPort = options?.snapshotPort ?? prismaProfileSnapshotPort;

  const [snapshotResult, row] = await Promise.all([
    snapshotPort.getSnapshot(ownerId),
    prisma.profileAiDigest.findUnique({ where: { ownerId } }),
  ]);

  const digestStatus: ProfileDigestStatus = !row
    ? 'MISSING'
    : isDigestRowFresh(row, snapshotResult.snapshotHash)
      ? 'FRESH'
      : 'STALE';

  const parsedDigest = row
    ? ProfileAiDigestContentSchema.safeParse(row.digestJson)
    : null;
  const digestContent =
    parsedDigest && parsedDigest.success ? parsedDigest.data : null;

  const digestMarkdown = formatExternalProfileMarkdown(
    snapshotResult.snapshot,
    digestContent,
    { mode: 'digest', redactPii, now },
  );
  const fullMarkdown = formatExternalProfileMarkdown(
    snapshotResult.snapshot,
    null,
    { mode: 'full', redactPii, now },
  );

  return {
    snapshotHash: snapshotResult.snapshotHash,
    digestStatus,
    hasDigest: digestContent !== null,
    digestMarkdown,
    fullMarkdown,
    digestTokensEstimate: estimateTokenCount(digestMarkdown),
    fullTokensEstimate: estimateTokenCount(fullMarkdown),
    redactedPii: redactPii,
    generatedAt: now.toISOString(),
  };
}
