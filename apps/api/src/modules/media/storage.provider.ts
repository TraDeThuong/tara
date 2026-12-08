import {
  DeleteObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env, isR2Configured } from '../../shared/config/env.js';
import { AppError } from '../../shared/errors/app-error.js';

export interface PresignedUploadInput {
  key: string;
  contentType: string;
  contentLength: number;
  expiresInSeconds: number;
}

export interface HeadObjectResult {
  exists: boolean;
  contentLength?: number;
  contentType?: string;
}

export interface StorageProvider {
  createPresignedUpload(input: PresignedUploadInput): Promise<string>;
  headObject(key: string): Promise<HeadObjectResult>;
  deleteObject(key: string): Promise<void>;
  getPublicUrl(key: string): string;
}

function isS3NotFoundError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const err = error as { name?: string; $metadata?: { httpStatusCode?: number } };
  return (
    err.name === 'NotFound' ||
    err.name === 'NoSuchKey' ||
    err.$metadata?.httpStatusCode === 404
  );
}

/**
 * Cloudflare R2 object storage provider backed by AWS S3-compatible SDK.
 */
export class R2StorageProvider implements StorageProvider {
  private readonly client: S3Client;
  private readonly bucketName: string;
  private readonly publicBaseUrl: string;

  constructor(config: {
    accountId: string;
    accessKeyId: string;
    secretAccessKey: string;
    bucketName: string;
    publicBaseUrl: string;
  }) {
    this.bucketName = config.bucketName;
    this.publicBaseUrl = config.publicBaseUrl.replace(/\/+$/, '');
    this.client = new S3Client({
      region: 'auto',
      endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
  }

  async createPresignedUpload(input: PresignedUploadInput): Promise<string> {
    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: input.key,
      ContentType: input.contentType,
      ContentLength: input.contentLength,
    });

    return getSignedUrl(this.client, command, {
      expiresIn: input.expiresInSeconds,
    });
  }

  async headObject(key: string): Promise<HeadObjectResult> {
    try {
      const response = await this.client.send(
        new HeadObjectCommand({
          Bucket: this.bucketName,
          Key: key,
        }),
      );
      return {
        exists: true,
        contentLength: response.ContentLength,
        contentType: response.ContentType,
      };
    } catch (error) {
      if (isS3NotFoundError(error)) {
        return { exists: false };
      }
      throw error;
    }
  }

  async deleteObject(key: string): Promise<void> {
    try {
      await this.client.send(
        new DeleteObjectCommand({
          Bucket: this.bucketName,
          Key: key,
        }),
      );
    } catch (error) {
      if (isS3NotFoundError(error)) {
        return;
      }
      throw error;
    }
  }

  getPublicUrl(key: string): string {
    const normalizedKey = key.replace(/^\/+/, '');
    return `${this.publicBaseUrl}/${normalizedKey}`;
  }
}

let cachedStorageProvider: StorageProvider | null = null;

/**
 * Return the configured StorageProvider instance or throw `503 MEDIA_STORAGE_UNAVAILABLE`.
 */
export function getStorageProvider(): StorageProvider {
  if (!isR2Configured()) {
    throw new AppError(
      503,
      'MEDIA_STORAGE_UNAVAILABLE',
      'Cloudflare R2 media storage is not configured.',
    );
  }

  if (!cachedStorageProvider) {
    cachedStorageProvider = new R2StorageProvider({
      accountId: env.R2_ACCOUNT_ID!,
      accessKeyId: env.R2_ACCESS_KEY_ID!,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY!,
      bucketName: env.R2_BUCKET_NAME!,
      publicBaseUrl: env.R2_PUBLIC_BASE_URL!,
    });
  }

  return cachedStorageProvider;
}
