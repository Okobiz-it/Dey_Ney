import { z } from 'zod';
import crypto from 'crypto';
import { ListingType, PriceType, ProductImage, ProductModel } from '../../database/models/Product';
import { VendorProfileModel } from '../../database/models/VendorProfile';
import { AppError } from '../../utils/apiResponse';
import { isSafeUrl, isValidBdPhone, sanitizePlainText, slugify, stripHtmlToText } from '../../utils/sanitize';
import { deleteProductImages, isOwnedStorageKey } from '../uploads/storageAdapter';
import { isYouTubeUrl } from '../../utils/youtube';

export const PUBLIC_PRODUCT_PROJECTION =
  '-pendingRevision -hasPendingRevision -submittedByVisitorId -approvedBy -rejectionReason -seenByAdmin -lowStockThreshold -managePasswordHash -inventoryQuantity';

/**
 * Strips exact stock counts before sending product data to public clients.
 * Public buyers only ever see whether each option is currently in stock.
 */
export function stripPublicStockQuantities<T extends Record<string, any>>(doc: T): T {
  if (!doc || typeof doc !== 'object') return doc;
  const copy: Record<string, any> = { ...doc };
  delete copy.inventoryQuantity;
  delete copy.lowStockThreshold;
  if (Array.isArray(copy.stockVariants)) {
    copy.stockVariants = copy.stockVariants.map((v: any) => ({
      _id: v._id ? String(v._id) : undefined,
      label: String(v.label || ''),
      ...(v.color ? { color: String(v.color) } : {}),
      inStock: Number(v.quantity ?? 0) > 0,
    }));
  }
  return copy as T;
}

export function activePublicFilter(): Record<string, unknown> {
  return {
    status: 'approved',
    $or: [{ expiresAt: null }, { expiresAt: { $exists: false } }, { expiresAt: { $gt: new Date() } }],
  };
}

export function normalizePricingAndDiscount(input: {
  listingType?: ListingType;
  priceType?: PriceType;
  price?: number | null;
  discountType?: 'percent' | 'fixed';
  discountValue?: number | null;
  discountPercent?: number | null;
}): {
  listingType: ListingType;
  priceType: PriceType;
  price: number | null;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  discountPercent: number;
} {
  let listingType: ListingType = input.listingType || 'sell';
  let priceType: PriceType = input.priceType || 'fixed';
  let price: number | null =
    priceType === 'on_request'
      ? null
      : input.price === undefined || input.price === null
      ? null
      : Math.max(0, Number(input.price));

  // Treat price === 0 (when not on_request) as Give for Free (donate)
  if (listingType !== 'donate' && priceType !== 'on_request' && price === 0) {
    listingType = 'donate';
  }

  if (listingType === 'donate') {
    return {
      listingType: 'donate',
      priceType: 'fixed',
      price: 0,
      discountType: 'percent',
      discountValue: 0,
      discountPercent: 0,
    };
  }

  if (priceType === 'on_request' || price === null) {
    return {
      listingType,
      priceType: 'on_request',
      price: null,
      discountType: 'percent',
      discountValue: 0,
      discountPercent: 0,
    };
  }

  const discountType: 'percent' | 'fixed' = input.discountType === 'fixed' ? 'fixed' : 'percent';
  const rawDiscount = Math.max(0, Number(input.discountValue ?? input.discountPercent ?? 0));

  if (discountType === 'fixed') {
    const maxAllowedFixed = price > 1 ? Math.floor(price - 1) : 0;
    const clampedFixed = Math.min(rawDiscount, maxAllowedFixed);
    const pct = price > 0 ? Math.min(99, Math.round((clampedFixed / price) * 100)) : 0;
    return {
      listingType,
      priceType,
      price,
      discountType: 'fixed',
      discountValue: clampedFixed,
      discountPercent: pct,
    };
  }

  const clampedPct = Math.min(99, Math.round(rawDiscount));
  return {
    listingType,
    priceType,
    price,
    discountType: 'percent',
    discountValue: clampedPct,
    discountPercent: clampedPct,
  };
}

export function assertOwnedProductImages(
  images: ProductImage[] | undefined,
  allowedFolders: string[],
  existingImages: ProductImage[] = []
): void {
  if (!Array.isArray(images) || images.length === 0) return;
  const existingRefs = new Set<string>();
  for (const img of existingImages) {
    if (img.key) existingRefs.add(img.key);
    if (img.url) existingRefs.add(img.url);
    if (img.variants?.medium) existingRefs.add(img.variants.medium);
    if (img.variants?.thumb) existingRefs.add(img.variants.thumb);
  }

  for (const img of images) {
    if (img.type === 'video' || isYouTubeUrl(img.url)) {
      if (!isYouTubeUrl(img.url)) {
        throw new AppError(400, 'Invalid YouTube video URL', 'INVALID_VIDEO_URL');
      }
      continue;
    }
    const refs = [img.key, img.url, img.variants?.medium, img.variants?.thumb].filter(
      (v): v is string => typeof v === 'string' && v.trim().length > 0
    );
    for (const ref of refs) {
      if (existingRefs.has(ref)) continue;
      if (!isOwnedStorageKey(ref, allowedFolders)) {
        throw new AppError(
          403,
          'One or more product images do not belong to your upload session',
          'INVALID_IMAGE_OWNERSHIP'
        );
      }
    }
  }
}

export const safeUrlSchema = z.string().min(1).max(500).refine(isSafeUrl, 'Invalid image URL');

export const productImageSchema = z.object({
  url: safeUrlSchema,
  key: z.string().max(300).optional(),
  alt: z.string().max(200).optional(),
  type: z.enum(['image', 'video']).optional(),
  videoId: z.string().max(20).optional(),
  isMain: z.boolean().default(false),
  variants: z
    .object({
      thumb: safeUrlSchema.optional(),
      medium: safeUrlSchema.optional(),
    })
    .optional(),
});

export const stockOptionTypeSchema = z.enum([
  'simple',
  'size',
  'color',
  'size_color',
  'weight',
  'weight_color',
  'year',
  'year_color',
  'volume',
  'pack',
  'custom',
]);

export const stockVariantInputSchema = z.object({
  _id: z.string().optional(),
  label: z.string().trim().min(1, 'Option value is required').max(80),
  color: z.string().trim().max(60).optional(),
  quantity: z.number().int().min(0, 'Stock quantity must be 0 or greater').max(1000000),
});

export const productBaseSchema = z.object({
  title: z.string().min(3).max(200),
  titleBn: z.string().max(220).optional(),
  shortDescription: z.string().max(400).optional().default(''),
  description: z
    .string()
    .max(25000)
    .refine((v) => stripHtmlToText(v, 25000).length >= 20, 'Description must be at least 20 characters'),
  categoryId: z.string().min(1),
  subcategoryId: z.string().nullable().optional(),
  priceType: z.enum(['fixed', 'starting', 'on_request']).default('fixed'),
  price: z.number().min(0).nullable().optional(),
  discountType: z.enum(['percent', 'fixed']).default('percent'),
  discountValue: z.number().min(0).nullable().optional(),
  discountPercent: z.number().min(0).max(99).nullable().optional(),
  specifications: z
    .record(z.string().max(80), z.string().max(300))
    .refine((s) => Object.keys(s).length <= 10, 'Maximum 10 specifications allowed')
    .optional(),
  images: z.array(productImageSchema).max(8).default([]),
  availability: z.enum(['in_stock', 'out_of_stock', 'made_to_order', 'discontinued']).default('in_stock'),
  inventoryQuantity: z.number().int().min(0).nullable().optional(),
  stockOptionType: stockOptionTypeSchema.optional().default('simple'),
  stockVariants: z.array(stockVariantInputSchema).max(60).optional().default([]),
  lowStockThreshold: z.number().int().min(0).default(5),
  searchKeywords: z.array(z.string().max(60)).max(20).default([]),
  seoTitle: z.string().max(160).optional(),
  seoDescription: z.string().max(320).optional(),
  deliveryAvailable: z.boolean().default(true),
  hasWarranty: z.boolean().default(false),
  warrantyDays: z.number().int().min(1).max(3650).nullable().optional(),
  locationDivision: z.string().max(80).optional(),
  locationDistrict: z.string().max(80).optional(),
  streetAddress: z.string().max(300).optional(),
  condition: z.enum(['new', 'like_new', 'good', 'fair', 'used']).default('new'),
  listingType: z.enum(['sell', 'deal', 'donate']).default('sell'),
  submitForReview: z.boolean().optional(),
  publishNow: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  isPromoted: z.boolean().optional(),
});

export const publicSubmitSchema = z.object({
  sellerName: z.string().min(2).max(120),
  sellerMobile: z.string().refine(isValidBdPhone, 'Please enter a valid Bangladeshi mobile number'),
  sellerEmail: z.string().email().max(140).optional().or(z.literal('')),
  sellerWhatsapp: z.string().min(6).max(40),
  sellerMessenger: z.string().max(200).optional().or(z.literal('')),
  title: z.string().min(3).max(200),
  titleBn: z.string().max(220).optional(),
  categoryId: z.string().min(1),
  subcategoryId: z.string().nullable().optional(),
  condition: z.enum(['new', 'like_new', 'good', 'fair', 'used']).default('good'),
  listingType: z.enum(['sell', 'deal', 'donate']).default('sell'),
  priceType: z.enum(['fixed', 'starting', 'on_request']).default('fixed'),
  price: z.number().min(0).nullable().optional(),
  discountType: z.enum(['percent', 'fixed']).default('percent'),
  discountValue: z.number().min(0).nullable().optional(),
  discountPercent: z.number().min(0).max(99).nullable().optional(),
  availability: z.enum(['in_stock', 'out_of_stock', 'made_to_order', 'discontinued']).default('in_stock'),
  inventoryQuantity: z.number().int().min(0).nullable().optional(),
  specifications: z
    .record(z.string().max(80), z.string().max(300))
    .refine((s) => Object.keys(s).length <= 10, 'Maximum 10 specifications allowed')
    .optional(),
  searchKeywords: z.array(z.string().max(60)).max(20).optional(),
  shortDescription: z.string().max(400).optional(),
  description: z
    .string()
    .max(25000)
    .refine((v) => stripHtmlToText(v, 25000).length >= 10, 'Description must be at least 10 characters'),
  images: z
    .array(productImageSchema)
    .min(1, 'At least one product photo or video is required')
    .max(5, 'Maximum 5 photos/videos allowed'),
  deliveryAvailable: z.boolean().default(true),
  hasWarranty: z.boolean().default(false),
  warrantyDays: z.number().int().min(1).max(3650).nullable().optional(),
  locationDivision: z.string().min(2).max(80).optional(),
  locationDistrict: z.string().min(2).max(80).default('Dhaka'),
  streetAddress: z.string().max(300).optional(),
  managePassword: z
    .string()
    .min(4, 'Product password must be at least 4 characters')
    .max(100),
  website: z.string().max(100).optional(),
});

const PRODUCT_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export async function generateUniqueProductCode(): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const bytes = crypto.randomBytes(6);
    let suffix = '';
    for (let i = 0; i < 6; i++) {
      suffix += PRODUCT_CODE_ALPHABET[bytes[i] % PRODUCT_CODE_ALPHABET.length];
    }
    const code = `DN-${suffix}`;
    const exists = await ProductModel.exists({ productCode: code });
    if (!exists) return code;
  }
  return `DN-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

export async function generateUniqueProductSlug(title: string, excludeId?: string): Promise<string> {
  const base = slugify(title);
  let slug = base;
  let count = 1;
  while (true) {
    const existing = await ProductModel.findOne({ slug }).select('_id').lean();
    if (!existing || (excludeId && String(existing._id) === excludeId)) {
      return slug;
    }
    slug = `${base}-${count++}`;
  }
}

export function sanitizeSpecs(specs?: Record<string, string>): Record<string, string> {
  if (!specs) return {};
  const result: Record<string, string> = {};
  for (const [k, v] of Object.entries(specs)) {
    if (Object.keys(result).length >= 10) break;
    const key = sanitizePlainText(k, 80);
    const val = sanitizePlainText(v, 300);
    if (key && val) result[key] = val;
  }
  return result;
}

/**
 * Automatically archives expired (2-month) listings and deletes all their stored
 * images/variants from Cloudinary or disk so orphaned assets do not accumulate.
 */
export async function cleanupExpiredProducts(): Promise<number> {
  const now = new Date();
  const expiredProducts = await ProductModel.find({
    expiresAt: { $ne: null, $lte: now },
    $or: [{ status: 'approved' }, { 'images.0': { $exists: true } }],
  });

  if (expiredProducts.length === 0) return 0;

  let cleaned = 0;
  for (const product of expiredProducts) {
    const wasApproved = product.status === 'approved';
    const imagesToDelete = [...(product.images || [])];

    if (imagesToDelete.length > 0) {
      await deleteProductImages(imagesToDelete, String(product._id));
    }

    product.status = 'archived';
    product.images = [];
    await product.save();

    if (wasApproved && product.vendorId) {
      await VendorProfileModel.updateOne(
        { _id: product.vendorId, approvedProductCount: { $gt: 0 } },
        { $inc: { approvedProductCount: -1 } }
      );
    }
    cleaned += 1;
  }

  return cleaned;
}
