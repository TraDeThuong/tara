import {
  MEDIA_ALLOWED_MIME_TYPES,
  MEDIA_MAX_SIZE_BYTES,
  type AllowedMediaMimeType,
  type MediaPresignBody,
  type MediaPresignResponse,
  type MediaPurpose,
} from '@tara/contracts';

export interface UploadedMediaResult {
  assetId: string;
  publicUrl: string;
}

const MAX_MB = Math.round(MEDIA_MAX_SIZE_BYTES / (1024 * 1024));

/**
 * Validate an image File against TARA's MIME and size rules before previewing or uploading.
 */
export function validateMediaFile(file: File): string | null {
  if (!MEDIA_ALLOWED_MIME_TYPES.includes(file.type as AllowedMediaMimeType)) {
    return 'Unsupported file type. Please choose a JPEG, PNG, or WebP image.';
  }
  if (file.size <= 0) {
    return 'Selected file is empty.';
  }
  if (file.size > MEDIA_MAX_SIZE_BYTES) {
    return `Image is too large (${(file.size / (1024 * 1024)).toFixed(2)} MB). Maximum size is ${MAX_MB} MB.`;
  }
  return null;
}

/**
 * Composable for Upload-on-Save Cloudflare R2 media uploads via presigned PUT URLs.
 */
export function useMediaUpload() {
  const api = useApi();

  async function uploadFileToR2(
    file: File,
    purpose: MediaPurpose,
  ): Promise<UploadedMediaResult> {
    const validationError = validateMediaFile(file);
    if (validationError) {
      throw new Error(validationError);
    }

    const payload: MediaPresignBody = {
      filename: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      purpose,
    };

    const presign = await api.requestData<MediaPresignResponse>(
      '/api/v1/admin/media/presign',
      {
        method: 'POST',
        body: payload,
      },
    );

    const putResponse = await fetch(presign.uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': file.type,
      },
      body: file,
    });

    if (!putResponse.ok) {
      throw new Error(`Cloudflare R2 upload failed (${putResponse.status}).`);
    }

    return {
      assetId: presign.assetId,
      publicUrl: presign.publicUrl,
    };
  }

  async function deleteUnreferencedMedia(mediaId: string): Promise<void> {
    await api.requestRaw<void>(`/api/v1/admin/media/${mediaId}`, {
      method: 'DELETE',
    });
  }

  return {
    validateMediaFile,
    uploadFileToR2,
    deleteUnreferencedMedia,
  };
}
