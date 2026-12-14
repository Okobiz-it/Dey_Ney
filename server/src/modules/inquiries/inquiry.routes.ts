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
import { escapeRegex, isValidBdPhone, normalizeBdPhone, sanitizePlainText } from '../../utils/sanitize';
import { ingestBehaviorEvents } from '../recommendations/recommendation.service';
import { generateOpaqueToken } from '../../utils/crypto';
import { activePublicFilter } from '../products/product.routes';
import { getIO, isAdminOnline } from '../../sockets/chatSocket';
import { sendAdminWebPush } from '../notifications/push.service';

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
  status: z.enum(['new', 'replied', 'closed', 'spam']),
  vendorReply: z.string().max(3000).optional(),
});

const createReportSchema = z.object({
  productId: z.string().min(1),
  reporterName: z.string().min(2).max(120),
  reporterPhone: z.string().refine(isValidBdPhone, 'Please enter a valid Bangladeshi mobile number (e.g. 017XXXXXXXX)'),
  reporterEmail: z.string().email().max(160).optional().or(z.literal('')),
  reportReason: z.string().min(2).max(160),
  details: z.string().min(10).max(3000),
  website: z.string().max(100).optional(),
});

const createContactSchema = z.object({
  customerName: z.string().min(2).max(120),
  customerPhone: z.string().max(30).optional().or(z.literal('')),
  customerEmail: z.string().email().max(160).optional().or(z.literal('')),
  subject: z.string().min(2).max(160),
  message: z.string().min(10).max(3000),
  website: z.string().max(100).optional(),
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

    const product = await ProductModel.findOne({ _id: body.productId, ...activePublicFilter() }).lean();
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

    if (!product.vendorId) {
      getIO()?.to('admin:support').emit('inquiry:new', {
        id: String(inquiry._id),
        entryType: 'inquiry',
        customerName: inquiry.customerName,
        productTitle: product.title,
        message: inquiry.message.slice(0, 140),
        createdAt: inquiry.createdAt,
      });
      if (!isAdminOnline()) {
        void sendAdminWebPush({
          title: 'New Customer Inquiry',
          body: `${inquiry.customerName} · ${product.title}`,
          url: `/admin/inquiries/${String(inquiry._id)}`,
          tag: `inq-${String(inquiry._id)}`,
        });
      }
    }

    return sendSuccess(res, inquiry, 'Inquiry sent successfully', 201);
  })
);

router.post(
  '/report',
  inquiryRateLimiter,
  resolveAnonymousVisitor,
  validateBody(createReportSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof createReportSchema>;

    if (body.website && body.website.trim().length > 0) {
      return sendSuccess(res, { received: true }, 'Report received', 202);
    }

    if (!Types.ObjectId.isValid(body.productId)) {
      throw new AppError(400, 'Invalid product reference', 'INVALID_PRODUCT');
    }

    const product = await ProductModel.findOne({ _id: body.productId, ...activePublicFilter() })
      .populate('vendorId', 'businessName publicContactPhone publicContactEmail whatsapp district')
      .lean();
    if (!product) {
      throw new AppError(404, 'Product not found or unavailable', 'PRODUCT_NOT_FOUND');
    }

    const vendorObj = product.vendorId as unknown as {
      _id?: Types.ObjectId;
      businessName?: string;
      publicContactPhone?: string;
      publicContactEmail?: string;
      whatsapp?: string;
      district?: string;
    } | null;

    const reportedSeller = {
      name: product.sellerInfo?.name || vendorObj?.businessName || 'Community Seller',
      mobile: product.sellerInfo?.mobile || vendorObj?.publicContactPhone || undefined,
      whatsapp: product.sellerInfo?.whatsapp || vendorObj?.whatsapp || product.sellerInfo?.mobile || undefined,
      email: product.sellerInfo?.email || vendorObj?.publicContactEmail || undefined,
      district: product.locationDistrict || vendorObj?.district || undefined,
    };

    const report = await InquiryModel.create({
      entryType: 'report',
      reportReason: sanitizePlainText(body.reportReason, 160),
      reportedSeller,
      productId: product._id,
      productTitleSnapshot: product.title,
      vendorId: vendorObj?._id || null,
      ownershipType: product.ownershipType,
      visitorId: req.visitor!.visitorId,
      customerName: sanitizePlainText(body.reporterName, 120),
      customerPhone: normalizeBdPhone(body.reporterPhone),
      customerEmail: body.reporterEmail || undefined,
      message: sanitizePlainText(body.details, 3000),
      source: 'seller_report',
      status: 'new',
    });

    const admins = await UserModel.find({ role: { $in: ['admin', 'super_admin'] }, status: 'active' })
      .select('_id role')
      .lean();
    if (admins.length > 0) {
      await NotificationModel.insertMany(
        admins.map((a) => ({
          recipientUserId: a._id,
          recipientRole: a.role,
          type: 'seller_report',
          title: 'New Seller Report Submitted',
          message: `${report.customerName} reported "${reportedSeller.name}" on "${product.title}" (${report.reportReason})`,
          link: `/admin/inquiries/${String(report._id)}`,
        }))
      );
    }

    getIO()?.to('admin:support').emit('inquiry:new', {
      id: String(report._id),
      entryType: 'report',
      customerName: report.customerName,
      productTitle: product.title,
      reportReason: report.reportReason,
      message: report.message.slice(0, 140),
      createdAt: report.createdAt,
    });
    if (!isAdminOnline()) {
      void sendAdminWebPush({
        title: 'New Seller Report',
        body: `${report.customerName} · ${report.reportReason || product.title}`,
        url: `/admin/inquiries/${String(report._id)}`,
        tag: `inq-${String(report._id)}`,
      });
    }

    return sendSuccess(
      res,
      { _id: report._id, status: report.status, createdAt: report.createdAt },
      'Seller report submitted to admin',
      201
    );
  })
);

router.post(
  '/contact',
  inquiryRateLimiter,
  resolveAnonymousVisitor,
  validateBody(createContactSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof createContactSchema>;

    if (body.website && body.website.trim().length > 0) {
      return sendSuccess(res, { received: true }, 'Message received', 202);
    }

    const phone = body.customerPhone?.trim();
    const email = body.customerEmail?.trim();
    if (!phone && !email) {
      throw new AppError(400, 'Please provide a phone number or email address', 'CONTACT_REQUIRED');
    }
    if (phone && !isValidBdPhone(phone)) {
      throw new AppError(400, 'Please enter a valid Bangladeshi mobile number (e.g. 017XXXXXXXX)', 'INVALID_PHONE');
    }

    const contactEntry = await InquiryModel.create({
      entryType: 'inquiry',
      productId: null,
      productTitleSnapshot: sanitizePlainText(body.subject, 200),
      vendorId: null,
      ownershipType: 'admin',
      visitorId: req.visitor!.visitorId,
      customerName: sanitizePlainText(body.customerName, 120),
      customerPhone: phone ? normalizeBdPhone(phone) : undefined,
      customerEmail: email || undefined,
      message: sanitizePlainText(body.message, 3000),
      source: 'contact_page',
      status: 'new',
    });

    const admins = await UserModel.find({ role: { $in: ['admin', 'super_admin'] }, status: 'active' })
      .select('_id role')
      .lean();
    if (admins.length > 0) {
      await NotificationModel.insertMany(
        admins.map((a) => ({
          recipientUserId: a._id,
          recipientRole: a.role,
          type: 'contact_inquiry',
          title: 'New Contact Message',
          message: `${contactEntry.customerName}: ${contactEntry.productTitleSnapshot}`,
          link: `/admin/inquiries/${String(contactEntry._id)}`,
        }))
      );
    }

    getIO()?.to('admin:support').emit('inquiry:new', {
      id: String(contactEntry._id),
      entryType: 'inquiry',
      customerName: contactEntry.customerName,
      productTitle: contactEntry.productTitleSnapshot,
      message: contactEntry.message.slice(0, 140),
      createdAt: contactEntry.createdAt,
    });
    if (!isAdminOnline()) {
      void sendAdminWebPush({
        title: 'New Customer Inquiry',
        body: `${contactEntry.customerName} · ${contactEntry.productTitleSnapshot}`,
        url: `/admin/inquiries/${String(contactEntry._id)}`,
        tag: `inq-${String(contactEntry._id)}`,
      });
    }

    return sendSuccess(res, contactEntry, 'Message sent successfully', 201);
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
      // Confidential seller abuse reports are strictly admin-only
      filter.entryType = 'inquiry';
    } else {
      if (typeof req.query.vendorId === 'string' && Types.ObjectId.isValid(req.query.vendorId)) {
        filter.vendorId = new Types.ObjectId(req.query.vendorId);
      }
      if (typeof req.query.entryType === 'string' && ['inquiry', 'report'].includes(req.query.entryType.trim())) {
        filter.entryType = req.query.entryType.trim();
      }
    }

    if (typeof req.query.status === 'string' && req.query.status.trim()) {
      const st = req.query.status.trim();
      if (st === 'unseen') {
        filter.status = 'new';
        filter.seenByAdmin = { $ne: true };
      } else {
        filter.status = st;
      }
    }

    if (typeof req.query.q === 'string' && req.query.q.trim()) {
      const rx = new RegExp(escapeRegex(req.query.q.trim()), 'i');
      filter.$or = [
        { customerName: rx },
        { customerPhone: rx },
        { productTitleSnapshot: rx },
        { reportReason: rx },
        { 'reportedSeller.name': rx },
        { 'reportedSeller.mobile': rx },
      ];
    }

    const [inquiries, total] = await Promise.all([
      InquiryModel.find(filter)
        .populate('productId', 'title slug images price priceType sellerInfo locationDistrict')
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

router.get(
  '/:id',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      throw new AppError(400, 'Invalid inquiry/report ID', 'INVALID_ID');
    }

    const item = await InquiryModel.findById(id)
      .populate('productId', 'title slug images price priceType sellerInfo locationDistrict status')
      .populate('vendorId', 'businessName slug district publicContactPhone publicContactEmail whatsapp')
      .lean();
    if (!item) throw new AppError(404, 'Record not found', 'NOT_FOUND');

    if (!isAdminRole(req.auth!.role)) {
      if (item.entryType === 'report' || String(item.vendorId?._id || item.vendorId) !== req.auth!.vendorId) {
        throw new AppError(403, 'Forbidden', 'FORBIDDEN');
      }
    } else if (!item.seenByAdmin) {
      await InquiryModel.updateOne({ _id: item._id }, { $set: { seenByAdmin: true } });
      item.seenByAdmin = true;
      getIO()?.to('admin:support').emit('admin:counts_changed');
    }

    return sendSuccess(res, item, 'Inquiry/report retrieved');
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
      if (inquiry.entryType === 'report') {
        throw new AppError(403, 'Seller reports can only be managed by administrators', 'FORBIDDEN');
      }
      if (String(inquiry.vendorId) !== req.auth!.vendorId) {
        throw new AppError(403, 'Cannot manage inquiries belonging to another vendor', 'FORBIDDEN');
      }
    }

    inquiry.status = body.status;
    if (isAdminRole(req.auth!.role)) {
      inquiry.seenByAdmin = true;
    }
    if (body.status === 'new') {
      inquiry.repliedAt = undefined;
      inquiry.repliedBy = undefined;
      if (body.vendorReply !== undefined) {
        inquiry.vendorReply = sanitizePlainText(body.vendorReply, 3000);
      }
    } else if (body.vendorReply !== undefined) {
      inquiry.vendorReply = sanitizePlainText(body.vendorReply, 3000);
      inquiry.repliedAt = new Date();
      inquiry.repliedBy = new Types.ObjectId(req.auth!.sub);
    } else {
      inquiry.repliedAt = new Date();
      inquiry.repliedBy = new Types.ObjectId(req.auth!.sub);
    }
    await inquiry.save();

    if (isAdminRole(req.auth!.role)) {
      getIO()?.to('admin:support').emit('admin:counts_changed');
    }

    return sendSuccess(res, inquiry, 'Inquiry updated');
  })
);

export default router;
