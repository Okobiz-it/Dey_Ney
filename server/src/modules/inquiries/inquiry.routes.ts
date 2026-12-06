import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { InquiryModel } from '../../database/models/Inquiry';
import { ProductModel } from '../../database/models/Product';
import { VendorProfileModel } from '../../database/models/VendorProfile';
import { NotificationModel } from '../../database/models/Notification';
import { UserModel } from '../../database/models/User';
import { asyncHandler, validateBody } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest, isAdminRole, requireAuth } from '../../middleware/authMiddleware';
import { resolveAnonymousVisitor } from '../../middleware/visitorMiddleware';
import { inquiryRateLimiter } from '../../middleware/securityMiddleware';
import { AppError, parsePagination, sendSuccess } from '../../utils/apiResponse';
import { isValidBdPhone, normalizeBdPhone, sanitizePlainText } from '../../utils/sanitize';
import { ingestBehaviorEvents } from '../recommendations/recommendation.service';
import { generateOpaqueToken } from '../../utils/crypto';

const router = Router();

const createInquirySchema = z.object({
  productId: z.string().min(1),
  customerName: z.string().min(2).max(120),
  customerPhone: z.string().max(30).optional(),
  customerEmail: z.string().email().max(160).optional().or(z.literal('')),
  message: z.string().min(5).max(3000),
  source: z.enum(['product_page', 'offline_chat_fallback']).default('product_page'),
  website: z.string().max(100).optional(), // honeypot anti-spam field
});

const replyInquirySchema = z.object({
  status: z.enum(['replied', 'closed', 'spam']),
  vendorReply: z.string().max(3000).optional(),
});

router.post(
  '/',
  inquiryRateLimiter,
  resolveAnonymousVisitor,
  validateBody(createInquirySchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof createInquirySchema>;

    // Honeypot check: bots filling hidden field get silent 202 without polluting vendor inbox
    if (body.website && body.website.trim().length > 0) {
      return sendSuccess(res, { received: true }, 'Inquiry received', 202);
    }

    if (!body.customerPhone && !body.customerEmail) {
      throw new AppError(
        400,
        'Please provide a phone number or email address so the seller can reach you',
        'CONTACT_REQUIRED'
      );
    }

    if (body.customerPhone && !isValidBdPhone(body.customerPhone)) {
      throw new AppError(
        400,
        'Please enter a valid Bangladeshi mobile number (e.g. 017XXXXXXXX)',
        'INVALID_PHONE'
      );
    }

    if (!Types.ObjectId.isValid(body.productId)) {
      throw new AppError(400, 'Invalid product reference', 'INVALID_PRODUCT');
    }

    const product = await ProductModel.findOne({ _id: body.productId, status: 'approved' }).lean();
    if (!product) {
      throw new AppError(404, 'Product not found or unavailable', 'PRODUCT_NOT_FOUND');
    }

    const inquiry = await InquiryModel.create({
      productId: product._id,
      productTitleSnapshot: product.title,
      vendorId: product.vendorId || null,
      ownershipType: product.ownershipType,
      visitorId: req.visitor!.visitorId,
      customerName: sanitizePlainText(body.customerName, 120),
      customerPhone: body.customerPhone ? normalizeBdPhone(body.customerPhone) : undefined,
      customerEmail: body.customerEmail || undefined,
      message: sanitizePlainText(body.message, 3000),
      source: body.source,
      status: 'new',
    });

    await ProductModel.updateOne(
      { _id: product._id },
      { $inc: { inquiryCount: 1, popularityScore: 3 } }
    );

    if (product.vendorId) {
      const vendor = await VendorProfileModel.findByIdAndUpdate(
        product.vendorId,
        { $inc: { inquiryCount: 1 } },
        { new: true }
      ).lean();
      if (vendor) {
        await NotificationModel.create({
          recipientUserId: vendor.userId,
          recipientRole: 'vendor',
          type: 'new_inquiry',
          title: 'New Customer Inquiry',
          message: `${inquiry.customerName} inquired about "${product.title}"`,
          link: '/vendor/inquiries',
        });
      }
    } else {
      const admins = await UserModel.find({ role: { $in: ['admin', 'super_admin'] }, status: 'active' })
        .select('_id role')
        .lean();
      if (admins.length > 0) {
        await NotificationModel.insertMany(
          admins.map((a) => ({
            recipientUserId: a._id,
            recipientRole: a.role,
            type: 'new_inquiry',
            title: 'New Marketplace Product Inquiry',
            message: `${inquiry.customerName} inquired about "${product.title}"`,
            link: '/admin/inquiries',
          }))
        );
      }
    }

    // Record high-intent behavioral signal
    await ingestBehaviorEvents({
      visitorId: req.visitor!.visitorId,
      trackingOptOut: req.visitor!.trackingOptOut,
      events: [
        {
          eventId: `inq-${generateOpaqueToken(8)}`,
          sessionId: req.visitor!.visitorId.slice(0, 16),
          eventType: 'inquiry_submitted',
          productId: String(product._id),
          categoryId: String(product.categoryId),
          vendorId: product.vendorId ? String(product.vendorId) : undefined,
          sourceSection: body.source,
        },
      ],
    });

    return sendSuccess(res, inquiry, 'Inquiry sent successfully', 201);
  })
);

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 20, 100);
    const filter: Record<string, unknown> = {};

    if (!isAdminRole(req.auth!.role)) {
      filter.vendorId = new Types.ObjectId(req.auth!.vendorId!);
    } else if (typeof req.query.vendorId === 'string' && Types.ObjectId.isValid(req.query.vendorId)) {
      filter.vendorId = new Types.ObjectId(req.query.vendorId);
    }

    if (typeof req.query.status === 'string' && req.query.status.trim()) {
      filter.status = req.query.status.trim();
    }

    const [inquiries, total] = await Promise.all([
      InquiryModel.find(filter)
        .populate('productId', 'title slug images price priceType')
        .populate('vendorId', 'businessName slug')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      InquiryModel.countDocuments(filter),
    ]);

    return sendSuccess(res, inquiries, 'Inquiries retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  })
);

router.patch(
  '/:id/reply',
  requireAuth,
  validateBody(replyInquirySchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof replyInquirySchema>;
    const inquiry = await InquiryModel.findById(req.params.id);
    if (!inquiry) throw new AppError(404, 'Inquiry not found', 'NOT_FOUND');

    if (!isAdminRole(req.auth!.role)) {
      if (req.auth!.vendorStatus !== 'active') {
        throw new AppError(403, 'Active vendor account required', 'VENDOR_PENDING_APPROVAL');
      }
      if (String(inquiry.vendorId) !== req.auth!.vendorId) {
        throw new AppError(403, 'Cannot manage inquiries belonging to another vendor', 'FORBIDDEN');
      }
    }

    inquiry.status = body.status;
    if (body.vendorReply !== undefined) {
      inquiry.vendorReply = sanitizePlainText(body.vendorReply, 3000);
      inquiry.repliedAt = new Date();
      inquiry.repliedBy = new Types.ObjectId(req.auth!.sub);
    }
    await inquiry.save();

    return sendSuccess(res, inquiry, 'Inquiry updated');
  })
);

export default router;
