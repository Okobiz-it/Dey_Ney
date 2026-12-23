import fs from 'fs/promises';
import path from 'path';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../../config/env';
import { ProductModel } from '../../database/models/Product';
import { isYouTubeUrl } from '../../utils/youtube';

export interface StoredFileResult {
  key: string;
  url: string;
}

export interface StorageAdapter {
  save(key: string, buffer: Buffer, contentType: string): Promise<StoredFileResult>;
  delete(key: string): Promise<void>;
}

/**
 * Local disk storage adapter for development or persistent-volume deployments.
 * Prevents path traversal by resolving and checking against baseDir.
 */
export class LocalDiskStorageAdapter implements StorageAdapter {
  private readonly baseDir: string;

  constructor(baseDir = env.UPLOAD_DIR) {
    this.baseDir = path.resolve(baseDir);
  }

  private resolveSafePath(key: string): string {
    const normalizedKey = key.replace(/^[/\\]+/, '').replace(/\.\./g, '');
    const target = path.resolve(this.baseDir, normalizedKey);
    if (!target.startsWith(this.baseDir + path.sep) && target !== this.baseDir) {
      throw new Error('Invalid storage key path');
    }
    return target;
  }

  async save(key: string, buffer: Buffer): Promise<StoredFileResult> {
    const target = this.resolveSafePath(key);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, buffer);
    const urlPath = `/uploads/${key.replace(/\\/g, '/')}`;
    return { key, url: urlPath };
  }

  async delete(key: string): Promise<void> {
    if (!key) return;
    try {
      const target = this.resolveSafePath(key);
      await fs.unlink(target);
    } catch {
      // Ignore if file already removed
    }
  }
}

/**
 * Cloudinary storage adapter configured via CLOUDINARY_URL.
 */
export class CloudinaryStorageAdapter implements StorageAdapter {
  constructor() {
    if (env.CLOUDINARY_URL) {
      // cloudinary SDK automatically reads process.env.CLOUDINARY_URL, or we parse it cleanly
      const match = env.CLOUDINARY_URL.match(/^cloudinary:\/\/([^:]+):([^@]+)@(.+)$/);
      if (match) {
        cloudinary.config({
          cloud_name: match[3],
          api_key: match[1],
          api_secret: match[2],
          secure: true,
        });
      }
    }
  }

  async save(key: string, buffer: Buffer): Promise<StoredFileResult> {
    if (!env.CLOUDINARY_URL) {
      throw new Error('CLOUDINARY_URL is not configured.');
    }
    const cleanPublicId = key.replace(/\.[^.]+$/, '').replace(/\\/g, '/');
    const result = await new Promise<{ public_id: string; secure_url: string }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          public_id: `bongohaat/${cleanPublicId}`,
          resource_type: 'image',
          format: 'webp',
          overwrite: true,
        },
        (error, res) => {
          if (error || !res) return reject(error || new Error('Cloudinary upload failed'));
          resolve({ public_id: res.public_id, secure_url: res.secure_url });
        }
      );
      stream.end(buffer);
    });

    return {
      key: result.public_id,
      url: result.secure_url,
    };
  }

  async delete(key: string): Promise<void> {
    if (!key || !env.CLOUDINARY_URL) return;
    try {
      await cloudinary.uploader.destroy(key, { resource_type: 'image' });
    } catch {
      // Ignore missing remote asset
    }
  }
}

/**
 * Production S3-compatible object-storage adapter contract.
 */
export class ObjectStorageAdapter implements StorageAdapter {
  async save(): Promise<StoredFileResult> {
    throw new Error(
      'Object storage provider (S3) is not configured with credentials in this environment.'
    );
  }

  async delete(): Promise<void> {
    // No-op when unconfigured
  }
}

export function createStorageAdapter(): StorageAdapter {
  if (env.STORAGE_PROVIDER === 'cloudinary' || (env.STORAGE_PROVIDER !== 's3' && env.CLOUDINARY_URL && env.NODE_ENV !== 'test')) {
    return new CloudinaryStorageAdapter();
  }
  if (env.STORAGE_PROVIDER === 's3') {
    return new ObjectStorageAdapter();
  }
  return new LocalDiskStorageAdapter(env.UPLOAD_DIR);
}

const sharedStorageAdapter = createStorageAdapter();

export function resolveStorageKey(keyOrUrl: string): string | null {
  if (!keyOrUrl || typeof keyOrUrl !== 'string') return null;
  const trimmed = keyOrUrl.trim();
  if (!trimmed) return null;
  // Local disk URL format: /uploads/admin/123-main.webp
  if (trimmed.startsWith('/uploads/')) {
    return trimmed.replace(/^\/uploads\//, '');
  }
  // Cloudinary URL format: https://res.cloudinary.com/<cloud>/image/upload/v1234/bongohaat/admin/123-main.webp
  if (/^https?:\/\//i.test(trimmed) && trimmed.includes('cloudinary.com')) {
    const match = trimmed.match(/\/upload\/(?:v\d+\/)?(.+?)(?:\.[^.?]+)?(?:\?.*)?$/i);
    if (match?.[1]) return match[1];
  }
  return trimmed;
}

/**
 * Verifies that a storage key or URL belongs to one of the allowed folder prefixes
 * (supports both local `<folder>/...` and Cloudinary `bongohaat/<folder>/...` keys)
 * and blocks path traversal sequences (`..`, backslashes).
 */
export function isOwnedStorageKey(keyOrUrl: string | undefined | null, allowedFolders: string[]): boolean {
  if (!keyOrUrl || typeof keyOrUrl !== 'string') return false;
  const resolved = resolveStorageKey(keyOrUrl);
  if (!resolved) return false;
  if (resolved.includes('..') || resolved.includes('\\') || resolved.startsWith('/')) {
    return false;
  }
  return allowedFolders.some((folder) => {
    const clean = folder.replace(/^\/+|\/+$/g, '');
    return resolved.startsWith(`${clean}/`) || resolved.startsWith(`bongohaat/${clean}/`);
  });
}

/**
 * Deletes an uploaded image and its medium/thumb variants from active storage (Cloudinary or local disk).
 */
export async function deleteStoredImage(keyOrUrl?: string | null): Promise<void> {
  if (!keyOrUrl) return;
  const resolved = resolveStorageKey(keyOrUrl);
  if (!resolved) return;

  const variants = new Set<string>([resolved]);
  if (/-main(\.webp)?$/i.test(resolved)) {
    variants.add(resolved.replace(/-main(\.webp)?$/i, '-med$1'));
    variants.add(resolved.replace(/-main(\.webp)?$/i, '-thumb$1'));
  }

  await Promise.all(Array.from(variants).map((k) => sharedStorageAdapter.delete(k)));
}

export interface StoredImageRef {
  key?: string | null;
  url?: string | null;
  variants?: {
    thumb?: string | null;
    medium?: string | null;
  } | null;
}

/**
 * Deletes an array of stored product images along with all medium/thumb variants
 * from Cloudinary or local storage, deduplicating keys across URLs and variants.
 */
export async function deleteProductImages(
  images?: StoredImageRef[] | null,
  excludeProductId?: string | null
): Promise<void> {
  if (!Array.isArray(images) || images.length === 0) return;
  const targets = new Set<string>();
  for (const img of images) {
    if (!img) continue;
    if ((img as { type?: string }).type === 'video' || isYouTubeUrl(img.url)) continue;
    const refs = [img.key, img.url, img.variants?.medium, img.variants?.thumb].filter(
      (v): v is string => typeof v === 'string' && v.trim().length > 0
    );
    if (refs.length === 0) continue;

    // Guard against deleting an image still referenced by another active/existing product
    const refFilter: Record<string, unknown> = {
      $or: [
        ...(img.key ? [{ 'images.key': img.key }, { 'pendingRevision.images.key': img.key }] : []),
        ...(img.url ? [{ 'images.url': img.url }, { 'pendingRevision.images.url': img.url }] : []),
      ],
    };
    if (excludeProductId) {
      refFilter._id = { $ne: excludeProductId };
    }
    if ((refFilter.$or as unknown[]).length > 0) {
      const stillReferenced = await ProductModel.exists(refFilter);
      if (stillReferenced) continue;
    }

    for (const r of refs) targets.add(r);
  }
  await Promise.all(Array.from(targets).map((t) => deleteStoredImage(t)));
}
