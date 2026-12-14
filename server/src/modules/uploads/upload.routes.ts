import { Router } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { env } from '../../config/env';
import { asyncHandler } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest, isAdminRole, requireAuth } from '../../middleware/authMiddleware';
import { resolveAnonymousVisitor } from '../../middleware/visitorMiddleware';
import { publicUploadRateLimiter } from '../../middleware/securityMiddleware';
import { AppError, sendSuccess } from '../../utils/apiResponse';
import { generateOpaqueToken } from '../../utils/crypto';
import { ProductModel } from '../../database/models/Product';
import {
  createStorageAdapter,
  deleteStoredImage,
  isOwnedStorageKey,
  resolveStorageKey,
} from './storageAdapter';

const router = Router();
const storageAdapter = createStorageAdapter();

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.MAX_UPLOAD_MB * 1024 * 1024,
    files: 6,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(new AppError(400, 'Only JPEG, PNG, and WebP images are allowed', 'INVALID_FILE_TYPE'));
    }
    const ext = file.originalname.split('.').pop()?.toLowerCase() || '';
    if (!['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
      return cb(new AppError(400, 'Unsupported file extension', 'INVALID_FILE_EXT'));
    }
    cb(null, true);
  },
});

function detectImageSignature(buffer: Buffer): 'jpeg' | 'png' | 'webp' | null {
  if (buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpeg';
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'png';
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

async function processAndStoreImage(buffer: Buffer, folder: string) {
  const sig = detectImageSignature(buffer);
  if (!sig) {
    throw new AppError(400, 'File content does not match a valid JPEG, PNG, or WebP image', 'INVALID_IMAGE_MAGIC');
  }

  const baseId = `${Date.now()}-${generateOpaqueToken(8)}`;
  const safeFolder = folder.replace(/[^a-z0-9_-]/gi, '');

  const sharpOpts = { limitInputPixels: 25_000_000, sequentialRead: true };
  const [mainBuf, mediumBuf, thumbBuf] = await Promise.all([
    sharp(buffer, sharpOpts)
      .rotate()
      .resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer(),
    sharp(buffer, sharpOpts)
      .rotate()
      .resize({ width: 640, height: 640, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer(),
    sharp(buffer, sharpOpts)
      .rotate()
      .resize({ width: 280, height: 280, fit: 'cover' })
      .webp({ quality: 76 })
      .toBuffer(),
  ]);

  const [mainRes, medRes, thumbRes] = await Promise.all([
    storageAdapter.save(`${safeFolder}/${baseId}-main.webp`, mainBuf, 'image/webp'),
    storageAdapter.save(`${safeFolder}/${baseId}-med.webp`, mediumBuf, 'image/webp'),
    storageAdapter.save(`${safeFolder}/${baseId}-thumb.webp`, thumbBuf, 'image/webp'),
  ]);

  return {
    key: mainRes.key,
    url: mainRes.url,
    variants: {
      medium: medRes.url,
      thumb: thumbRes.url,
    },
  };
}

router.post(
  '/public-images',
  publicUploadRateLimiter,
  resolveAnonymousVisitor,
  upload.array('images', 3),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const files = (req.files as Express.Multer.File[]) || [];
    if (files.length === 0) {
      throw new AppError(400, 'At least one image file is required', 'NO_FILES');
    }
    const visitorSlug = req.visitor?.visitorId?.slice(0, 12) || 'guest';
    const uploaded = await Promise.all(
      files.map((f) => processAndStoreImage(f.buffer, `public-${visitorSlug}`))
    );
    return sendSuccess(res, uploaded, 'Images uploaded and optimized', 201);
  })
);

router.delete(
  '/public-images',
  publicUploadRateLimiter,
  resolveAnonymousVisitor,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const key = typeof req.body?.key === 'string' ? req.body.key.trim() : '';
    if (!key) {
      throw new AppError(400, 'Image key is required', 'MISSING_KEY');
    }
    const visitorSlug = req.visitor?.visitorId?.slice(0, 12);
    if (!visitorSlug || !isOwnedStorageKey(key, [`public-${visitorSlug}`])) {
      throw new AppError(403, 'Cannot delete this uploaded image', 'FORBIDDEN');
    }
    const resolved = resolveStorageKey(key);
    const inUse = await ProductModel.exists({
      $or: [
        { 'images.key': key },
        { 'images.url': key },
        ...(resolved ? [{ 'images.key': resolved }] : []),
      ],
    });
    if (inUse) {
      throw new AppError(409, 'Cannot delete an image attached to a submitted listing', 'IMAGE_IN_USE');
    }
    await deleteStoredImage(key);
    return sendSuccess(res, { deleted: true }, 'Image deleted');
  })
);

router.post(
  '/images',
  requireAuth,
  upload.array('images', 6),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (req.auth!.role === 'vendor' && req.auth!.vendorStatus !== 'active') {
      throw new AppError(403, 'Active vendor account required to upload images', 'VENDOR_PENDING_APPROVAL');
    }
    const files = (req.files as Express.Multer.File[]) || [];
    if (files.length === 0) {
      throw new AppError(400, 'At least one image file is required', 'NO_FILES');
    }

    const folder = isAdminRole(req.auth!.role)
      ? 'admin'
      : `vendor-${req.auth!.vendorId || req.auth!.sub}`;

    const uploaded = await Promise.all(files.map((f) => processAndStoreImage(f.buffer, folder)));
    return sendSuccess(res, uploaded, 'Images uploaded and optimized', 201);
  })
);

router.delete(
  '/images',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const key = typeof req.body?.key === 'string' ? req.body.key.trim() : '';
    if (!key) {
      throw new AppError(400, 'Image key is required', 'MISSING_KEY');
    }
    if (req.auth!.role === 'support_staff') {
      throw new AppError(403, 'Insufficient permissions to delete images', 'FORBIDDEN');
    }
    if (!isAdminRole(req.auth!.role)) {
      if (req.auth!.role === 'vendor' && req.auth!.vendorStatus !== 'active') {
        throw new AppError(403, 'Active vendor account required to delete images', 'VENDOR_PENDING_APPROVAL');
      }
      const expectedFolder = `vendor-${req.auth!.vendorId || req.auth!.sub}`;
      if (!isOwnedStorageKey(key, [expectedFolder])) {
        throw new AppError(403, 'Cannot delete another vendor’s uploaded image', 'FORBIDDEN');
      }
      const resolved = resolveStorageKey(key);
      const inUse = await ProductModel.exists({
        $or: [
          { 'images.key': key },
          { 'images.url': key },
          { 'pendingRevision.images.key': key },
          { 'pendingRevision.images.url': key },
          ...(resolved ? [{ 'images.key': resolved }, { 'pendingRevision.images.key': resolved }] : []),
        ],
      });
      if (inUse) {
        throw new AppError(409, 'Cannot delete an image attached to an existing product', 'IMAGE_IN_USE');
      }
    }
    await deleteStoredImage(key);
    return sendSuccess(res, { deleted: true }, 'Image deleted');
  })
);

export default router;
