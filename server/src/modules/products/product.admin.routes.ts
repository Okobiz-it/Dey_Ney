import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { addTwoMonths, ProductModel } from '../../database/models/Product';
import { CategoryModel } from '../../database/models/Category';
import { VendorProfileModel } from '../../database/models/VendorProfile';
import { ProductModerationLogModel } from '../../database/models/ModerationLog';
import { InventoryLogModel } from '../../database/models/InventoryLog';
import { SellerContactModel } from '../../database/models/SellerContact';
import { asyncHandler, validateBody } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest, isAdminRole, requireAuth, requireRole } from '../../middleware/authMiddleware';
import { AppError, parsePagination, sendSuccess } from '../../utils/apiResponse';
import { escapeRegex, sanitizePlainText, sanitizeRichHtml } from '../../utils/sanitize';
import { recordAuditLog } from '../../services/auditService';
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
// ADMIN PRODUCT MANAGEMENT ENDPOINTS
// ==========================================

router.get(
  '/admin',
  requireAuth,
  requireRole('admin', 'super_admin', 'support_staff'),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 20, 100);
    const filter: Record<string, unknown> = {};

    if (typeof req.query.status === 'string' && req.query.status.trim()) {
      const statuses = req.query.status
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      filter.status = statuses.length > 1 ? { $in: statuses } : statuses[0];
    } else {
      // All Status in /admin/products shows published + unlisted items (approvals stay in /admin/approvals)
      filter.status = { $in: ['approved', 'suspended'] };
    }
    if (typeof req.query.ownershipType === 'string' && req.query.ownershipType.trim()) {
      filter.ownershipType = req.query.ownershipType.trim();
    }
    if (typeof req.query.vendorId === 'string' && Types.ObjectId.isValid(req.query.vendorId)) {
      filter.vendorId = new Types.ObjectId(req.query.vendorId);
    }
    if (typeof req.query.categoryId === 'string' && Types.ObjectId.isValid(req.query.categoryId)) {
      filter.categoryId = new Types.ObjectId(req.query.categoryId);
    }
    if (typeof req.query.q === 'string' && req.query.q.trim()) {
      const trimmedQ = req.query.q.trim();
      const rx = new RegExp(escapeRegex(trimmedQ), 'i');

      const [matchedCategories, matchedVendors] = await Promise.all([
        CategoryModel.find({ $or: [{ name: rx }, { nameBn: rx }] }).select('_id').lean(),
        VendorProfileModel.find({ businessName: rx }).select('_id').lean(),
      ]);

      const orConditions: Record<string, unknown>[] = [
        { title: rx },
        { titleBn: rx },
        { slug: rx },
        { locationDistrict: rx },
        { locationDivision: rx },
        { 'sellerInfo.name': rx },
      ];

      if (matchedCategories.length > 0) {
        const catIds = matchedCategories.map((c) => c._id);
        orConditions.push(
          { categoryId: { $in: catIds } },
          { subcategoryId: { $in: catIds } },
          { childCategoryId: { $in: catIds } }
        );
      }

      if (matchedVendors.length > 0) {
        orConditions.push({ vendorId: { $in: matchedVendors.map((v) => v._id) } });
      }

      const lowerQ = trimmedQ.toLowerCase();
      if ('deyney official'.includes(lowerQ) || 'official'.includes(lowerQ) || 'admin'.includes(lowerQ)) {
        orConditions.push({ ownershipType: 'admin' });
      }
      if ('community seller'.includes(lowerQ) || 'seller'.includes(lowerQ) || 'vendor'.includes(lowerQ)) {
        orConditions.push({ ownershipType: 'vendor' });
      }

      filter.$or = orConditions;
    }

    const [products, total] = await Promise.all([
      ProductModel.find(filter)
        .populate('categoryId', 'name slug')
        .populate('vendorId', 'businessName slug status')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      ProductModel.countDocuments(filter),
    ]);

    return sendSuccess(res, products, 'Admin products retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  })
);

router.get(
  '/admin/:id',
  requireAuth,
  requireRole('admin', 'super_admin', 'support_staff'),
  asyncHandler(async (req, res) => {
    const product = await ProductModel.findById(req.params.id)
      .populate('categoryId', 'name nameBn slug')
      .populate('subcategoryId', 'name nameBn slug')
      .populate('vendorId', 'businessName slug district')
      .lean();
    if (!product) throw new AppError(404, 'Product not found', 'NOT_FOUND');

    const moderationLogs = await ProductModerationLogModel.find({ productId: product._id })
      .sort({ createdAt: -1 })
      .lean();

    return sendSuccess(res, { product, moderationLogs }, 'Admin product retrieved');
  })
);

router.post(
  '/admin',
  requireAuth,
  requireRole('admin', 'super_admin'),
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
    const catExists = await CategoryModel.exists({ _id: body.categoryId });
    if (!catExists) throw new AppError(400, 'Invalid category', 'INVALID_CATEGORY');

    const slug = await generateUniqueProductSlug(body.title);
    const shouldPublish = body.publishNow !== false;
    const pricing = normalizePricingAndDiscount({
      listingType: body.listingType,
      priceType: body.priceType,
      price: body.price,
      discountType: body.discountType,
      discountValue: body.discountValue,
      discountPercent: body.discountPercent,
    });

    const normalizedVariants =
      body.stockOptionType && body.stockOptionType !== 'simple' && Array.isArray(body.stockVariants)
        ? body.stockVariants
            .map((v) => ({
              label: sanitizePlainText(v.label, 80),
              color: v.color ? sanitizePlainText(v.color, 60) : undefined,
              quantity: Math.max(0, Math.round(Number(v.quantity) || 0)),
            }))
            .filter((v) => v.label.length > 0)
        : [];
    const totalVariantQty =
      normalizedVariants.length > 0
        ? normalizedVariants.reduce((sum, v) => sum + v.quantity, 0)
        : body.inventoryQuantity ?? null;

    const product = await ProductModel.create({
      title: sanitizePlainText(body.title, 200),
      titleBn: body.titleBn ? sanitizePlainText(body.titleBn, 220) : undefined,
      slug,
      seenByAdmin: true,
      shortDescription: sanitizePlainText(body.shortDescription || '', 400),
      description: sanitizeRichHtml(body.description, 25000),
      categoryId: body.categoryId,
      subcategoryId: body.subcategoryId && Types.ObjectId.isValid(body.subcategoryId) ? body.subcategoryId : null,
      vendorId: null,
      ownershipType: 'admin',
      priceType: pricing.priceType,
      price: pricing.price,
      specifications: sanitizeSpecs(body.specifications),
      images: body.images,
      availability: 'in_stock',
      inventoryQuantity: totalVariantQty,
      stockOptionType: body.stockOptionType || 'simple',
      stockVariants: normalizedVariants,
      lowStockThreshold: body.lowStockThreshold,
      searchKeywords: body.searchKeywords.map((k) => sanitizePlainText(k, 60)).filter(Boolean),
      seoTitle: body.seoTitle ? sanitizePlainText(body.seoTitle, 160) : undefined,
      seoDescription: body.seoDescription ? sanitizePlainText(body.seoDescription, 320) : undefined,
      deliveryAvailable: body.deliveryAvailable,
      hasWarranty: Boolean(body.hasWarranty),
      warrantyDays: body.hasWarranty ? body.warrantyDays ?? null : null,
      locationDivision: sanitizePlainText(
        body.locationDivision || getDivisionForDistrict(body.locationDistrict),
        80
      ),
      locationDistrict: body.locationDistrict || 'Dhaka',
      streetAddress: body.streetAddress ? sanitizePlainText(body.streetAddress, 300) : undefined,
      condition: body.condition,
      listingType: pricing.listingType,
      discountType: pricing.discountType,
      discountValue: pricing.discountValue,
      discountPercent: pricing.discountPercent,
      isFeatured: body.isFeatured ?? false,
      isPromoted: body.isPromoted ?? false,
      status: shouldPublish ? 'approved' : 'draft',
      approvedBy: shouldPublish ? req.auth!.sub : undefined,
      approvedAt: shouldPublish ? new Date() : undefined,
      publishedAt: shouldPublish ? new Date() : undefined,
    });

    await ProductModerationLogModel.create({
      productId: product._id,
      vendorId: null,
      action: 'admin_published',
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      newStatus: product.status,
    });

    await recordAuditLog({
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'admin_product_created',
      targetType: 'Product',
      targetId: String(product._id),
      details: { title: product.title, status: product.status },
      req,
    });

    return sendSuccess(res, product, 'Marketplace product created', 201);
  })
);

router.patch(
  '/admin/:id',
  requireAuth,
  requireRole('admin', 'super_admin'),
  validateBody(
    productBaseSchema.partial().extend({
      status: z.enum(['draft', 'pending_review', 'approved', 'rejected', 'archived', 'suspended']).optional(),
    })
  ),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as Partial<z.infer<typeof productBaseSchema>> & { status?: string };
    const product = await ProductModel.findById(req.params.id);
    if (!product) throw new AppError(404, 'Product not found', 'NOT_FOUND');

    const prevStatus = product.status;
    const prevQty = product.inventoryQuantity;
    const prevAvail = product.availability;

    if (body.title) product.title = sanitizePlainText(body.title, 200);
    if (body.titleBn !== undefined) product.titleBn = sanitizePlainText(body.titleBn, 220);
    if (body.shortDescription !== undefined) product.shortDescription = sanitizePlainText(body.shortDescription, 400);
    if (body.description) product.description = sanitizeRichHtml(body.description, 25000);
    if (body.categoryId) product.categoryId = new Types.ObjectId(body.categoryId);
    if (body.subcategoryId !== undefined) {
      product.subcategoryId = body.subcategoryId ? new Types.ObjectId(body.subcategoryId) : null;
    }
    if (body.specifications) product.specifications = new Map(Object.entries(sanitizeSpecs(body.specifications)));
    const prevImages = Array.isArray(product.images) ? [...product.images] : [];
    if (body.images) product.images = body.images;
    if (body.availability) product.availability = body.availability;
    if (body.stockOptionType !== undefined) {
      product.stockOptionType = body.stockOptionType;
    }
    if (body.stockVariants !== undefined) {
      const effectiveType = body.stockOptionType ?? product.stockOptionType ?? 'simple';
      if (effectiveType !== 'simple') {
        const cleaned = body.stockVariants
          .map((v) => ({
            ...(v._id && Types.ObjectId.isValid(v._id) ? { _id: new Types.ObjectId(v._id) } : {}),
            label: sanitizePlainText(v.label, 80),
            color: v.color ? sanitizePlainText(v.color, 60) : undefined,
            quantity: Math.max(0, Math.round(Number(v.quantity) || 0)),
          }))
          .filter((v) => v.label.length > 0);
        product.stockVariants = cleaned as any;
        product.inventoryQuantity = cleaned.reduce((sum, v) => sum + v.quantity, 0);
      } else {
        product.stockVariants = [];
        if (body.inventoryQuantity !== undefined) product.inventoryQuantity = body.inventoryQuantity;
      }
    } else if (body.inventoryQuantity !== undefined) {
      product.inventoryQuantity = body.inventoryQuantity;
    }
    if (body.lowStockThreshold !== undefined) product.lowStockThreshold = body.lowStockThreshold;
    if (body.searchKeywords !== undefined) {
      product.searchKeywords = body.searchKeywords.map((k) => sanitizePlainText(k, 60)).filter(Boolean);
    }
    if (body.seoTitle !== undefined) product.seoTitle = sanitizePlainText(body.seoTitle, 160);
    if (body.seoDescription !== undefined) product.seoDescription = sanitizePlainText(body.seoDescription, 320);
    if (body.isFeatured !== undefined) product.isFeatured = body.isFeatured;
    if (body.isPromoted !== undefined) product.isPromoted = body.isPromoted;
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
    if (body.status) {
      product.status = body.status as typeof product.status;
      if (body.status === 'approved') {
        if (!product.publishedAt) product.publishedAt = new Date();
        if (prevStatus !== 'approved') {
          product.approvedAt = new Date();
          product.approvedBy = new Types.ObjectId(req.auth!.sub);
          if (product.ownershipType === 'vendor') {
            if (!product.expiresAt) product.expiresAt = addTwoMonths(new Date());
            if (product.sellerInfo?.mobile) {
              await SellerContactModel.updateOne(
                { mobile: product.sellerInfo.mobile },
                { $inc: { approvedListings: 1 } }
              );
            }
          }
        }
      }
    }

    await product.save();

    if (body.images) {
      const nextKeys = new Set(body.images.map((img) => img.key || img.url));
      const removed = prevImages.filter((img) => !nextKeys.has(img.key || img.url));
      if (removed.length > 0) {
        await deleteProductImages(removed, String(product._id));
      }
    }

    if (prevQty !== product.inventoryQuantity || prevAvail !== product.availability) {
      await InventoryLogModel.create({
        productId: product._id,
        actorId: req.auth!.sub,
        actorRole: req.auth!.role,
        previousQuantity: prevQty,
        newQuantity: product.inventoryQuantity,
        previousAvailability: prevAvail,
        newAvailability: product.availability,
        reason: 'Updated via admin product editor',
      });
    }

    if (prevStatus !== product.status && product.vendorId) {
      const count = await ProductModel.countDocuments({ vendorId: product.vendorId, status: 'approved' });
      await VendorProfileModel.updateOne({ _id: product.vendorId }, { $set: { approvedProductCount: count } });
    }

    await recordAuditLog({
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'admin_product_updated',
      targetType: 'Product',
      targetId: String(product._id),
      details: { prevStatus, newStatus: product.status },
      req,
    });

    return sendSuccess(res, product, 'Product updated by admin');
  })
);

router.delete(
  '/admin/:id',
  requireAuth,
  requireRole('admin', 'super_admin'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const prodId = String(req.params.id);
    if (!Types.ObjectId.isValid(prodId)) {
      throw new AppError(400, 'Invalid product ID', 'INVALID_ID');
    }
    const product = await ProductModel.findByIdAndDelete(prodId).lean();
    if (!product) throw new AppError(404, 'Product not found', 'NOT_FOUND');

    await Promise.all([
      ProductModerationLogModel.deleteMany({ productId: prodId }),
      InventoryLogModel.deleteMany({ productId: prodId }),
      deleteProductImages(product.images, prodId),
    ]);

    if (product.vendorId) {
      const count = await ProductModel.countDocuments({ vendorId: product.vendorId, status: 'approved' });
      await VendorProfileModel.updateOne({ _id: product.vendorId }, { $set: { approvedProductCount: count } });
    }

    await recordAuditLog({
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'admin_product_deleted',
      targetType: 'Product',
      targetId: prodId,
      details: { title: product.title },
      req,
    });

    return sendSuccess(res, { deleted: true, id: prodId }, 'Product permanently deleted');
  })
);

// Single product lookup by ID for authorized vendor or admin
router.get(
  '/:id',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const productId = String(req.params.id);
    if (!Types.ObjectId.isValid(productId)) {
      throw new AppError(400, 'Invalid product ID', 'INVALID_ID');
    }
    const product = await ProductModel.findById(productId)
      .populate('categoryId', 'name slug')
      .populate('vendorId', 'businessName slug status')
      .lean();
    if (!product) throw new AppError(404, 'Product not found', 'NOT_FOUND');

    if (!isAdminRole(req.auth!.role)) {
      if (product.ownershipType !== 'vendor' || String(product.vendorId?._id || product.vendorId) !== req.auth!.vendorId) {
        throw new AppError(403, 'Access denied', 'FORBIDDEN');
      }
    }

    return sendSuccess(res, product, 'Product retrieved');
  })
);


export default router;
