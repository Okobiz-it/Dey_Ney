import { Router } from 'express';
import { Types } from 'mongoose';
import { ProductModel } from '../../database/models/Product';
import { VendorProfileModel } from '../../database/models/VendorProfile';
import { InquiryModel } from '../../database/models/Inquiry';
import { ConversationModel } from '../../database/models/Conversation';
import { AnonymousVisitorModel } from '../../database/models/AnonymousVisitor';
import { SellerContactModel } from '../../database/models/SellerContact';
import { AuditLogModel } from '../../database/models/AuditLog';
import { BehaviorEventModel } from '../../database/models/BehaviorEvent';
import { OrderModel } from '../../database/models/Order';
import { asyncHandler } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest, requireAuth, requireRole } from '../../middleware/authMiddleware';
import { sendSuccess } from '../../utils/apiResponse';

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
      InquiryModel.countDocuments({ vendorId: vid, entryType: 'inquiry' }),
      ConversationModel.countDocuments({ vendorId: vid, status: 'open' }),
      InquiryModel.find({ vendorId: vid, entryType: 'inquiry' }).sort({ createdAt: -1 }).limit(5).lean(),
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
        $or: [
          { status: 'pending_review' },
          { status: 'approved', hasPendingRevision: true },
          { status: 'approved', pendingRenewal: true },
        ],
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
        recentAuditLogs:
          (req as AuthenticatedRequest).auth?.role === 'support_staff' ? [] : recentAuditLogs,
      },
      'Admin analytics retrieved'
    );
  })
);

export default router;
