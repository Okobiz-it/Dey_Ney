import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { ProductModel } from '../../database/models/Product';
import { CategoryModel } from '../../database/models/Category';
import { VendorProfileModel } from '../../database/models/VendorProfile';
import { ProductModerationLogModel } from '../../database/models/ModerationLog';
import { NotificationModel } from '../../database/models/Notification';
import { UserModel } from '../../database/models/User';
import { asyncHandler, validateBody } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest, requireActiveVendor, requireAuth, requireRole } from '../../middleware/authMiddleware';
import { AppError, parsePagination, sendSuccess } from '../../utils/apiResponse';
import { escapeRegex, sanitizePlainText } from '../../utils/sanitize';
import { deleteProductImages } from '../uploads/storageAdapter';
import { getDivisionForDistrict } from '../../utils/bdLocations';
import {
  assertOwnedProductImages,
  generateUniqueProductSlug,
  normalizePricingAndDiscount,
  productBaseSchema,
  sanitizeSpecs,
} from './product.helpers';

const router = Router();

// ==========================================
// VENDOR PRODUCT MANAGEMENT ENDPOINTS
// ==========================================

router.get(
  '/vendor/mine',
  requireAuth,
  requireRole('vendor'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 20, 100);
    const filter: Record<string, unknown> = {
      vendorId: new Types.ObjectId(req.auth!.vendorId!),
      ownershipType: 'vendor',
    };

    if (typeof req.query.status === 'string' && req.query.status.trim()) {
      filter.status = req.query.status.trim();
    }
    if (typeof req.query.q === 'string' && req.query.q.trim()) {
      filter.title = new RegExp(escapeRegex(req.query.q.trim()), 'i');
    }

    const [products, total] = await Promise.all([
      ProductModel.find(filter)
        .populate('categoryId', 'name slug')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      ProductModel.countDocuments(filter),
    ]);

    return sendSuccess(res, products, 'Vendor products retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  })
);

router.get(
  '/vendor/mine/:id',
  requireAuth,
  requireRole('vendor'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const product = await ProductModel.findOne({
      _id: req.params.id,
      vendorId: new Types.ObjectId(req.auth!.vendorId!),
      ownershipType: 'vendor',
    })
      .populate('categoryId', 'name slug')
      .lean();
    if (!product) throw new AppError(404, 'Product not found', 'NOT_FOUND');

    const moderationLogs = await ProductModerationLogModel.find({ productId: product._id })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    return sendSuccess(res, { product, moderationLogs }, 'Vendor product retrieved');
  })
);

router.post(
  '/vendor',
  requireAuth,
  requireActiveVendor,
  validateBody(productBaseSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof productBaseSchema>;

    if (
      body.listingType !== 'donate' &&
      body.priceType !== 'on_request' &&
      (body.price === undefined || body.price === null)
    ) {
      throw new AppError(400, 'Price is required unless listing as Give for Free or Price on Request', 'PRICE_REQUIRED');
    }

    const catExists = await CategoryModel.exists({ _id: body.categoryId, isActive: true });
    if (!catExists) throw new AppError(400, 'Selected category is invalid or inactive', 'INVALID_CATEGORY');

    assertOwnedProductImages(body.images, [`vendor-${req.auth!.vendorId || req.auth!.sub}`]);

    const vendor = await VendorProfileModel.findById(req.auth!.vendorId).select('district').lean();
    const slug = await generateUniqueProductSlug(body.title);
    const initialStatus = body.submitForReview ? 'pending_review' : 'draft';
    const pricing = normalizePricingAndDiscount({
      listingType: body.listingType,
      priceType: body.priceType,
      price: body.price,
      discountType: body.discountType,
      discountValue: body.discountValue,
      discountPercent: body.discountPercent,
    });
    const resolvedDistrict = sanitizePlainText(body.locationDistrict || vendor?.district || 'Dhaka', 80);

    const product = await ProductModel.create({
      title: sanitizePlainText(body.title, 200),
      titleBn: body.titleBn ? sanitizePlainText(body.titleBn, 220) : undefined,
      slug,
      seenByAdmin: true,
      shortDescription: sanitizePlainText(body.shortDescription || '', 400),
      description: sanitizePlainText(body.description, 10000),
      categoryId: body.categoryId,
      subcategoryId: body.subcategoryId && Types.ObjectId.isValid(body.subcategoryId) ? body.subcategoryId : null,
      vendorId: req.auth!.vendorId,
      ownershipType: 'vendor',
      priceType: pricing.priceType,
      price: pricing.price,
      listingType: pricing.listingType,
      condition: body.condition,
      discountType: pricing.discountType,
      discountValue: pricing.discountValue,
      discountPercent: pricing.discountPercent,
      specifications: sanitizeSpecs(body.specifications),
      images: body.images,
      availability: body.availability,
      inventoryQuantity: body.inventoryQuantity ?? null,
      lowStockThreshold: body.lowStockThreshold,
      searchKeywords: body.searchKeywords.map((k) => sanitizePlainText(k, 60)).filter(Boolean),
      seoTitle: body.seoTitle ? sanitizePlainText(body.seoTitle, 160) : undefined,
      seoDescription: body.seoDescription ? sanitizePlainText(body.seoDescription, 320) : undefined,
      deliveryAvailable: body.deliveryAvailable,
      hasWarranty: Boolean(body.hasWarranty),
      warrantyDays: body.hasWarranty ? body.warrantyDays ?? null : null,
      locationDivision: sanitizePlainText(
        body.locationDivision || getDivisionForDistrict(resolvedDistrict),
        80
      ),
      locationDistrict: resolvedDistrict,
      streetAddress: body.streetAddress ? sanitizePlainText(body.streetAddress, 300) : undefined,
      status: initialStatus,
    });

    if (initialStatus === 'pending_review') {
      await ProductModerationLogModel.create({
        productId: product._id,
        vendorId: product.vendorId,
        action: 'submitted',
        actorId: req.auth!.sub,
        actorRole: req.auth!.role,
        previousStatus: 'draft',
        newStatus: 'pending_review',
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
            title: 'Product Awaiting Approval',
            message: `"${product.title}" was submitted for moderation review.`,
            link: '/admin/approvals',
          }))
        );
      }
    }

    return sendSuccess(res, product, 'Product saved successfully', 201);
  })
);

router.patch(
  '/vendor/:id',
  requireAuth,
  requireActiveVendor,
  validateBody(productBaseSchema.partial()),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as Partial<z.infer<typeof productBaseSchema>>;
    const product = await ProductModel.findById(req.params.id);

    if (!product) throw new AppError(404, 'Product not found', 'NOT_FOUND');
    if (product.ownershipType !== 'vendor' || String(product.vendorId) !== req.auth!.vendorId) {
      throw new AppError(403, 'You can only edit your own products', 'FORBIDDEN');
    }
    if (product.status === 'suspended' || product.status === 'archived') {
      throw new AppError(403, 'Suspended or archived products cannot be edited by vendor', 'PRODUCT_LOCKED');
    }

    if (body.images) {
      assertOwnedProductImages(
        body.images,
        [`vendor-${req.auth!.vendorId || req.auth!.sub}`],
        [...(product.images || []), ...(product.pendingRevision?.images || [])]
      );
    }

    // Critical Business Rule:
    // If product is already approved, major content edits do NOT bypass moderation.
    // Instead, save the edits in `pendingRevision` so the previously approved listing stays live
    // until an admin approves the revision.
    if (product.status === 'approved') {
      const revPricing = normalizePricingAndDiscount({
        listingType: body.listingType ?? product.listingType,
        priceType: body.priceType ?? product.priceType,
        price: body.price !== undefined ? body.price : product.price,
        discountType: body.discountType ?? product.discountType,
        discountValue:
          body.discountValue !== undefined
            ? body.discountValue
            : body.discountPercent !== undefined
            ? body.discountPercent
            : product.discountValue,
        discountPercent: body.discountPercent ?? product.discountPercent,
      });
      const revHasWarranty =
        body.hasWarranty !== undefined ? Boolean(body.hasWarranty) : Boolean(product.hasWarranty);

      const revision = {
        title: body.title ? sanitizePlainText(body.title, 200) : product.title,
        titleBn: body.titleBn !== undefined ? sanitizePlainText(body.titleBn, 220) : product.titleBn,
        shortDescription:
          body.shortDescription !== undefined
            ? sanitizePlainText(body.shortDescription, 400)
            : product.shortDescription,
        description: body.description ? sanitizePlainText(body.description, 10000) : product.description,
        categoryId: body.categoryId ? new Types.ObjectId(body.categoryId) : product.categoryId,
        subcategoryId:
          body.subcategoryId !== undefined
            ? body.subcategoryId
              ? new Types.ObjectId(body.subcategoryId)
              : null
            : product.subcategoryId,
        priceType: revPricing.priceType,
        price: revPricing.price,
        listingType: revPricing.listingType,
        condition: body.condition ?? product.condition,
        discountType: revPricing.discountType,
        discountValue: revPricing.discountValue,
        discountPercent: revPricing.discountPercent,
        deliveryAvailable:
          body.deliveryAvailable !== undefined ? body.deliveryAvailable : product.deliveryAvailable,
        hasWarranty: revHasWarranty,
        warrantyDays: revHasWarranty
          ? body.warrantyDays !== undefined
            ? body.warrantyDays
            : product.warrantyDays ?? null
          : null,
        locationDivision:
          body.locationDivision !== undefined
            ? sanitizePlainText(body.locationDivision, 80)
            : product.locationDivision,
        locationDistrict:
          body.locationDistrict !== undefined
            ? sanitizePlainText(body.locationDistrict, 80)
            : product.locationDistrict,
        streetAddress:
          body.streetAddress !== undefined
            ? sanitizePlainText(body.streetAddress, 300)
            : product.streetAddress,
        specifications: body.specifications
          ? sanitizeSpecs(body.specifications)
          : Object.fromEntries(product.specifications || []),
        images: body.images ?? product.images,
        searchKeywords: body.searchKeywords
          ? body.searchKeywords.map((k) => sanitizePlainText(k, 60)).filter(Boolean)
          : product.searchKeywords,
        seoTitle: body.seoTitle !== undefined ? sanitizePlainText(body.seoTitle, 160) : product.seoTitle,
        seoDescription:
          body.seoDescription !== undefined
            ? sanitizePlainText(body.seoDescription, 320)
            : product.seoDescription,
        submittedAt: new Date(),
      };

      product.pendingRevision = revision;
      product.hasPendingRevision = true;
      await product.save();

      await ProductModerationLogModel.create({
        productId: product._id,
        vendorId: product.vendorId,
        action: 'revision_submitted',
        actorId: req.auth!.sub,
        actorRole: req.auth!.role,
        previousStatus: 'approved',
        newStatus: 'approved',
        reason: 'Vendor submitted edits to an approved listing for re-approval',
      });

      return sendSuccess(
        res,
        product,
        'Edits queued for admin re-approval while your existing approved listing remains live'
      );
    }

    // Draft, pending_review, or rejected products can be edited directly
    const prevStatus = product.status;
    if (body.title) product.title = sanitizePlainText(body.title, 200);
    if (body.titleBn !== undefined) product.titleBn = sanitizePlainText(body.titleBn, 220);
    if (body.shortDescription !== undefined) product.shortDescription = sanitizePlainText(body.shortDescription, 400);
    if (body.description) product.description = sanitizePlainText(body.description, 10000);
    if (body.categoryId) product.categoryId = new Types.ObjectId(body.categoryId);
    if (body.subcategoryId !== undefined) {
      product.subcategoryId = body.subcategoryId ? new Types.ObjectId(body.subcategoryId) : null;
    }
    if (body.specifications) product.specifications = new Map(Object.entries(sanitizeSpecs(body.specifications)));
    const prevImages = Array.isArray(product.images) ? [...product.images] : [];
    if (body.images) product.images = body.images;
    if (body.availability) product.availability = body.availability;
    if (body.inventoryQuantity !== undefined) product.inventoryQuantity = body.inventoryQuantity;
    if (body.lowStockThreshold !== undefined) product.lowStockThreshold = body.lowStockThreshold;
    if (body.searchKeywords) {
      product.searchKeywords = body.searchKeywords.map((k) => sanitizePlainText(k, 60)).filter(Boolean);
    }
    if (body.seoTitle !== undefined) product.seoTitle = sanitizePlainText(body.seoTitle, 160);
    if (body.seoDescription !== undefined) product.seoDescription = sanitizePlainText(body.seoDescription, 320);
    if (body.deliveryAvailable !== undefined) product.deliveryAvailable = body.deliveryAvailable;
    if (body.hasWarranty !== undefined) {
      product.hasWarranty = Boolean(body.hasWarranty);
      if (!product.hasWarranty) product.warrantyDays = null;
    }
    if (body.warrantyDays !== undefined) {
      product.warrantyDays = product.hasWarranty ? body.warrantyDays : null;
    }
    if (body.locationDivision !== undefined) product.locationDivision = sanitizePlainText(body.locationDivision, 80);
    if (body.locationDistrict !== undefined) product.locationDistrict = sanitizePlainText(body.locationDistrict, 80);
    if (body.streetAddress !== undefined) product.streetAddress = sanitizePlainText(body.streetAddress, 300);
    if (body.condition !== undefined) product.condition = body.condition;
    if (
      body.listingType !== undefined ||
      body.priceType !== undefined ||
      body.price !== undefined ||
      body.discountType !== undefined ||
      body.discountValue !== undefined ||
      body.discountPercent !== undefined
    ) {
      const normalized = normalizePricingAndDiscount({
        listingType: body.listingType ?? product.listingType,
        priceType: body.priceType ?? product.priceType,
        price: body.price !== undefined ? body.price : product.price,
        discountType: body.discountType ?? product.discountType,
        discountValue:
          body.discountValue !== undefined
            ? body.discountValue
            : body.discountPercent !== undefined
            ? body.discountPercent
            : product.discountValue,
        discountPercent: body.discountPercent ?? product.discountPercent,
      });
      product.listingType = normalized.listingType;
      product.priceType = normalized.priceType;
      product.price = normalized.price;
      product.discountType = normalized.discountType;
      product.discountValue = normalized.discountValue;
      product.discountPercent = normalized.discountPercent;
    }

    if (body.submitForReview) {
      product.status = 'pending_review';
      product.rejectionReason = undefined;
    }

    await product.save();

    if (body.images) {
      const nextKeys = new Set(body.images.map((img) => img.key || img.url));
      const removed = prevImages.filter((img) => !nextKeys.has(img.key || img.url));
      if (removed.length > 0) {
        await deleteProductImages(removed, String(product._id));
      }
    }

    if (body.submitForReview && prevStatus !== 'pending_review') {
      await ProductModerationLogModel.create({
        productId: product._id,
        vendorId: product.vendorId,
        action: 'submitted',
        actorId: req.auth!.sub,
        actorRole: req.auth!.role,
        previousStatus: prevStatus,
        newStatus: 'pending_review',
      });
    }

    return sendSuccess(res, product, 'Product updated');
  })
);

router.post(
  '/vendor/:id/submit',
  requireAuth,
  requireActiveVendor,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const product = await ProductModel.findById(req.params.id);
    if (!product) throw new AppError(404, 'Product not found', 'NOT_FOUND');
    if (product.ownershipType !== 'vendor' || String(product.vendorId) !== req.auth!.vendorId) {
      throw new AppError(403, 'Forbidden', 'FORBIDDEN');
    }
    if (!['draft', 'rejected'].includes(product.status)) {
      throw new AppError(400, 'Only draft or rejected listings can be submitted for review', 'INVALID_STATUS');
    }
    const prev = product.status;
    product.status = 'pending_review';
    product.rejectionReason = undefined;
    await product.save();

    await ProductModerationLogModel.create({
      productId: product._id,
      vendorId: product.vendorId,
      action: 'submitted',
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      previousStatus: prev,
      newStatus: 'pending_review',
    });

    return sendSuccess(res, product, 'Product submitted for administrator review');
  })
);

router.delete(
  '/vendor/:id',
  requireAuth,
  requireActiveVendor,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const product = await ProductModel.findById(req.params.id);
    if (!product) throw new AppError(404, 'Product not found', 'NOT_FOUND');
    if (product.ownershipType !== 'vendor' || String(product.vendorId) !== req.auth!.vendorId) {
      throw new AppError(403, 'You can only archive your own products', 'FORBIDDEN');
    }

    const wasApproved = product.status === 'approved';
    const imagesToDelete = [...(product.images || [])];
    product.status = 'archived';
    product.images = [];
    await product.save();

    if (imagesToDelete.length > 0) {
      await deleteProductImages(imagesToDelete, String(product._id));
    }

    if (wasApproved && product.vendorId) {
      await VendorProfileModel.updateOne(
        { _id: product.vendorId, approvedProductCount: { $gt: 0 } },
        { $inc: { approvedProductCount: -1 } }
      );
    }

    return sendSuccess(res, { archived: true }, 'Product archived');
  })
);


export default router;
