import { Router } from 'express';
import { ProductModel } from '../../database/models/Product';
import { VendorProfileModel } from '../../database/models/VendorProfile';
import { SellerContactModel } from '../../database/models/SellerContact';
import { AuditLogModel } from '../../database/models/AuditLog';
import { InquiryModel } from '../../database/models/Inquiry';
import { AnonymousVisitorModel } from '../../database/models/AnonymousVisitor';
import { asyncHandler } from '../../middleware/errorMiddleware';
import { requireAuth, requireRole } from '../../middleware/authMiddleware';
import { parsePagination, sendSuccess } from '../../utils/apiResponse';
import { normalizeBdPhone, sanitizePlainText } from '../../utils/sanitize';

const router = Router();

let lastSellerContactSyncAt = 0;
const SELLER_SYNC_TTL_MS = 5 * 60 * 1000;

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

export default router;
