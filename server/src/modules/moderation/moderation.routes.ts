import { Request, Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { addTwoMonths, ProductModel } from '../../database/models/Product';
import { SellerContactModel } from '../../database/models/SellerContact';
import { VendorProfileModel } from '../../database/models/VendorProfile';
import { ProductModerationLogModel } from '../../database/models/ModerationLog';
import { InventoryLogModel } from '../../database/models/InventoryLog';
import { NotificationModel } from '../../database/models/Notification';
import { asyncHandler, validateBody } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest, requireAuth, requireRole } from '../../middleware/authMiddleware';
import { AppError, parsePagination, sendSuccess } from '../../utils/apiResponse';
import { escapeRegex, sanitizePlainText } from '../../utils/sanitize';
import { recordAuditLog } from '../../services/auditService';
import { deleteProductImages } from '../uploads/storageAdapter';
import { getIO } from '../../sockets/chatSocket';

const router = Router();

const moderationDecisionSchema = z.object({
  decision: z.enum(['approve', 'reject', 'suspend']),
  reason: z.string().max(1000).optional(),
  approveRevision: z.boolean().optional(),
  approveRenewal: z.boolean().optional(),
});

const bulkDecisionSchema = z.object({
  decision: z.enum(['approve', 'reject']),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        approveRevision: z.boolean().optional(),
        approveRenewal: z.boolean().optional(),
      })
    )
    .min(1)
    .max(100),
});

async function applyModerationDecision(params: {
  productId: string;
  decision: 'approve' | 'reject' | 'suspend';
  reason?: string;
  approveRevision?: boolean;
  approveRenewal?: boolean;
  actorId: string;
  actorRole: string;
  req: Request;
}) {
  const { productId, decision, reason, approveRevision, approveRenewal, actorId, actorRole, req } = params;
  const product = await ProductModel.findById(productId);
  if (!product) throw new AppError(404, 'Product not found', 'NOT_FOUND');

  const prevStatus = product.status;
  const cleanReason = reason ? sanitizePlainText(reason, 1000) : '';
  const isRenewalDecision = Boolean(
    product.status === 'approved' &&
      product.pendingRenewal &&
      (approveRenewal || !approveRevision) &&
      decision !== 'suspend'
  );

  // Rejecting a newly submitted listing permanently deletes it from MongoDB and Cloudinary
  if (
    decision === 'reject' &&
    !isRenewalDecision &&
    !(approveRevision && product.hasPendingRevision && product.pendingRevision)
  ) {
    const allImages = [
      ...(Array.isArray(product.images) ? product.images : []),
      ...(Array.isArray(product.pendingRevision?.images) ? product.pendingRevision.images : []),
    ];

    await Promise.all([
      deleteProductImages(allImages, String(product._id)),
      ProductModel.findByIdAndDelete(product._id),
      ProductModerationLogModel.deleteMany({ productId: product._id }),
      InventoryLogModel.deleteMany({ productId: product._id }),
    ]);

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
          type: 'product_rejected',
          title: 'Listing Rejected',
          message: `Your product "${product.title}" was rejected and removed.`,
          link: '/vendor/products',
        });
      }
    }

    await recordAuditLog({
      actorId,
      actorRole,
      action: 'product_rejected_deleted',
      targetType: 'Product',
      targetId: String(product._id),
      details: { title: product.title, prevStatus, reason: cleanReason || undefined },
      req,
    });

    getIO()?.to('admin:support').emit('admin:counts_changed');

    return {
      deleted: true,
      id: String(product._id),
      logAction: 'rejected' as const,
      result: { deleted: true, _id: String(product._id), status: 'deleted' },
    };
  }

  let logAction:
    | 'approved'
    | 'rejected'
    | 'revision_approved'
    | 'revision_rejected'
    | 'renewal_approved'
    | 'renewal_rejected'
    | 'suspended' = 'approved';

  let replacedImages: typeof product.images = [];

  if (isRenewalDecision) {
    if (decision === 'approve') {
      product.expiresAt = addTwoMonths(new Date());
      product.pendingRenewal = false;
      product.renewalRequestedAt = null;
      product.approvedBy = new Types.ObjectId(actorId);
      product.approvedAt = new Date();
      logAction = 'renewal_approved';
    } else {
      // Declining a renewal leaves the current approved listing active until its original 2-month expiry
      product.pendingRenewal = false;
      product.renewalRequestedAt = null;
      logAction = 'renewal_rejected';
    }
  } else if (approveRevision && product.hasPendingRevision && product.pendingRevision && decision !== 'suspend') {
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
      product.approvedBy = new Types.ObjectId(actorId);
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
      product.rejectionReason = cleanReason || undefined;
      logAction = 'revision_rejected';
    }
  } else {
    if (decision === 'approve') {
      if (product.vendorId) {
        const vendor = await VendorProfileModel.findById(product.vendorId).select('status').lean();
        if (!vendor || vendor.status !== 'active') {
          throw new AppError(
            400,
            'Cannot approve product belonging to an inactive or suspended vendor',
            'VENDOR_INACTIVE'
          );
        }
      }
      product.status = 'approved';
      product.rejectionReason = undefined;
      product.approvedBy = new Types.ObjectId(actorId);
      product.approvedAt = new Date();
      if (!product.publishedAt) product.publishedAt = new Date();
      if (product.ownershipType === 'vendor') {
        product.expiresAt = addTwoMonths(new Date());
        if (prevStatus !== 'approved' && product.sellerInfo?.mobile) {
          await SellerContactModel.findOneAndUpdate(
            { mobile: product.sellerInfo.mobile },
            {
              $set: {
                ...(product.sellerInfo.name ? { name: product.sellerInfo.name } : {}),
                ...(product.sellerInfo.whatsapp ? { whatsapp: product.sellerInfo.whatsapp } : {}),
                ...(product.sellerInfo.email ? { email: product.sellerInfo.email } : {}),
                ...(product.sellerInfo.messenger ? { messenger: product.sellerInfo.messenger } : {}),
                ...(product.locationDistrict ? { district: product.locationDistrict } : {}),
                lastListingTitle: product.title,
              },
              $inc: { approvedListings: 1 },
            },
            { upsert: true }
          );
        }
      }
      logAction = 'approved';
    } else if (decision === 'suspend') {
      product.status = 'suspended';
      product.pendingRevision = null;
      product.hasPendingRevision = false;
      product.rejectionReason = cleanReason || undefined;
      logAction = 'suspended';
    }
  }

  product.seenByAdmin = true;
  await product.save();
  if (replacedImages.length > 0) {
    await deleteProductImages(replacedImages, String(product._id));
  }
  getIO()?.to('admin:support').emit('admin:counts_changed');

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
            : `Your product "${product.title}" was ${decision}ed${cleanReason ? `: ${cleanReason}` : '.'}`,
        link: `/vendor/products/${product._id}/edit`,
      });
    }
  }

  await ProductModerationLogModel.create({
    productId: product._id,
    vendorId: product.vendorId,
    action: logAction,
    actorId,
    actorRole,
    reason: cleanReason || undefined,
    previousStatus: prevStatus,
    newStatus: product.status,
  });

  await recordAuditLog({
    actorId,
    actorRole,
    action: `product_${logAction}`,
    targetType: 'Product',
    targetId: String(product._id),
    details: { prevStatus, newStatus: product.status, reason: cleanReason || undefined },
    req,
  });

  return {
    deleted: false,
    id: String(product._id),
    logAction,
    result: product,
  };
}

// Admin: Moderation queue (pending_review + approved listings with pendingRevision)
router.get(
  '/queue',
  requireAuth,
  requireRole('admin', 'super_admin', 'support_staff'),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 20, 100);
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const baseCondition = {
      $or: [
        { status: 'pending_review' },
        { status: 'approved', hasPendingRevision: true },
        { status: 'approved', pendingRenewal: true },
      ],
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

router.post(
  '/bulk-decision',
  requireAuth,
  requireRole('admin', 'super_admin'),
  validateBody(bulkDecisionSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { decision, items } = req.body as z.infer<typeof bulkDecisionSchema>;
    let processed = 0;
    const failed: { productId: string; error: string }[] = [];

    for (const item of items) {
      try {
        await applyModerationDecision({
          productId: item.productId,
          decision,
          approveRevision: item.approveRevision,
          approveRenewal: item.approveRenewal,
          actorId: req.auth!.sub,
          actorRole: req.auth!.role,
          req,
        });
        processed += 1;
      } catch (err) {
        failed.push({
          productId: item.productId,
          error: (err as Error).message || 'Failed',
        });
      }
    }

    return sendSuccess(
      res,
      { processed, failed, decision },
      `Bulk ${decision} completed (${processed}/${items.length})`
    );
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
    if (!product.seenByAdmin) {
      await ProductModel.updateOne({ _id: product._id }, { $set: { seenByAdmin: true } });
      product.seenByAdmin = true;
      getIO()?.to('admin:support').emit('admin:counts_changed');
    }
    return sendSuccess(res, { product, logs }, 'Moderation product details retrieved');
  })
);

router.post(
  '/:productId/decision',
  requireAuth,
  requireRole('admin', 'super_admin'),
  validateBody(moderationDecisionSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { decision, reason, approveRevision, approveRenewal } = req.body as z.infer<typeof moderationDecisionSchema>;
    const outcome = await applyModerationDecision({
      productId: String(req.params.productId),
      decision,
      reason,
      approveRevision,
      approveRenewal,
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      req,
    });

    return sendSuccess(res, outcome.result, `Moderation decision (${outcome.logAction}) applied`);
  })
);

export default router;
