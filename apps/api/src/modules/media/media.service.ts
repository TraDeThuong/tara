import crypto from 'node:crypto';
import {
  MEDIA_ALLOWED_MIME_TYPES,
  MEDIA_MAX_SIZE_BYTES,
  type AllowedMediaMimeType,
  type MediaPresignBody,
  type MediaPresignResponse,
  type MediaPurpose,
} from '@tara/contracts';
import { isR2Configured } from '../../shared/config/env.js';
import { prisma } from '../../shared/db/prisma.js';
import { AppError } from '../../shared/errors/app-error.js';
import { logger } from '../../shared/logging/logger.js';
import type { PendingMediaAssetRecord } from '../portfolio/media-attachment.js';
import { getStorageProvider } from './storage.provider.js';

const PRESIGN_EXPIRES_IN_SECONDS = 300;
const STALE_PENDING_HOURS = 24;

const MIME_EXTENSION_MAP: Record<AllowedMediaMimeType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

function assertAllowedMimeType(mimeType: string): AllowedMediaMimeType {
  if (!MEDIA_ALLOWED_MIME_TYPES.includes(mimeType as AllowedMediaMimeType)) {
    throw new AppError(
      415,
      'UNSUPPORTED_MEDIA_TYPE',
      `Unsupported media type "${mimeType}". Allowed types: ${MEDIA_ALLOWED_MIME_TYPES.join(', ')}.`,
    );
  }
  return mimeType as AllowedMediaMimeType;
}

function buildStorageKey(
  ownerId: string,
  purpose: MediaPurpose,
  mimeType: AllowedMediaMimeType,
): string {
  const ext = MIME_EXTENSION_MAP[mimeType];
  const folder = purpose.toLowerCase().replace(/_/g, '-');
  return `portfolio/${ownerId}/${folder}/${crypto.randomUUID()}.${ext}`;
}

/**
 * Generate a presigned R2 PUT URL and record a `PENDING` MediaAsset row.
 */
export async function createPresignedMediaUpload(
  ownerId: string,
  body: MediaPresignBody,
): Promise<MediaPresignResponse> {
  const mimeType = assertAllowedMimeType(body.mimeType);
  const storage = getStorageProvider();
  const storageKey = buildStorageKey(ownerId, body.purpose, mimeType);
  const publicUrl = storage.getPublicUrl(storageKey);

  const uploadUrl = await storage.createPresignedUpload({
    key: storageKey,
    contentType: mimeType,
    contentLength: body.sizeBytes,
    expiresInSeconds: PRESIGN_EXPIRES_IN_SECONDS,
  });

  const asset = await prisma.mediaAsset.create({
    data: {
      ownerId,
      storageProvider: 'r2',
      storageKey,
      publicUrl,
      mimeType,
      sizeBytes: body.sizeBytes,
      purpose: body.purpose,
      status: 'PENDING',
    },
    select: {
      id: true,
    },
  });

  return {
    assetId: asset.id,
    uploadUrl,
    publicUrl,
    expiresIn: PRESIGN_EXPIRES_IN_SECONDS,
  };
}

/**
 * Verify via R2 `HeadObject` that a `PENDING` upload actually exists and fits size bounds.
 * Called outside `prisma.$transaction` before attaching media to portfolio entities.
 */
export async function verifyPendingMediaUpload(asset: PendingMediaAssetRecord): Promise<void> {
  const storage = getStorageProvider();
  const head = await storage.headObject(asset.storageKey);

  if (!head.exists) {
    throw AppError.badRequest(
      'MEDIA_UPLOAD_NOT_FOUND',
      `Uploaded object for media asset ${asset.id} was not found in storage.`,
    );
  }

  if (
    head.contentLength !== undefined &&
    (head.contentLength <= 0 || head.contentLength > MEDIA_MAX_SIZE_BYTES)
  ) {
    throw AppError.badRequest(
      'INVALID_MEDIA_SIZE',
      `Uploaded object for media asset ${asset.id} exceeds allowed size limits.`,
    );
  }
}

/**
 * Delete multiple R2 objects best-effort (used by post-commit cleanup hooks).
 */
export async function deleteMediaObjects(storageKeys: string[]): Promise<void> {
  if (storageKeys.length === 0 || !isR2Configured()) {
    return;
  }

  const storage = getStorageProvider();
  const results = await Promise.allSettled(
    storageKeys.map((key) => storage.deleteObject(key)),
  );

  for (let i = 0; i < results.length; i++) {
    const result = results[i];
    if (result?.status === 'rejected') {
      logger.warn(
        { err: result.reason, storageKey: storageKeys[i] },
        'Failed to delete R2 media object',
      );
    }
  }
}

/**
 * Delete an unreferenced MediaAsset owned by `ownerId`, then delete its R2 object post-commit.
 */
export async function deleteMediaAsset(ownerId: string, mediaId: string): Promise<void> {
  const storageKey = await prisma.$transaction(async (tx) => {
    const asset = await tx.mediaAsset.findFirst({
      where: { id: mediaId, ownerId },
      select: { id: true, storageKey: true },
    });

    if (!asset) {
      throw AppError.notFound('MEDIA_NOT_FOUND', 'Media asset not found.');
    }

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
      throw AppError.conflict(
        'ASSET_IN_USE',
        'Media asset is currently referenced by portfolio content.',
      );
    }

    await tx.mediaAsset.delete({ where: { id: asset.id } });
    return asset.storageKey;
  });

  await deleteMediaObjects([storageKey]);
}

/**
 * Periodic maintenance task: remove `PENDING` MediaAsset rows older than 24 hours
 * along with any corresponding R2 objects.
 */
export async function cleanupStalePendingMedia(): Promise<void> {
  const cutoff = new Date(Date.now() - STALE_PENDING_HOURS * 60 * 60 * 1000);
  const staleAssets = await prisma.mediaAsset.findMany({
    where: {
      status: 'PENDING',
      createdAt: { lt: cutoff },
    },
    select: {
      id: true,
      storageKey: true,
    },
    take: 100,
  });

  if (staleAssets.length === 0) {
    return;
  }

  const ids = staleAssets.map((item) => item.id);
  const keys = staleAssets.map((item) => item.storageKey);

  const deleted = await prisma.mediaAsset.deleteMany({
    where: {
      id: { in: ids },
      status: 'PENDING',
    },
  });

  if (deleted.count > 0) {
    await deleteMediaObjects(keys);
    logger.info({ deletedCount: deleted.count }, 'Cleaned up stale PENDING media assets');
  }
}
