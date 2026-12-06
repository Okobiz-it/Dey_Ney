import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, validateBody } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest } from '../../middleware/authMiddleware';
import { resolveAnonymousVisitor } from '../../middleware/visitorMiddleware';
import { eventsRateLimiter } from '../../middleware/securityMiddleware';
import { sendSuccess } from '../../utils/apiResponse';
import { AnonymousVisitorModel } from '../../database/models/AnonymousVisitor';
import { AnonymousSessionModel } from '../../database/models/AnonymousSession';
import { BehaviorEventModel } from '../../database/models/BehaviorEvent';
import { VisitorPreferenceProfileModel } from '../../database/models/VisitorPreferenceProfile';
import { ingestBehaviorEvents } from '../recommendations/recommendation.service';

const router = Router();

const singleEventSchema = z.object({
  eventId: z.string().min(6).max(100),
  sessionId: z.string().min(4).max(100),
  eventType: z.enum([
    'product_impression',
    'product_click',
    'product_view',
    'product_dwell',
    'search',
    'filter_applied',
    'sort_changed',
    'category_view',
    'vendor_view',
    'contact_click',
    'chat_open',
    'inquiry_submitted',
    'recommendation_impression',
    'recommendation_click',
  ]),
  productId: z.string().optional(),
  categoryId: z.string().optional(),
  vendorId: z.string().optional(),
  searchQuery: z.string().max(200).optional(),
  sourceSection: z.string().max(80).optional(),
  dwellMs: z.number().min(0).max(3600000).optional(),
  isBounce: z.boolean().optional(),
  metadata: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
});

const batchSchema = z.object({
  events: z.array(singleEventSchema).min(1).max(50),
});

const privacySchema = z.object({
  trackingOptOut: z.boolean(),
});

router.post(
  '/batch',
  eventsRateLimiter,
  resolveAnonymousVisitor,
  validateBody(batchSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { events } = req.body as z.infer<typeof batchSchema>;
    const result = await ingestBehaviorEvents({
      visitorId: req.visitor!.visitorId,
      trackingOptOut: req.visitor!.trackingOptOut,
      events,
    });
    return sendSuccess(res, result, 'Events processed', 202);
  })
);

router.get(
  '/privacy',
  resolveAnonymousVisitor,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const profile = await VisitorPreferenceProfileModel.findOne({
      visitorId: req.visitor!.visitorId,
    })
      .select('totalSignalCount recentSearches preferredCategories updatedAt')
      .lean();

    return sendSuccess(
      res,
      {
        trackingOptOut: req.visitor!.trackingOptOut,
        signalCount: profile?.totalSignalCount ?? 0,
        recentSearchCount: profile?.recentSearches?.length ?? 0,
        preferredCategoryCount: profile?.preferredCategories?.length ?? 0,
        lastUpdatedAt: profile?.updatedAt ?? null,
      },
      'Privacy preferences retrieved'
    );
  })
);

router.patch(
  '/privacy',
  resolveAnonymousVisitor,
  validateBody(privacySchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { trackingOptOut } = req.body as z.infer<typeof privacySchema>;
    await AnonymousVisitorModel.updateOne(
      { visitorId: req.visitor!.visitorId },
      { $set: { trackingOptOut, consentUpdatedAt: new Date() } }
    );
    return sendSuccess(res, { trackingOptOut }, 'Privacy preference updated');
  })
);

router.post(
  '/reset',
  resolveAnonymousVisitor,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const vid = req.visitor!.visitorId;
    await Promise.all([
      VisitorPreferenceProfileModel.deleteOne({ visitorId: vid }),
      AnonymousSessionModel.deleteMany({ visitorId: vid }),
      BehaviorEventModel.deleteMany({ visitorId: vid }),
    ]);
    return sendSuccess(res, { cleared: true }, 'Browsing preferences and personalization history cleared');
  })
);

export default router;
