import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { AppError } from '../utils/errors';

export interface StoredFileResult {
  storageKey: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
}

export interface StorageProvider {
  save(buffer: Buffer, mimeType: string): Promise<StoredFileResult>;
  delete(storageKey: string): Promise<void>;
}

const ALLOWED_MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export const MAX_REPORT_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB

export class LocalStorageProvider implements StorageProvider {
  private readonly uploadDir: string;

  constructor(uploadDir = path.resolve(__dirname, '../../uploads')) {
    this.uploadDir = uploadDir;
  }

  async save(buffer: Buffer, mimeType: string): Promise<StoredFileResult> {
    const ext = ALLOWED_MIME_EXTENSIONS[mimeType];
    if (!ext) {
      throw new AppError(400, 'INVALID_FILE_TYPE', 'Only JPEG, PNG, and WebP images are allowed');
    }

    if (buffer.length > MAX_REPORT_PHOTO_BYTES) {
      throw new AppError(400, 'FILE_TOO_LARGE', 'Image size must not exceed 5 MB');
    }

    await fs.mkdir(this.uploadDir, { recursive: true });

    const storageKey = `reports/${crypto.randomUUID()}.${ext}`;
    const fullPath = path.join(this.uploadDir, storageKey);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, buffer);

    return {
      storageKey,
      url: `/uploads/${storageKey}`,
      mimeType,
      sizeBytes: buffer.length,
    };
  }

  async delete(storageKey: string): Promise<void> {
    const normalized = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, '');
    const fullPath = path.join(this.uploadDir, normalized);
    await fs.unlink(fullPath).catch(() => undefined);
  }
}

export const storageService: StorageProvider = new LocalStorageProvider();
