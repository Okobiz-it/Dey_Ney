import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { Types } from 'mongoose';
import { ProductModel } from '../../database/models/Product';
import { CategoryModel } from '../../database/models/Category';
import { ProductModerationLogModel } from '../../database/models/ModerationLog';
import { NotificationModel } from '../../database/models/Notification';
import { UserModel } from '../../database/models/User';
import { VendorProfileModel } from '../../database/models/VendorProfile';
import { asyncHandler, validateBody } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest } from '../../middleware/authMiddleware';
import { resolveAnonymousVisitor } from '../../middleware/visitorMiddleware';
import { authRateLimiter } from '../../middleware/securityMiddleware';
import { AppError, sendSuccess } from '../../utils/apiResponse';
import { sanitizePlainText, sanitizeRichHtml, stripHtmlToText } from '../../utils/sanitize';
import { getIO } from '../../sockets/chatSocket';
import { getDivisionForDistrict } from '../../utils/bdLocations';
import { deleteProductImages } from '../uploads/storageAdapter';
import {
  assertOwnedProductImages,
  normalizePricingAndDiscount,
  productImageSchema,
  sanitizeSpecs,
} from './product.helpers';

const router = Router();

const manageAccessSchema = z.object({
  productCode: z.string().trim().min(3, 'Product ID is required').max(40),
  password: z.string().min(1, 'Password is required').max(100),
});

const findProductIdSchema = z.object({
  url: z.string().trim().min(1, 'Product URL is required').max(600),
});

function extractSlugFromDeyNeyUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let pathname = '';
  try {
    if (/^https?:\/\//i.test(trimmed)) {
      const parsed = new URL(trimmed);
      pathname = parsed.pathname;
    } else if (trimmed.startsWith('/')) {
      pathname = trimmed.split('?')[0].split('#')[0];
    } else if (trimmed.includes('/products/')) {
      const parsed = new URL(`https://${trimmed}`);
      pathname = parsed.pathname;
    } else {
      return null;
    }
  } catch {
    return null;
  }

  const match = pathname.match(/^\/products\/([^/?#]+)\/?$/i);
  if (!match || !match[1]) return null;
  try {
    return decodeURIComponent(match[1]).trim().toLowerCase();
  } catch {
    return match[1].trim().toLowerCase();
  }
}

const managePasswordSchema = z.object({
  password: z.string().min(1, 'Password is required').max(100),
});

const manageEditSchema = z.object({
  password: z.string().min(1, 'Password is required').max(100),
  title: z.string().min(3).max(200),
  titleBn: z.string().max(220).optional(),
  shortDescription: z.string().max(400).optional(),
  description: z
    .string()
    .max(25000)
    .refine((v) => stripHtmlToText(v, 25000).length >= 10, 'Description must be at least 10 characters'),
  categoryId: z.string().min(1),
  subcategoryId: z.string().nullable().optional(),
  condition: z.enum(['new', 'like_new', 'good', 'fair', 'used']).default('good'),
  listingType: z.enum(['sell', 'deal', 'donate']).default('sell'),
  priceType: z.enum(['fixed', 'starting', 'on_request']).default('fixed'),
  price: z.number().min(0).nullable().optional(),
  discountType: z.enum(['percent', 'fixed']).default('percent'),
  discountValue: z.number().min(0).nullable().optional(),
  discountPercent: z.number().min(0).max(99).nullable().optional(),
  deliveryAvailable: z.boolean().default(true),
  hasWarranty: z.boolean().default(false),
  warrantyDays: z.number().int().min(1).max(3650).nullable().optional(),
  locationDivision: z.string().min(2).max(80).optional(),
  locationDistrict: z.string().min(2).max(80).optional(),
  streetAddress: z.string().max(300).optional(),
  specifications: z
    .record(z.string().max(80), z.string().max(300))
    .refine((s) => Object.keys(s).length <= 10, 'Maximum 10 specifications allowed')
    .optional(),
  images: z
    .array(productImageSchema)
    .min(1, 'At least one product photo or video is required')
    .max(5, 'Maximum 5 photos/videos allowed'),
});

function sanitizeManagedProduct(doc: Record<string, unknown>) {
  const safe = { ...doc };
  delete safe.managePasswordHash;
  delete safe.submittedByVisitorId;
  delete safe.pendingRevision;
  delete safe.seenByAdmin;
  return safe;
}

async function verifyManagedProduct(rawCode: string, password: string) {
  const productCode = rawCode.trim().toUpperCase();
  const product = await ProductModel.findOne({ productCode })
    .select('+managePasswordHash')
    .populate('categoryId', 'name nameBn slug')
    .populate('subcategoryId', 'name nameBn slug');

  if (!product || !product.managePasswordHash) {
    throw new AppError(401, 'Invalid Product ID or password.', 'INVALID_CREDENTIALS');
  }

  const matched = await bcrypt.compare(password, product.managePasswordHash);
  if (!matched) {
    throw new AppError(401, 'Invalid Product ID or password.', 'INVALID_CREDENTIALS');
  }

  return product;
}

// POST /api/v1/products/manage/find-id (Public lookup by DeyNey product URL)
router.post(
  '/manage/find-id',
  authRateLimiter,
  validateBody(findProductIdSchema),
  asyncHandler(async (req, res) => {
    const { url } = req.body as z.infer<typeof findProductIdSchema>;
    const slug = extractSlugFromDeyNeyUrl(url);
    if (!slug) {
      throw new AppError(404, 'Not a valid product URL of DeyNey.', 'INVALID_PRODUCT_URL');
    }

    const product = await ProductModel.findOne({
      slug,
      status: 'approved',
      $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
    })
      .select('title titleBn slug productCode images status')
      .lean();

    if (!product || !product.productCode) {
      throw new AppError(404, 'Not a valid product URL of DeyNey.', 'PRODUCT_NOT_FOUND');
    }

    const firstImg = Array.isArray(product.images) ? product.images[0] : undefined;
    const thumbUrl = firstImg?.variants?.thumb || firstImg?.url || null;

    return sendSuccess(
      res,
      {
        productCode: product.productCode,
        title: product.title,
        titleBn: product.titleBn,
        slug: product.slug,
        thumbUrl,
      },
      'Product ID found'
    );
  })
);

// POST /api/v1/products/manage/access
router.post(
  '/manage/access',
  authRateLimiter,
  validateBody(manageAccessSchema),
  asyncHandler(async (req, res) => {
    const { productCode, password } = req.body as z.infer<typeof manageAccessSchema>;
    const product = await verifyManagedProduct(productCode, password);
    return sendSuccess(
      res,
      sanitizeManagedProduct(product.toObject() as unknown as Record<string, unknown>),
      'Listing loaded successfully.'
    );
  })
);

// PATCH /api/v1/products/manage/:productCode (Edit -> requires admin re-approval)
router.patch(
  '/manage/:productCode',
  authRateLimiter,
  resolveAnonymousVisitor,
  validateBody(manageEditSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof manageEditSchema>;
    const product = await verifyManagedProduct(String(req.params.productCode || ''), body.password);

    if (!Types.ObjectId.isValid(body.categoryId)) {
      throw new AppError(400, 'Please select a valid category', 'INVALID_CATEGORY');
    }
    const catExists = await CategoryModel.exists({ _id: body.categoryId, isActive: true });
    if (!catExists) {
      throw new AppError(400, 'Selected category not found or inactive', 'INVALID_CATEGORY');
    }

    const visitorSlug = req.visitor?.visitorId?.slice(0, 12) || 'guest';
    const existingImages = product.images || [];
    const existingPendingImages = product.pendingRevision?.images || [];
    assertOwnedProductImages(body.images, [`public-${visitorSlug}`], [
      ...existingImages,
      ...existingPendingImages,
    ]);

    if (
      body.listingType !== 'donate' &&
      body.priceType !== 'on_request' &&
      (body.price === undefined || body.price === null)
    ) {
      throw new AppError(
        400,
        'Price is required unless listing as Give for Free or Price on Request',
        'PRICE_REQUIRED'
      );
    }

    const pricing = normalizePricingAndDiscount({
      listingType: body.listingType,
      priceType: body.priceType,
      price: body.price,
      discountType: body.discountType,
      discountValue: body.discountValue,
      discountPercent: body.discountPercent,
    });

    const cleanTitle = sanitizePlainText(body.title, 200);
    const cleanTitleBn = body.titleBn ? sanitizePlainText(body.titleBn, 220) : undefined;
    const cleanShortDesc = body.shortDescription?.trim()
      ? sanitizePlainText(body.shortDescription, 400)
      : '';
    const cleanDesc = sanitizeRichHtml(body.description, 25000);
    const nextCategoryId = new Types.ObjectId(body.categoryId);
    const nextSubcategoryId =
      body.subcategoryId && Types.ObjectId.isValid(body.subcategoryId)
        ? new Types.ObjectId(body.subcategoryId)
        : null;
    const nextDivision = body.locationDistrict
      ? sanitizePlainText(
          body.locationDivision || getDivisionForDistrict(body.locationDistrict),
          80
        )
      : product.locationDivision;
    const nextDistrict = body.locationDistrict
      ? sanitizePlainText(body.locationDistrict, 80)
      : product.locationDistrict;
    const nextStreet =
      body.streetAddress !== undefined
        ? body.streetAddress
          ? sanitizePlainText(body.streetAddress, 300)
          : undefined
        : product.streetAddress;
    const nextSpecs = sanitizeSpecs(body.specifications);

    // If the product is already APPROVED/LIVE, stage edits in `pendingRevision`
    // so the live approved listing remains visible until admin approves or rejects the edit.
    if (product.status === 'approved') {
      const keepKeys = new Set([
        ...existingImages.map((i) => i.key || i.url),
        ...body.images.map((i) => i.key || i.url),
      ]);
      const replacedPendingImgs = existingPendingImages.filter(
        (i) => !keepKeys.has(i.key || i.url)
      );
      if (replacedPendingImgs.length > 0) {
        await deleteProductImages(replacedPendingImgs, String(product._id));
      }

      product.pendingRevision = {
        title: cleanTitle,
        titleBn: cleanTitleBn,
        shortDescription: cleanShortDesc,
        description: cleanDesc,
        categoryId: nextCategoryId,
        subcategoryId: nextSubcategoryId,
        priceType: pricing.priceType,
        price: pricing.price,
        listingType: pricing.listingType,
        condition: body.condition,
        discountType: pricing.discountType,
        discountValue: pricing.discountValue,
        discountPercent: pricing.discountPercent,
        deliveryAvailable: body.deliveryAvailable,
        hasWarranty: Boolean(body.hasWarranty),
        warrantyDays: body.hasWarranty ? body.warrantyDays ?? null : null,
        locationDivision: nextDivision,
        locationDistrict: nextDistrict,
        streetAddress: nextStreet,
        specifications: nextSpecs,
        images: body.images,
        searchKeywords: product.searchKeywords || [],
        seoTitle: product.seoTitle,
        seoDescription: product.seoDescription,
        submittedAt: new Date(),
      };
      product.hasPendingRevision = true;
      product.seenByAdmin = false;
      await product.save();

      getIO()?.to('admin:support').emit('approval:new', {
        id: String(product._id),
        title: cleanTitle,
      });
      getIO()?.to('admin:support').emit('admin:counts_changed');

      await ProductModerationLogModel.create({
        productId: product._id,
        vendorId: product.vendorId || null,
        action: 'revision_submitted',
        actorId: new Types.ObjectId(),
        actorRole: 'visitor',
        previousStatus: 'approved',
        newStatus: 'approved',
        reason: 'Seller submitted edits to an approved listing via Product ID & password',
      });

      const admins = await UserModel.find({
        role: { $in: ['admin', 'super_admin'] },
        status: 'active',
      })
        .select('_id role')
        .lean();
      if (admins.length > 0) {
        await NotificationModel.insertMany(
          admins.map((a) => ({
            recipientUserId: a._id,
            recipientRole: a.role,
            type: 'product_submitted',
            title: 'Listing Edit Awaiting Approval',
            message: `Edits to approved listing "${cleanTitle}" (${product.productCode}) await admin approval. Current live version remains active.`,
            link: `/admin/approvals/${product._id}`,
          }))
        );
      }

      const refreshed = await ProductModel.findById(product._id)
        .populate('categoryId', 'name nameBn slug')
        .populate('subcategoryId', 'name nameBn slug')
        .lean();

      return sendSuccess(
        res,
        sanitizeManagedProduct((refreshed || product.toObject()) as unknown as Record<string, unknown>),
        'Edits submitted for admin re-approval. Your current approved listing remains live until approved.'
      );
    }

    // Non-approved listings (pending_review, rejected, archived, draft) can be edited directly
    const nextKeys = new Set(body.images.map((i) => i.key || i.url));
    const removedImages = existingImages.filter((i) => !nextKeys.has(i.key || i.url));
    if (removedImages.length > 0) {
      await deleteProductImages(removedImages, String(product._id));
    }

    const previousStatus = product.status;
    product.title = cleanTitle;
    product.titleBn = cleanTitleBn;
    product.shortDescription = cleanShortDesc;
    product.description = cleanDesc;
    product.categoryId = nextCategoryId;
    product.subcategoryId = nextSubcategoryId;
    product.condition = body.condition;
    product.listingType = pricing.listingType;
    product.priceType = pricing.priceType;
    product.price = pricing.price;
    product.discountType = pricing.discountType;
    product.discountValue = pricing.discountValue;
    product.discountPercent = pricing.discountPercent;
    product.deliveryAvailable = body.deliveryAvailable;
    product.hasWarranty = Boolean(body.hasWarranty);
    product.warrantyDays = body.hasWarranty ? body.warrantyDays ?? null : null;
    product.locationDistrict = nextDistrict;
    product.locationDivision = nextDivision;
    product.streetAddress = nextStreet;
    product.specifications = new Map(Object.entries(nextSpecs));
    product.images = body.images;

    product.status = 'pending_review';
    product.seenByAdmin = false;
    product.rejectionReason = undefined;
    await product.save();

    getIO()?.to('admin:support').emit('approval:new', {
      id: String(product._id),
      title: product.title,
    });
    getIO()?.to('admin:support').emit('admin:counts_changed');

    await ProductModerationLogModel.create({
      productId: product._id,
      vendorId: product.vendorId || null,
      action: 'revision_submitted',
      actorId: new Types.ObjectId(),
      actorRole: 'visitor',
      previousStatus,
      newStatus: 'pending_review',
      reason: 'Listing edited by seller via Product ID & password',
    });

    const admins = await UserModel.find({ role: { $in: ['admin', 'super_admin'] }, status: 'active' })
      .select('_id role')
      .lean();
    if (admins.length > 0) {
      await NotificationModel.insertMany(
        admins.map((a) => ({
          recipientUserId: a._id,
          recipientRole: a.role,
          type: 'product_submitted',
          title: 'Edited Seller Listing for Re-Approval',
          message: `"${product.title}" (${product.productCode}) was edited by the seller and awaits admin approval.`,
          link: `/admin/approvals/${product._id}`,
        }))
      );
    }

    const refreshed = await ProductModel.findById(product._id)
      .populate('categoryId', 'name nameBn slug')
      .populate('subcategoryId', 'name nameBn slug')
      .lean();

    return sendSuccess(
      res,
      sanitizeManagedProduct((refreshed || product.toObject()) as unknown as Record<string, unknown>),
      'Changes saved and sent back to admin for approval.'
    );
  })
);

const manageAvailabilitySchema = z.object({
  password: z.string().min(1, 'Password is required').max(100),
  availability: z.enum(['in_stock', 'out_of_stock']),
});

// POST /api/v1/products/manage/:productCode/availability (No admin approval required)
router.post(
  '/manage/:productCode/availability',
  authRateLimiter,
  validateBody(manageAvailabilitySchema),
  asyncHandler(async (req, res) => {
    const { password, availability } = req.body as z.infer<typeof manageAvailabilitySchema>;
    const product = await verifyManagedProduct(String(req.params.productCode || ''), password);

    product.availability = availability;
    await product.save();

    return sendSuccess(
      res,
      sanitizeManagedProduct(product.toObject() as unknown as Record<string, unknown>),
      availability === 'out_of_stock'
        ? 'Product marked as stock out.'
        : 'Product is back in stock.'
    );
  })
);

// POST /api/v1/products/manage/:productCode/renew (Sends renewal request to admin approval queue)
router.post(
  '/manage/:productCode/renew',
  authRateLimiter,
  validateBody(managePasswordSchema),
  asyncHandler(async (req, res) => {
    const { password } = req.body as z.infer<typeof managePasswordSchema>;
    const product = await verifyManagedProduct(String(req.params.productCode || ''), password);

    if (product.status !== 'approved') {
      throw new AppError(400, 'Only approved live listings can be renewed.', 'INVALID_STATUS');
    }
    if (product.pendingRenewal) {
      throw new AppError(409, 'A renewal request is already pending admin approval.', 'ALREADY_PENDING');
    }

    product.pendingRenewal = true;
    product.renewalRequestedAt = new Date();
    product.seenByAdmin = false;
    await product.save();

    getIO()?.to('admin:support').emit('approval:new', {
      id: String(product._id),
      title: `Review: ${product.title}`,
    });
    getIO()?.to('admin:support').emit('admin:counts_changed');

    await ProductModerationLogModel.create({
      productId: product._id,
      vendorId: product.vendorId || null,
      action: 'renewal_requested',
      actorId: new Types.ObjectId(),
      actorRole: 'visitor',
      previousStatus: product.status,
      newStatus: product.status,
      reason: 'Listing renewal requested by seller via Product ID & password',
    });

    const admins = await UserModel.find({ role: { $in: ['admin', 'super_admin'] }, status: 'active' })
      .select('_id role')
      .lean();
    if (admins.length > 0) {
      await NotificationModel.insertMany(
        admins.map((a) => ({
          recipientUserId: a._id,
          recipientRole: a.role,
          type: 'product_submitted',
          title: 'Listing Renewal Request',
          message: `Review: ${product.title} (${product.productCode}) — seller requested a 2-month renewal.`,
          link: `/admin/approvals/${product._id}`,
        }))
      );
    }

    return sendSuccess(
      res,
      sanitizeManagedProduct(product.toObject() as unknown as Record<string, unknown>),
      'Renewal request sent to admin for approval.'
    );
  })
);

// POST /api/v1/products/manage/:productCode/unlist (No admin approval required)
router.post(
  '/manage/:productCode/unlist',
  authRateLimiter,
  validateBody(managePasswordSchema),
  asyncHandler(async (req, res) => {
    const { password } = req.body as z.infer<typeof managePasswordSchema>;
    const product = await verifyManagedProduct(String(req.params.productCode || ''), password);

    const previousStatus = product.status;
    product.status = 'archived';
    await product.save();

    if (previousStatus === 'approved' && product.vendorId) {
      await VendorProfileModel.updateOne(
        { _id: product.vendorId, approvedProductCount: { $gt: 0 } },
        { $inc: { approvedProductCount: -1 } }
      );
    }

    await ProductModerationLogModel.create({
      productId: product._id,
      vendorId: product.vendorId || null,
      action: 'archived',
      actorId: new Types.ObjectId(),
      actorRole: 'visitor',
      previousStatus,
      newStatus: 'archived',
      reason: 'Unlisted by seller via Product ID & password',
    });

    getIO()?.to('admin:support').emit('admin:counts_changed');

    return sendSuccess(
      res,
      sanitizeManagedProduct(product.toObject() as unknown as Record<string, unknown>),
      'Your product has been unlisted.'
    );
  })
);

// DELETE /api/v1/products/manage/:productCode (No admin approval required)
router.delete(
  '/manage/:productCode',
  authRateLimiter,
  validateBody(managePasswordSchema),
  asyncHandler(async (req, res) => {
    const { password } = req.body as z.infer<typeof managePasswordSchema>;
    const product = await verifyManagedProduct(String(req.params.productCode || ''), password);

    const wasApproved = product.status === 'approved';
    const imagesToDelete = [
      ...(product.images || []),
      ...(product.pendingRevision?.images || []),
    ];

    if (imagesToDelete.length > 0) {
      await deleteProductImages(imagesToDelete, String(product._id));
    }

    await ProductModel.deleteOne({ _id: product._id });

    if (wasApproved && product.vendorId) {
      await VendorProfileModel.updateOne(
        { _id: product.vendorId, approvedProductCount: { $gt: 0 } },
        { $inc: { approvedProductCount: -1 } }
      );
    }

    getIO()?.to('admin:support').emit('admin:counts_changed');

    return sendSuccess(res, { deleted: true, productCode: product.productCode }, 'Your product has been permanently deleted.');
  })
);

export default router;
