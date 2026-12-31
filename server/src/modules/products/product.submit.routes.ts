import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { Types } from 'mongoose';
import { ProductModel } from '../../database/models/Product';
import { CategoryModel } from '../../database/models/Category';
import { ProductModerationLogModel } from '../../database/models/ModerationLog';
import { NotificationModel } from '../../database/models/Notification';
import { UserModel } from '../../database/models/User';
import { SellerContactModel } from '../../database/models/SellerContact';
import { asyncHandler, validateBody } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest } from '../../middleware/authMiddleware';
import { resolveAnonymousVisitor } from '../../middleware/visitorMiddleware';
import {
  publicSubmitIpRateLimiter,
  publicSubmitRateLimiter,
} from '../../middleware/securityMiddleware';
import { AppError, sendSuccess } from '../../utils/apiResponse';
import { isValidBdPhone, normalizeBdPhone, sanitizePlainText, sanitizeRichHtml } from '../../utils/sanitize';
import { getIO } from '../../sockets/chatSocket';
import { getDivisionForDistrict } from '../../utils/bdLocations';
import {
  assertOwnedProductImages,
  generateUniqueProductCode,
  generateUniqueProductSlug,
  normalizePricingAndDiscount,
  publicSubmitSchema,
  sanitizeSpecs,
} from './product.helpers';

const router = Router();

// ==========================================
// PUBLIC NO-ACCOUNT SELLER SUBMISSION (FACEBOOK MARKETPLACE STYLE)
// ==========================================

router.post(
  '/public-submit',
  publicSubmitIpRateLimiter,
  publicSubmitRateLimiter,
  resolveAnonymousVisitor,
  validateBody(publicSubmitSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof publicSubmitSchema>;
    if (body.website && body.website.trim().length > 0) {
      return sendSuccess(res, { received: true }, 'Your product listing was submitted.', 202);
    }

    if (!Types.ObjectId.isValid(body.categoryId)) {
      throw new AppError(400, 'Please select a valid category', 'INVALID_CATEGORY');
    }
    const catExists = await CategoryModel.exists({ _id: body.categoryId, isActive: true });
    if (!catExists) {
      throw new AppError(400, 'Selected category not found or inactive', 'INVALID_CATEGORY');
    }

    const visitorSlug = req.visitor?.visitorId?.slice(0, 12) || 'guest';
    assertOwnedProductImages(body.images, [`public-${visitorSlug}`]);

    if (
      body.listingType !== 'donate' &&
      body.priceType !== 'on_request' &&
      (body.price === undefined || body.price === null)
    ) {
      throw new AppError(400, 'Price is required unless listing as Give for Free or Price on Request', 'PRICE_REQUIRED');
    }

    const pricing = normalizePricingAndDiscount({
      listingType: body.listingType,
      priceType: body.priceType,
      price: body.price,
      discountType: body.discountType,
      discountValue: body.discountValue,
      discountPercent: body.discountPercent,
    });

    const cleanDesc = sanitizeRichHtml(body.description, 25000);
    const shortDesc = body.shortDescription?.trim()
      ? sanitizePlainText(body.shortDescription, 400)
      : '';

    const slug = await generateUniqueProductSlug(body.title);
    const productCode = await generateUniqueProductCode();
    const managePasswordHash = await bcrypt.hash(body.managePassword, 10);
    const normalizedWhatsapp = isValidBdPhone(body.sellerWhatsapp)
      ? normalizeBdPhone(body.sellerWhatsapp)
      : sanitizePlainText(body.sellerWhatsapp, 40);

    const product = await ProductModel.create({
      title: sanitizePlainText(body.title, 200),
      titleBn: body.titleBn ? sanitizePlainText(body.titleBn, 220) : undefined,
      slug,
      productCode,
      managePasswordHash,
      shortDescription: shortDesc,
      description: cleanDesc,
      categoryId: body.categoryId,
      subcategoryId: body.subcategoryId && Types.ObjectId.isValid(body.subcategoryId) ? body.subcategoryId : null,
      vendorId: null,
      ownershipType: 'vendor',
      condition: body.condition,
      listingType: pricing.listingType,
      discountType: pricing.discountType,
      discountValue: pricing.discountValue,
      discountPercent: pricing.discountPercent,
      priceType: pricing.priceType,
      price: pricing.price,
      currency: 'BDT',
      specifications: sanitizeSpecs(body.specifications),
      searchKeywords: Array.isArray(body.searchKeywords)
        ? body.searchKeywords.map((k) => sanitizePlainText(k, 60)).filter(Boolean)
        : [],
      images: body.images,
      availability: body.availability || 'in_stock',
      inventoryQuantity: body.inventoryQuantity ?? 1,
      deliveryAvailable: body.deliveryAvailable,
      hasWarranty: Boolean(body.hasWarranty),
      warrantyDays: body.hasWarranty ? body.warrantyDays ?? null : null,
      locationDivision: sanitizePlainText(
        body.locationDivision || getDivisionForDistrict(body.locationDistrict),
        80
      ),
      locationDistrict: sanitizePlainText(body.locationDistrict, 80),
      streetAddress: body.streetAddress ? sanitizePlainText(body.streetAddress, 300) : undefined,
      sellerInfo: {
        name: sanitizePlainText(body.sellerName, 120),
        mobile: normalizeBdPhone(body.sellerMobile),
        email: body.sellerEmail ? sanitizePlainText(body.sellerEmail, 140) : undefined,
        whatsapp: normalizedWhatsapp,
        messenger: body.sellerMessenger ? sanitizePlainText(body.sellerMessenger, 200) : undefined,
      },
      submittedByVisitorId: req.visitor?.visitorId || null,
      seenByAdmin: false,
      status: 'pending_review',
    });

    getIO()?.to('admin:support').emit('approval:new', {
      id: String(product._id),
      title: product.title,
    });
    getIO()?.to('admin:support').emit('admin:counts_changed');

    const normalizedMobile = normalizeBdPhone(body.sellerMobile);
    // Do not overwrite an existing verified seller contact before admin moderation approval
    await SellerContactModel.findOneAndUpdate(
      { mobile: normalizedMobile },
      {
        $setOnInsert: {
          mobile: normalizedMobile,
          name: sanitizePlainText(body.sellerName, 120),
          whatsapp: normalizedWhatsapp,
          ...(body.sellerEmail ? { email: sanitizePlainText(body.sellerEmail, 140) } : {}),
          ...(body.sellerMessenger ? { messenger: sanitizePlainText(body.sellerMessenger, 200) } : {}),
          district: sanitizePlainText(body.locationDistrict, 80),
          lastListingTitle: product.title,
        },
        $set: {
          lastSubmittedAt: new Date(),
        },
        $inc: { totalListings: 1 },
      },
      { upsert: true, new: true }
    );

    await ProductModerationLogModel.create({
      productId: product._id,
      vendorId: null,
      action: 'submitted',
      actorId: new Types.ObjectId(),
      actorRole: 'visitor',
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
          title: 'New Seller Listing for Review',
          message: `"${product.title}" was submitted by ${body.sellerName} and awaits admin approval.`,
          link: `/admin/approvals/${product._id}`,
        }))
      );
    }

    const safeProduct = product.toObject() as unknown as Record<string, unknown>;
    delete safeProduct.managePasswordHash;

    return sendSuccess(
      res,
      { ...safeProduct, productCode },
      'Your product listing was submitted and is awaiting admin review.',
      201
    );
  })
);


export default router;
