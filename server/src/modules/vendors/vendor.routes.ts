import { Router } from 'express';
import { z } from 'zod';
import { VendorProfileModel } from '../../database/models/VendorProfile';
import { ProductModel } from '../../database/models/Product';
import { UserModel } from '../../database/models/User';
import { NotificationModel } from '../../database/models/Notification';
import { asyncHandler, validateBody } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest, requireAuth, requireRole } from '../../middleware/authMiddleware';
import { AppError, parsePagination, sendSuccess } from '../../utils/apiResponse';
import { escapeRegex, isSafeUrl, isValidBdPhone, normalizeBdPhone, sanitizePlainText } from '../../utils/sanitize';
import { recordAuditLog } from '../../services/auditService';
import { activePublicFilter, PUBLIC_PRODUCT_PROJECTION } from '../products/product.helpers';

const router = Router();

const updateVendorProfileSchema = z.object({
  businessName: z.string().min(2).max(150).optional(),
  contactPerson: z.string().min(2).max(120).optional(),
  phone: z.string().refine(isValidBdPhone, 'Invalid Bangladeshi mobile number').optional(),
  district: z.string().min(2).max(80).optional(),
  area: z.string().max(120).optional(),
  address: z.string().max(300).optional(),
  description: z.string().max(2000).optional(),
  logoUrl: z
    .string()
    .max(500)
    .refine((v) => !v || isSafeUrl(v), 'Invalid logo URL')
    .optional(),
  publicContactPhone: z.string().refine((v) => !v || isValidBdPhone(v), 'Invalid public phone').optional(),
  publicContactEmail: z.string().email().max(160).optional().or(z.literal('')),
  whatsapp: z.string().max(30).optional(),
  businessHours: z.string().max(150).optional(),
  showPublicContact: z.boolean().optional(),
});

const adminVendorStatusSchema = z.object({
  status: z.enum(['active', 'suspended', 'rejected', 'pending']),
  reason: z.string().max(500).optional(),
  isPopular: z.boolean().optional(),
});

// Public: popular & active vendors
router.get(
  '/public',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 12, 50);
    const filter: Record<string, unknown> = { status: 'active' };
    if (req.query.popular === 'true') {
      filter.isPopular = true;
    }
    if (typeof req.query.district === 'string' && req.query.district.trim()) {
      filter.district = sanitizePlainText(req.query.district, 80);
    }
    if (typeof req.query.q === 'string' && req.query.q.trim()) {
      const rx = new RegExp(escapeRegex(req.query.q.trim()), 'i');
      filter.$or = [{ businessName: rx }, { district: rx }, { area: rx }];
    }

    const [vendors, total] = await Promise.all([
      VendorProfileModel.find(filter)
        .select('businessName slug district area description logoUrl isPopular approvedProductCount createdAt')
        .sort({ isPopular: -1, approvedProductCount: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      VendorProfileModel.countDocuments(filter),
    ]);

    return sendSuccess(res, vendors, 'Public vendors retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  })
);

// Public: vendor profile page by slug (strictly public fields only)
router.get(
  '/slug/:slug',
  asyncHandler(async (req, res) => {
    const vendor = await VendorProfileModel.findOne({
      slug: String(req.params.slug).toLowerCase(),
      status: 'active',
    })
      .select(
        'businessName slug district area address description logoUrl publicContactPhone publicContactEmail whatsapp businessHours showPublicContact isPopular approvedProductCount createdAt'
      )
      .lean();

    if (!vendor) {
      throw new AppError(404, 'Vendor not found', 'VENDOR_NOT_FOUND');
    }

    const publicVendor = {
      ...vendor,
      publicContactPhone: vendor.showPublicContact ? vendor.publicContactPhone : undefined,
      publicContactEmail: vendor.showPublicContact ? vendor.publicContactEmail : undefined,
      whatsapp: vendor.showPublicContact ? vendor.whatsapp : undefined,
    };

    const products = await ProductModel.find({
      vendorId: vendor._id,
      ...activePublicFilter(),
    })
      .select(PUBLIC_PRODUCT_PROJECTION)
      .populate('categoryId', 'name nameBn slug')
      .sort({ publishedAt: -1 })
      .limit(24)
      .lean();

    return sendSuccess(res, { vendor: publicVendor, products }, 'Vendor profile retrieved');
  })
);

// Vendor: get & update own profile
router.get(
  '/me',
  requireAuth,
  requireRole('vendor'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const vendor = await VendorProfileModel.findById(req.auth!.vendorId).lean();
    if (!vendor) throw new AppError(404, 'Vendor profile not found', 'NOT_FOUND');
    return sendSuccess(res, vendor, 'Vendor profile retrieved');
  })
);

router.patch(
  '/me',
  requireAuth,
  requireRole('vendor'),
  validateBody(updateVendorProfileSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof updateVendorProfileSchema>;
    const updates: Record<string, unknown> = {};

    if (body.businessName) updates.businessName = sanitizePlainText(body.businessName, 150);
    if (body.contactPerson) updates.contactPerson = sanitizePlainText(body.contactPerson, 120);
    if (body.phone) updates.phone = normalizeBdPhone(body.phone);
    if (body.district) updates.district = sanitizePlainText(body.district, 80);
    if (body.area !== undefined) updates.area = sanitizePlainText(body.area, 120);
    if (body.address !== undefined) updates.address = sanitizePlainText(body.address, 300);
    if (body.description !== undefined) updates.description = sanitizePlainText(body.description, 2000);
    if (body.logoUrl !== undefined) updates.logoUrl = body.logoUrl;
    if (body.publicContactPhone !== undefined) {
      updates.publicContactPhone = body.publicContactPhone ? normalizeBdPhone(body.publicContactPhone) : '';
    }
    if (body.publicContactEmail !== undefined) updates.publicContactEmail = body.publicContactEmail;
    if (body.whatsapp !== undefined) updates.whatsapp = sanitizePlainText(body.whatsapp, 30);
    if (body.businessHours !== undefined) updates.businessHours = sanitizePlainText(body.businessHours, 150);
    if (body.showPublicContact !== undefined) updates.showPublicContact = body.showPublicContact;

    const updated = await VendorProfileModel.findByIdAndUpdate(
      req.auth!.vendorId,
      { $set: updates },
      { new: true }
    ).lean();

    if (!updated) throw new AppError(404, 'Vendor profile not found', 'NOT_FOUND');
    return sendSuccess(res, updated, 'Vendor profile updated');
  })
);

// Admin: list & manage all vendors
router.get(
  '/',
  requireAuth,
  requireRole('admin', 'super_admin', 'support_staff'),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 20, 100);
    const filter: Record<string, unknown> = {};

    if (typeof req.query.status === 'string' && req.query.status.trim()) {
      filter.status = req.query.status.trim();
    }
    if (typeof req.query.q === 'string' && req.query.q.trim()) {
      const rx = new RegExp(escapeRegex(req.query.q.trim()), 'i');
      filter.$or = [{ businessName: rx }, { email: rx }, { contactPerson: rx }, { district: rx }];
    }

    const [vendors, total] = await Promise.all([
      VendorProfileModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      VendorProfileModel.countDocuments(filter),
    ]);

    return sendSuccess(res, vendors, 'Vendors retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  })
);

router.patch(
  '/:id/status',
  requireAuth,
  requireRole('admin', 'super_admin'),
  validateBody(adminVendorStatusSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof adminVendorStatusSchema>;
    const vendor = await VendorProfileModel.findById(req.params.id);
    if (!vendor) throw new AppError(404, 'Vendor not found', 'NOT_FOUND');

    const prevStatus = vendor.status;
    vendor.status = body.status;
    if (body.reason !== undefined) {
      vendor.rejectionReason = sanitizePlainText(body.reason, 500);
    }
    if (body.isPopular !== undefined) {
      vendor.isPopular = body.isPopular;
    }
    if (body.status === 'active') {
      vendor.approvedBy = req.auth!.sub as unknown as typeof vendor.approvedBy;
      vendor.approvedAt = new Date();
    }
    await vendor.save();

    // Synchronize User status and revoke sessions if suspended/rejected
    const userUpdate: Record<string, unknown> = { status: body.status };
    if (body.status === 'suspended' || body.status === 'rejected') {
      userUpdate.$inc = { tokenVersion: 1 };
    }
    await UserModel.updateOne({ _id: vendor.userId }, userUpdate);

    // If suspended, suspend active listings from public visibility and reset approved counter
    if (body.status === 'suspended') {
      await ProductModel.updateMany(
        { vendorId: vendor._id, status: 'approved' },
        { $set: { status: 'suspended', rejectionReason: 'Vendor account suspended by administrator' } }
      );
      await VendorProfileModel.updateOne(
        { _id: vendor._id },
        { $set: { approvedProductCount: 0 } }
      );
      vendor.approvedProductCount = 0;
    }

    await NotificationModel.create({
      recipientUserId: vendor.userId,
      recipientRole: 'vendor',
      type: 'vendor_status_changed',
      title: `Vendor account ${body.status}`,
      message: body.reason
        ? `Your vendor account status changed to ${body.status}: ${body.reason}`
        : `Your vendor account status is now ${body.status}.`,
      link: '/vendor/dashboard',
    });

    await recordAuditLog({
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'vendor_status_updated',
      targetType: 'VendorProfile',
      targetId: String(vendor._id),
      details: { prevStatus, newStatus: body.status, reason: body.reason },
      req,
    });

    return sendSuccess(res, vendor, 'Vendor status updated');
  })
);

export default router;
