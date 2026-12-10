import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { addTwoMonths, ProductModel } from '../../database/models/Product';
import { SellerContactModel } from '../../database/models/SellerContact';
import { VendorProfileModel } from '../../database/models/VendorProfile';
import { ProductModerationLogModel } from '../../database/models/ModerationLog';
import { NotificationModel } from '../../database/models/Notification';
import { asyncHandler, validateBody } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest, requireAuth, requireRole } from '../../middleware/authMiddleware';
import { AppError, parsePagination, sendSuccess } from '../../utils/apiResponse';
import { escapeRegex, sanitizePlainText } from '../../utils/sanitize';
import { recordAuditLog } from '../../services/auditService';
import { deleteProductImages } from '../uploads/storageAdapter';

const router = Router();

const moderationDecisionSchema = z.object({
  decision: z.enum(['approve', 'reject', 'suspend']),
  reason: z.string().max(1000).optional(),
  approveRevision: z.boolean().optional(),
});

// Admin: Moderation queue (pending_review + approved listings with pendingRevision)
router.get(
  '/queue',
  requireAuth,
  requireRole('admin', 'super_admin', 'support_staff'),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 20, 100);
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const baseCondition = {
      $or: [{ status: 'pending_review' }, { status: 'approved', hasPendingRevision: true }],
    };

    const filter: Record<string, unknown> = q
      ? {
          $and: [
            baseCondition,
            {
              $or: [
                { title: new RegExp(escapeRegex(q), 'i') },
                { 'sellerInfo.name': new RegExp(escapeRegex(q), 'i') },
                { 'sellerInfo.mobile': new RegExp(escapeRegex(q), 'i') },
                { locationDistrict: new RegExp(escapeRegex(q), 'i') },
              ],
            },
          ],
        }
      : baseCondition;

    const [items, total] = await Promise.all([
      ProductModel.find(filter)
        .populate('categoryId', 'name slug')
        .populate('vendorId', 'businessName slug district status')
        .sort({ updatedAt: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      ProductModel.countDocuments(filter),
    ]);

    return sendSuccess(res, items, 'Moderation queue retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  })
);

router.get(
  '/logs/:productId',
  requireAuth,
  requireRole('admin', 'super_admin', 'support_staff'),
  asyncHandler(async (req, res) => {
    const logs = await ProductModerationLogModel.find({ productId: req.params.productId })
      .populate('actorId', 'name email role')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    return sendSuccess(res, logs, 'Moderation logs retrieved');
  })
);

router.get(
  '/:productId',
  requireAuth,
  requireRole('admin', 'super_admin', 'support_staff'),
  asyncHandler(async (req, res) => {
    const prodId = String(req.params.productId);
    if (!Types.ObjectId.isValid(prodId)) {
      throw new AppError(400, 'Invalid product ID', 'INVALID_ID');
    }
    const [product, logs] = await Promise.all([
      ProductModel.findById(prodId)
        .populate('categoryId', 'name nameBn slug')
        .populate('subcategoryId', 'name nameBn slug')
        .populate('vendorId', 'businessName slug district')
        .lean(),
      ProductModerationLogModel.find({ productId: prodId })
        .populate('actorId', 'name email role')
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
    ]);
    if (!product) throw new AppError(404, 'Product not found', 'NOT_FOUND');
    return sendSuccess(res, { product, logs }, 'Moderation product details retrieved');
  })
);

router.post(
  '/:productId/decision',
  requireAuth,
  requireRole('admin', 'super_admin'),
  validateBody(moderationDecisionSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { decision, reason, approveRevision } = req.body as z.infer<typeof moderationDecisionSchema>;
    const product = await ProductModel.findById(req.params.productId);
    if (!product) throw new AppError(404, 'Product not found', 'NOT_FOUND');

    if ((decision === 'reject' || decision === 'suspend') && (!reason || reason.trim().length < 5)) {
      throw new AppError(400, 'Please provide a clear reason for rejection or suspension', 'REASON_REQUIRED');
    }

    const prevStatus = product.status;
    let logAction:
      | 'approved'
      | 'rejected'
      | 'revision_approved'
      | 'revision_rejected'
      | 'suspended' = 'approved';

    let replacedImages: typeof product.images = [];

    if (approveRevision && product.hasPendingRevision && product.pendingRevision && decision !== 'suspend') {
      if (decision === 'approve') {
        const rev = product.pendingRevision;
        const prevImages = Array.isArray(product.images) ? [...product.images] : [];
        product.title = rev.title;
        product.titleBn = rev.titleBn;
        product.shortDescription = rev.shortDescription;
        product.description = rev.description;
        product.categoryId = rev.categoryId;
        product.subcategoryId = rev.subcategoryId ?? null;
        product.priceType = rev.priceType;
        product.price = rev.price ?? null;
        if (rev.listingType) product.listingType = rev.listingType;
        if (rev.condition) product.condition = rev.condition;
        if (rev.discountType) product.discountType = rev.discountType;
        if (rev.discountValue !== undefined) product.discountValue = rev.discountValue;
        if (rev.discountPercent !== undefined) product.discountPercent = rev.discountPercent;
        if (rev.deliveryAvailable !== undefined) product.deliveryAvailable = rev.deliveryAvailable;
        if (rev.hasWarranty !== undefined) product.hasWarranty = rev.hasWarranty;
        if (rev.warrantyDays !== undefined) product.warrantyDays = rev.warrantyDays;
        if (rev.locationDivision !== undefined) product.locationDivision = rev.locationDivision;
        if (rev.locationDistrict !== undefined) product.locationDistrict = rev.locationDistrict;
        if (rev.streetAddress !== undefined) product.streetAddress = rev.streetAddress;
        product.specifications = new Map(Object.entries(rev.specifications || {}));
        product.images = rev.images;
        product.searchKeywords = rev.searchKeywords;
        product.seoTitle = rev.seoTitle;
        product.seoDescription = rev.seoDescription;
        product.pendingRevision = null;
        product.hasPendingRevision = false;
        product.approvedBy = new Types.ObjectId(req.auth!.sub);
        product.approvedAt = new Date();
        logAction = 'revision_approved';

        const nextKeys = new Set((rev.images || []).map((img) => img.key || img.url));
        replacedImages = prevImages.filter((img) => !nextKeys.has(img.key || img.url));
      } else if (decision === 'reject') {
        const revImages = Array.isArray(product.pendingRevision.images) ? product.pendingRevision.images : [];
        const liveKeys = new Set((product.images || []).map((img) => img.key || img.url));
        replacedImages = revImages.filter((img) => !liveKeys.has(img.key || img.url));
        product.pendingRevision = null;
        product.hasPendingRevision = false;
        product.rejectionReason = sanitizePlainText(reason || '', 1000);
        logAction = 'revision_rejected';
      }
    } else {
      if (decision === 'approve') {
        if (product.vendorId) {
          const vendor = await VendorProfileModel.findById(product.vendorId).select('status').lean();
          if (!vendor || vendor.status !== 'active') {
            throw new AppError(400, 'Cannot approve product belonging to an inactive or suspended vendor', 'VENDOR_INACTIVE');
          }
        }
        product.status = 'approved';
        product.rejectionReason = undefined;
        product.approvedBy = new Types.ObjectId(req.auth!.sub);
        product.approvedAt = new Date();
        if (!product.publishedAt) product.publishedAt = new Date();
        // Public seller listings automatically expire 2 months after approval
        if (product.ownershipType === 'vendor') {
          product.expiresAt = addTwoMonths(new Date());
          if (prevStatus !== 'approved' && product.sellerInfo?.mobile) {
            await SellerContactModel.updateOne(
              { mobile: product.sellerInfo.mobile },
              { $inc: { approvedListings: 1 } }
            );
          }
        }
        logAction = 'approved';
      } else if (decision === 'reject') {
        product.status = 'rejected';
        product.rejectionReason = sanitizePlainText(reason || '', 1000);
        logAction = 'rejected';
      } else if (decision === 'suspend') {
        product.status = 'suspended';
        product.pendingRevision = null;
        product.hasPendingRevision = false;
        product.rejectionReason = sanitizePlainText(reason || '', 1000);
        logAction = 'suspended';
      }
    }

    await product.save();
    if (replacedImages.length > 0) {
      await deleteProductImages(replacedImages, String(product._id));
    }

    // Update vendor approved product count
    if (product.vendorId) {
      const approvedCount = await ProductModel.countDocuments({
        vendorId: product.vendorId,
        status: 'approved',
      });
      const vendor = await VendorProfileModel.findByIdAndUpdate(
        product.vendorId,
        { $set: { approvedProductCount: approvedCount } },
        { new: true }
      ).lean();

      if (vendor) {
        await NotificationModel.create({
          recipientUserId: vendor.userId,
          recipientRole: 'vendor',
          type: `product_${logAction}`,
          title: `Listing ${decision === 'approve' ? 'Approved' : decision === 'reject' ? 'Rejected' : 'Suspended'}`,
          message:
            decision === 'approve'
              ? `Your product "${product.title}" is now approved and live on DeyNey.`
              : `Your product "${product.title}" was ${decision}ed: ${product.rejectionReason}`,
          link: `/vendor/products/${product._id}/edit`,
        });
      }
    }

    await ProductModerationLogModel.create({
      productId: product._id,
      vendorId: product.vendorId,
      action: logAction,
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      reason: reason ? sanitizePlainText(reason, 1000) : undefined,
      previousStatus: prevStatus,
      newStatus: product.status,
    });

    await recordAuditLog({
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: `product_${logAction}`,
      targetType: 'Product',
      targetId: String(product._id),
      details: { prevStatus, newStatus: product.status, reason },
      req,
    });

    return sendSuccess(res, product, `Moderation decision (${logAction}) applied`);
  })
);

export default router;
