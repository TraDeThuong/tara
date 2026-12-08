import type { MediaPurpose } from '@tara/contracts';
import type { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../shared/db/prisma.js';
import { AppError } from '../../shared/errors/app-error.js';
import { logger } from '../../shared/logging/logger.js';

export interface MediaAssetRequirement {
  id: string;
  allowedPurposes: MediaPurpose[];
}

export interface PendingMediaAssetRecord {
  id: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  purpose: MediaPurpose;
}

export type VerifyPendingMediaHook = (asset: PendingMediaAssetRecord) => Promise<void>;
export type DeleteMediaObjectsHook = (storageKeys: string[]) => Promise<void>;

let verifyPendingMediaHook: VerifyPendingMediaHook | null = null;
let deleteMediaObjectsHook: DeleteMediaObjectsHook | null = null;

/**
 * Register Step 3.5 storage hooks (R2 HeadObject verification & post-commit object deletion)
 * without coupling portfolio CRUD transactions directly to S3/R2 SDK calls.
 */
export function registerMediaLifecycleHooks(hooks: {
  verifyPendingMedia?: VerifyPendingMediaHook;
  deleteMediaObjects?: DeleteMediaObjectsHook;
}): void {
  if (hooks.verifyPendingMedia) {
    verifyPendingMediaHook = hooks.verifyPendingMedia;
  }
  if (hooks.deleteMediaObjects) {
    deleteMediaObjectsHook = hooks.deleteMediaObjects;
  }
}

/**
 * Verify all referenced media assets belong to `ownerId`, match expected purposes,
 * and (if still `PENDING`) pass remote storage verification OUTSIDE `prisma.$transaction`.
 */
export async function verifyMediaAssetsBeforeTx(
  ownerId: string,
  requirements: MediaAssetRequirement[],
): Promise<void> {
  if (requirements.length === 0) {
    return;
  }

  const uniqueIds = Array.from(new Set(requirements.map((item) => item.id)));
  const assets = await prisma.mediaAsset.findMany({
    where: {
      id: { in: uniqueIds },
      ownerId,
    },
    select: {
      id: true,
      storageKey: true,
      mimeType: true,
      sizeBytes: true,
      purpose: true,
      status: true,
    },
  });

  const assetMap = new Map(assets.map((asset) => [asset.id, asset]));

  for (const requirement of requirements) {
    const asset = assetMap.get(requirement.id);
    if (!asset) {
      throw AppError.notFound('MEDIA_NOT_FOUND', `Media asset ${requirement.id} not found.`);
    }

    if (!requirement.allowedPurposes.includes(asset.purpose)) {
      throw AppError.badRequest(
        'INVALID_MEDIA_PURPOSE',
        `Media asset ${requirement.id} has purpose ${asset.purpose}, expected one of: ${requirement.allowedPurposes.join(', ')}.`,
      );
    }
  }

  if (verifyPendingMediaHook) {
    for (const asset of assets) {
      if (asset.status === 'PENDING') {
        await verifyPendingMediaHook({
          id: asset.id,
          storageKey: asset.storageKey,
          mimeType: asset.mimeType,
          sizeBytes: asset.sizeBytes,
          purpose: asset.purpose,
        });
      }
    }
  }
}

/**
 * Transition newly attached `PENDING` assets to `ATTACHED` and delete unreferenced
 * replaced/removed `MediaAsset` rows inside `prisma.$transaction`, returning removed
 * `storageKey`s for post-commit object storage cleanup.
 */
export async function finalizeMediaAttachmentsInTx(
  tx: Prisma.TransactionClient,
  ownerId: string,
  options: {
    attachIds?: Array<string | null | undefined>;
    candidateCleanupIds?: Array<string | null | undefined>;
  },
): Promise<string[]> {
  const attachIds = Array.from(
    new Set((options.attachIds ?? []).filter((id): id is string => Boolean(id))),
  );
  const attachSet = new Set(attachIds);

  if (attachIds.length > 0) {
    await tx.mediaAsset.updateMany({
      where: {
        id: { in: attachIds },
        ownerId,
        status: 'PENDING',
      },
      data: {
        status: 'ATTACHED',
      },
    });
  }

  const candidateCleanupIds = Array.from(
    new Set(
      (options.candidateCleanupIds ?? [])
        .filter((id): id is string => Boolean(id))
        .filter((id) => !attachSet.has(id)),
    ),
  );

  if (candidateCleanupIds.length === 0) {
    return [];
  }

  const storageKeysToDelete: string[] = [];

  for (const mediaId of candidateCleanupIds) {
    const [
      profileRefs,
      projectThumbRefs,
      projectVideoThumbRefs,
      galleryRefs,
      certificationRefs,
      educationRefs,
      journalCoverRefs,
    ] = await Promise.all([
      tx.profile.count({ where: { ownerId, avatarId: mediaId } }),
      tx.project.count({ where: { ownerId, thumbnailId: mediaId } }),
      tx.project.count({ where: { ownerId, videoThumbnailId: mediaId } }),
      tx.projectMedia.count({
        where: {
          mediaAssetId: mediaId,
          project: { ownerId },
        },
      }),
      tx.certification.count({ where: { ownerId, imageId: mediaId } }),
      tx.education.count({ where: { ownerId, logoId: mediaId } }),
      tx.journalPost.count({ where: { ownerId, coverImageId: mediaId } }),
    ]);

    if (
      profileRefs +
        projectThumbRefs +
        projectVideoThumbRefs +
        galleryRefs +
        certificationRefs +
        educationRefs +
        journalCoverRefs >
      0
    ) {
      continue;
    }

    const asset = await tx.mediaAsset.findFirst({
      where: { id: mediaId, ownerId },
      select: { id: true, storageKey: true },
    });

    if (asset) {
      await tx.mediaAsset.delete({ where: { id: asset.id } });
      storageKeysToDelete.push(asset.storageKey);
    }
  }

  return storageKeysToDelete;
}

/**
 * Clean up removed storage objects after the DB transaction commits.
 * Errors are logged without failing the already-committed HTTP request.
 */
export async function cleanupRemovedMediaObjectsAfterCommit(
  storageKeys: string[],
): Promise<void> {
  if (storageKeys.length === 0 || !deleteMediaObjectsHook) {
    return;
  }

  try {
    await deleteMediaObjectsHook(storageKeys);
  } catch (error) {
    logger.warn(
      { err: error, storageKeys },
      'Post-commit media object cleanup failed; manual or scheduled cleanup may be required.',
    );
  }
}
