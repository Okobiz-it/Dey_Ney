import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { ProductModel } from '../../database/models/Product';
import { VendorProfileModel } from '../../database/models/VendorProfile';
import { InquiryModel } from '../../database/models/Inquiry';
import { ConversationModel } from '../../database/models/Conversation';
import { CategoryModel } from '../../database/models/Category';
import { AnonymousVisitorModel } from '../../database/models/AnonymousVisitor';
import { SellerContactModel } from '../../database/models/SellerContact';
import { AuditLogModel } from '../../database/models/AuditLog';
import { PromotionModel } from '../../database/models/Promotion';
import { MarketplaceSettingModel } from '../../database/models/MarketplaceSetting';
import { BehaviorEventModel } from '../../database/models/BehaviorEvent';
import { OrderModel } from '../../database/models/Order';
import { asyncHandler, validateBody } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest, requireAuth, requireRole } from '../../middleware/authMiddleware';
import { parsePagination, sendSuccess } from '../../utils/apiResponse';
import { isSafeUrl, normalizeBdPhone, sanitizePlainText } from '../../utils/sanitize';
import { recordAuditLog } from '../../services/auditService';

const router = Router();

// Vendor dashboard overview (derived strictly from real DB records)
router.get(
  '/vendor',
  requireAuth,
  requireRole('vendor'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const vid = new Types.ObjectId(req.auth!.vendorId!);

    const [
      totalListings,
      approvedListings,
      pendingListings,
      rejectedListings,
      outOfStockListings,
      viewAgg,
      totalInquiries,
      activeConversations,
      recentInquiries,
      topProducts,
    ] = await Promise.all([
      ProductModel.countDocuments({ vendorId: vid, ownershipType: 'vendor', status: { $ne: 'archived' } }),
      ProductModel.countDocuments({ vendorId: vid, status: 'approved' }),
      ProductModel.countDocuments({ vendorId: vid, status: 'pending_review' }),
      ProductModel.countDocuments({ vendorId: vid, status: 'rejected' }),
      ProductModel.countDocuments({ vendorId: vid, availability: 'out_of_stock', status: { $ne: 'archived' } }),
      ProductModel.aggregate([
        { $match: { vendorId: vid } },
        { $group: { _id: null, totalViews: { $sum: '$viewCount' }, totalClicks: { $sum: '$clickCount' } } },
      ]),
      InquiryModel.countDocuments({ vendorId: vid }),
      ConversationModel.countDocuments({ vendorId: vid, status: 'open' }),
      InquiryModel.find({ vendorId: vid }).sort({ createdAt: -1 }).limit(5).lean(),
      ProductModel.find({ vendorId: vid, status: 'approved' })
        .select('title slug viewCount inquiryCount chatCount availability')
        .sort({ viewCount: -1 })
        .limit(5)
        .lean(),
    ]);

    return sendSuccess(
      res,
      {
        stats: {
          totalListings,
          approvedListings,
          pendingListings,
          rejectedListings,
          outOfStockListings,
          totalViews: viewAgg[0]?.totalViews ?? 0,
          totalClicks: viewAgg[0]?.totalClicks ?? 0,
          totalInquiries,
          activeConversations,
        },
        recentInquiries,
        topProducts,
      },
      'Vendor analytics retrieved'
    );
  })
);

// Admin dashboard overview
router.get(
  '/admin',
  requireAuth,
  requireRole('admin', 'super_admin', 'support_staff'),
  asyncHandler(async (req, res) => {
    const rawDays = Number(req.query.days);
    const days = [7, 15, 30, 90].includes(rawDays) ? rawDays : 15;
    const trendStart = new Date();
    trendStart.setHours(0, 0, 0, 0);
    trendStart.setDate(trendStart.getDate() - (days - 1));
    const dateRangeFilter = { $gte: trendStart };

    const [
      totalProducts,
      publishedProducts,
      pendingApprovals,
      rejectedProducts,
      officialProductsCount,
      communityProductsCount,
      activeVendors,
      pendingVendors,
      totalInquiries,
      activeConversations,
      anonymousVisitorsCount,
      uniqueSellersCount,
      productViewsAgg,
      orderAgg,
      topProducts,
      popularCategories,
      recentAuditLogs,
      rawDailyEvents,
    ] = await Promise.all([
      ProductModel.countDocuments({ status: { $ne: 'archived' }, createdAt: dateRangeFilter }),
      ProductModel.countDocuments({ status: 'approved', createdAt: dateRangeFilter }),
      ProductModel.countDocuments({
        $or: [{ status: 'pending_review' }, { status: 'approved', hasPendingRevision: true }],
        updatedAt: dateRangeFilter,
      }),
      ProductModel.countDocuments({ status: 'rejected', createdAt: dateRangeFilter }),
      ProductModel.countDocuments({ ownershipType: 'admin', status: { $ne: 'archived' }, createdAt: dateRangeFilter }),
      ProductModel.countDocuments({ ownershipType: 'vendor', status: { $ne: 'archived' }, createdAt: dateRangeFilter }),
      VendorProfileModel.countDocuments({ status: 'active' }),
      VendorProfileModel.countDocuments({ status: 'pending' }),
      InquiryModel.countDocuments({ createdAt: dateRangeFilter }),
      ConversationModel.countDocuments({ status: 'open', lastMessageAt: dateRangeFilter }),
      AnonymousVisitorModel.countDocuments({ lastSeenAt: dateRangeFilter }),
      SellerContactModel.countDocuments({ createdAt: dateRangeFilter }),
      ProductModel.aggregate([
        { $match: { status: { $ne: 'archived' }, createdAt: dateRangeFilter } },
        { $group: { _id: null, totalViews: { $sum: '$viewCount' }, totalClicks: { $sum: '$clickCount' } } },
      ]),
      OrderModel.aggregate([
        { $match: { createdAt: dateRangeFilter } },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            pending: {
              $sum: { $cond: [{ $in: ['$status', ['pending', 'confirmed', 'packed']] }, 1, 0] },
            },
            dispatched: { $sum: { $cond: [{ $eq: ['$status', 'dispatched'] }, 1, 0] } },
            delivered: { $sum: { $cond: [{ $eq: ['$status', 'delivered'] }, 1, 0] } },
            revenue: {
              $sum: { $cond: [{ $ne: ['$status', 'cancelled'] }, '$totalAmount', 0] },
            },
          },
        },
      ]),
      ProductModel.find({ status: 'approved', createdAt: dateRangeFilter })
        .select('title slug viewCount inquiryCount clickCount popularityScore ownershipType price priceType locationDistrict images categoryId sellerInfo')
        .populate('categoryId', 'name')
        .populate('vendorId', 'businessName')
        .sort({ popularityScore: -1, viewCount: -1 })
        .limit(5)
        .lean(),
      ProductModel.aggregate([
        { $match: { status: 'approved', createdAt: dateRangeFilter } },
        { $group: { _id: '$categoryId', productCount: { $sum: 1 }, totalViews: { $sum: '$viewCount' } } },
        { $sort: { totalViews: -1, productCount: -1 } },
        { $limit: 5 },
        {
          $lookup: {
            from: 'categories',
            localField: '_id',
            foreignField: '_id',
            as: 'category',
          },
        },
        { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            categoryId: '$_id',
            name: '$category.name',
            productCount: 1,
            totalViews: 1,
          },
        },
      ]),
      AuditLogModel.find({ action: /login/i })
        .populate('actorId', 'name email role')
        .sort({ createdAt: -1 })
        .limit(15)
        .lean(),
      BehaviorEventModel.aggregate([
        {
          $match: {
            createdAt: { $gte: trendStart },
            eventType: {
              $in: ['product_view', 'recommendation_impression', 'recommendation_click', 'inquiry_submitted'],
            },
          },
        },
        {
          $group: {
            _id: {
              day: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
              type: '$eventType',
            },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const dayBuckets = new Map<
      string,
      { date: string; label: string; views: number; impressions: number; clicks: number; inquiries: number }
    >();
    for (let i = 0; i < days; i += 1) {
      const d = new Date(trendStart);
      d.setDate(trendStart.getDate() + i);
      const iso = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      dayBuckets.set(iso, { date: iso, label, views: 0, impressions: 0, clicks: 0, inquiries: 0 });
    }

    for (const row of rawDailyEvents) {
      const bucket = dayBuckets.get(row._id?.day);
      if (!bucket) continue;
      if (row._id.type === 'product_view') bucket.views = row.count;
      else if (row._id.type === 'recommendation_impression') bucket.impressions = row.count;
      else if (row._id.type === 'recommendation_click') bucket.clicks = row.count;
      else if (row._id.type === 'inquiry_submitted') bucket.inquiries = row.count;
    }

    const orderStats = orderAgg[0] || { total: 0, pending: 0, dispatched: 0, delivered: 0, revenue: 0 };

    return sendSuccess(
      res,
      {
        stats: {
          totalProducts,
          publishedProducts,
          pendingApprovals,
          rejectedProducts,
          officialProductsCount,
          communityProductsCount,
          activeVendors,
          pendingVendors,
          totalInquiries,
          activeConversations,
          anonymousVisitorsCount,
          uniqueSellersCount,
          totalProductViews: productViewsAgg[0]?.totalViews ?? 0,
          orders: {
            total: orderStats.total,
            pending: orderStats.pending,
            dispatched: orderStats.dispatched,
            delivered: orderStats.delivered,
            revenue: orderStats.revenue,
          },
        },
        dailyTrend: Array.from(dayBuckets.values()),
        topProducts,
        popularCategories,
        recentAuditLogs,
      },
      'Admin analytics retrieved'
    );
  })
);

let lastSellerContactSyncAt = 0;
const SELLER_SYNC_TTL_MS = 5 * 60 * 1000;

/**
 * Backfills SellerContactModel from existing vendor profiles and community/vendor
 * product listings so /admin/sellers always reflects onboarded sellers & listings.
 * Throttled so frequent searches/pagination do not rescan all collections.
 */
async function syncMissingSellerContacts(force = false): Promise<void> {
  const now = Date.now();
  if (!force && now - lastSellerContactSyncAt < SELLER_SYNC_TTL_MS) {
    return;
  }
  lastSellerContactSyncAt = now;
  const [vendorProducts, vendors] = await Promise.all([
    ProductModel.find({ ownershipType: 'vendor' })
      .populate('vendorId', 'businessName publicContactPhone publicContactEmail whatsapp district createdAt')
      .select('title status sellerInfo vendorId locationDistrict createdAt')
      .lean(),
    VendorProfileModel.find({ publicContactPhone: { $exists: true, $ne: '' } })
      .select('businessName publicContactPhone publicContactEmail whatsapp district createdAt')
      .lean(),
  ]);

  const byMobile = new Map<
    string,
    {
      name: string;
      mobile: string;
      whatsapp?: string;
      email?: string;
      district: string;
      totalListings: number;
      approvedListings: number;
      lastListingTitle?: string;
      lastSubmittedAt: Date;
    }
  >();

  for (const v of vendors) {
    const rawPhone = v.publicContactPhone?.trim();
    if (!rawPhone) continue;
    const mobile = normalizeBdPhone(rawPhone);
    byMobile.set(mobile, {
      name: v.businessName || 'Community Seller',
      mobile,
      whatsapp: v.whatsapp || mobile,
      email: v.publicContactEmail || undefined,
      district: v.district || 'Dhaka',
      totalListings: 0,
      approvedListings: 0,
      lastSubmittedAt: new Date(v.createdAt || Date.now()),
    });
  }

  for (const p of vendorProducts) {
    const vendorObj = p.vendorId as unknown as {
      businessName?: string;
      publicContactPhone?: string;
      publicContactEmail?: string;
      whatsapp?: string;
      district?: string;
    } | null;

    const rawPhone = (p.sellerInfo?.mobile || vendorObj?.publicContactPhone || '').trim();
    if (!rawPhone) continue;
    const mobile = normalizeBdPhone(rawPhone);

    const existing = byMobile.get(mobile);
    const submittedAt = new Date(p.createdAt || Date.now());
    const isApproved = p.status === 'approved';

    if (!existing) {
      byMobile.set(mobile, {
        name: p.sellerInfo?.name || vendorObj?.businessName || 'Community Seller',
        mobile,
        whatsapp: p.sellerInfo?.whatsapp || vendorObj?.whatsapp || mobile,
        email: p.sellerInfo?.email || vendorObj?.publicContactEmail || undefined,
        district: p.locationDistrict || vendorObj?.district || 'Dhaka',
        totalListings: 1,
        approvedListings: isApproved ? 1 : 0,
        lastListingTitle: p.title,
        lastSubmittedAt: submittedAt,
      });
    } else {
      existing.totalListings += 1;
      if (isApproved) existing.approvedListings += 1;
      if (submittedAt >= existing.lastSubmittedAt) {
        existing.lastSubmittedAt = submittedAt;
        existing.lastListingTitle = p.title;
      }
    }
  }

  if (byMobile.size === 0) return;

  const ops = Array.from(byMobile.values()).map((entry) => ({
    updateOne: {
      filter: { mobile: entry.mobile },
      update: {
        $setOnInsert: {
          name: entry.name,
          mobile: entry.mobile,
          whatsapp: entry.whatsapp,
          email: entry.email,
          district: entry.district,
          totalListings: entry.totalListings,
          approvedListings: entry.approvedListings,
          lastListingTitle: entry.lastListingTitle,
          lastSubmittedAt: entry.lastSubmittedAt,
        },
      },
      upsert: true,
    },
  }));

  await SellerContactModel.bulkWrite(ops, { ordered: false });
}

// Admin: Persistent unique community seller profiles (preserved even if products are deleted)
router.get(
  '/sellers',
  requireAuth,
  requireRole('admin', 'super_admin', 'support_staff'),
  asyncHandler(async (req, res) => {
    await syncMissingSellerContacts();
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 30, 100);
    const q = typeof req.query.q === 'string' ? sanitizePlainText(req.query.q, 100) : '';
    const filter: Record<string, unknown> = {};
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { mobile: rx }, { district: rx }, { email: rx }];
    }

    const [sellers, total, agg] = await Promise.all([
      SellerContactModel.find(filter)
        .sort({ lastSubmittedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      SellerContactModel.countDocuments(filter),
      SellerContactModel.aggregate([
        ...(Object.keys(filter).length > 0 ? [{ $match: filter }] : []),
        {
          $group: {
            _id: null,
            totalListingsSubmitted: { $sum: '$totalListings' },
            approvedListingsTotal: { $sum: '$approvedListings' },
          },
        },
      ]),
    ]);

    return sendSuccess(
      res,
      {
        summary: {
          uniqueSellersReached: total,
          totalListingsSubmitted: agg[0]?.totalListingsSubmitted ?? 0,
          approvedListingsTotal: agg[0]?.approvedListingsTotal ?? 0,
        },
        sellers,
      },
      'Unique seller profiles retrieved',
      200,
      {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      }
    );
  })
);

// Admin: Anonymous customer summaries (from inquiries & aggregate visitor sessions — never fake accounts)
router.get(
  '/customers',
  requireAuth,
  requireRole('admin', 'super_admin', 'support_staff'),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 20, 100);

    const [inquiryCustomers, totalGroups] = await Promise.all([
      InquiryModel.aggregate([
        { $sort: { createdAt: -1 } },
        {
          $group: {
            _id: '$visitorId',
            latestName: { $first: '$customerName' },
            latestPhone: { $first: '$customerPhone' },
            latestEmail: { $first: '$customerEmail' },
            inquiryCount: { $sum: 1 },
            lastInquiryAt: { $first: '$createdAt' },
          },
        },
        { $sort: { lastInquiryAt: -1 } },
        { $skip: skip },
        { $limit: limit },
      ]),
      InquiryModel.distinct('visitorId').then((ids) => ids.length),
    ]);

    const totalAnonymousVisitors = await AnonymousVisitorModel.countDocuments();
    const optedOutVisitors = await AnonymousVisitorModel.countDocuments({ trackingOptOut: true });

    return sendSuccess(
      res,
      {
        summary: {
          totalAnonymousVisitors,
          optedOutVisitors,
          inquiringVisitors: totalGroups,
        },
        inquiryCustomers,
      },
      'Anonymous customer summary retrieved',
      200,
      {
        page,
        limit,
        total: totalGroups,
        totalPages: Math.ceil(totalGroups / limit) || 1,
      }
    );
  })
);

// Admin: Audit Logs
router.get(
  '/audit-logs',
  requireAuth,
  requireRole('admin', 'super_admin'),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 30, 100);
    const filter: Record<string, unknown> = {};
    if (typeof req.query.action === 'string' && req.query.action.trim()) {
      filter.action = req.query.action.trim();
    }

    const [logs, total] = await Promise.all([
      AuditLogModel.find(filter)
        .populate('actorId', 'name email role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AuditLogModel.countDocuments(filter),
    ]);

    return sendSuccess(res, logs, 'Audit logs retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  })
);

// Promotions CRUD
const promotionSchema = z.object({
  title: z.string().min(2).max(160),
  subtitle: z.string().max(300).optional(),
  badgeText: z.string().max(50).optional(),
  imageUrl: z
    .string()
    .max(500)
    .refine((v) => !v || isSafeUrl(v), 'Invalid image URL')
    .optional(),
  targetUrl: z.string().min(1).max(300).refine(isSafeUrl, 'Invalid target URL'),
  placement: z.enum(['hero', 'mid_banner', 'sidebar']).default('hero'),
  displayOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

router.get(
  '/promotions',
  asyncHandler(async (_req, res) => {
    const now = new Date();
    const promos = await PromotionModel.find({
      isActive: true,
      $and: [
        { $or: [{ startsAt: null }, { startsAt: { $exists: false } }, { startsAt: { $lte: now } }] },
        { $or: [{ endsAt: null }, { endsAt: { $exists: false } }, { endsAt: { $gte: now } }] },
      ],
    })
      .sort({ displayOrder: 1 })
      .lean();
    return sendSuccess(res, promos, 'Promotions retrieved');
  })
);

router.post(
  '/promotions',
  requireAuth,
  requireRole('admin', 'super_admin'),
  validateBody(promotionSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof promotionSchema>;
    const promo = await PromotionModel.create({
      ...body,
      title: sanitizePlainText(body.title, 160),
      subtitle: body.subtitle ? sanitizePlainText(body.subtitle, 300) : undefined,
      badgeText: body.badgeText ? sanitizePlainText(body.badgeText, 50) : undefined,
    });
    await recordAuditLog({
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'promotion_created',
      targetType: 'Promotion',
      targetId: String(promo._id),
      req,
    });
    return sendSuccess(res, promo, 'Promotion created', 201);
  })
);

// Marketplace Settings
const settingsSchema = z.object({
  siteName: z.string().min(2).max(100).optional(),
  siteTagline: z.string().max(200).optional(),
  supportEmail: z.string().email().optional().or(z.literal('')),
  supportPhone: z.string().max(30).optional(),
  requireVendorEmailVerification: z.boolean().optional(),
  autoApproveVendors: z.boolean().optional(),
  allowVendorCourierDispatch: z.boolean().optional(),
  behaviorRetentionDays: z.number().int().min(7).max(365).optional(),
  defaultDivision: z.string().max(80).optional(),
  defaultDistrict: z.string().max(80).optional(),
  defaultStreetAddress: z.string().max(300).optional(),
});

router.get(
  '/settings',
  requireAuth,
  requireRole('admin', 'super_admin'),
  asyncHandler(async (_req, res) => {
    let settings = await MarketplaceSettingModel.findOne({ key: 'global' }).lean();
    if (!settings) {
      await MarketplaceSettingModel.create({ key: 'global' });
      settings = await MarketplaceSettingModel.findOne({ key: 'global' }).lean();
    }
    return sendSuccess(res, settings, 'Settings retrieved');
  })
);

router.put(
  '/settings',
  requireAuth,
  requireRole('admin', 'super_admin'),
  validateBody(settingsSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof settingsSchema>;
    const updated = await MarketplaceSettingModel.findOneAndUpdate(
      { key: 'global' },
      { $set: { ...body, updatedBy: req.auth!.sub } },
      { upsert: true, new: true }
    ).lean();
    await recordAuditLog({
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'marketplace_settings_updated',
      targetType: 'MarketplaceSetting',
      targetId: 'global',
      details: body,
      req,
    });
    return sendSuccess(res, updated, 'Marketplace settings updated');
  })
);

// Suppress unused CategoryModel import if needed later
void CategoryModel;

export default router;
