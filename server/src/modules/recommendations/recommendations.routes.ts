import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, validateBody } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest, requireAuth, requireRole } from '../../middleware/authMiddleware';
import { resolveAnonymousVisitor } from '../../middleware/visitorMiddleware';
import { sendSuccess } from '../../utils/apiResponse';
import { BehaviorEventModel } from '../../database/models/BehaviorEvent';
import {
  DEFAULT_RECOMMENDATION_CONFIG,
  RecommendationConfigModel,
} from '../../database/models/RecommendationConfig';
import { recordAuditLog } from '../../services/auditService';
import {
  getHomeRecommendations,
  getRecommendationConfig,
  getRecentlyViewedProducts,
  getSearchBasedRecommendations,
  getSimilarProducts,
  getTrendingProducts,
} from './recommendation.service';

const router = Router();

router.get(
  '/home',
  resolveAnonymousVisitor,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const limit = Math.min(20, Math.max(4, Number(req.query.limit) || 10));
    const result = await getHomeRecommendations(
      req.visitor!.visitorId,
      req.visitor!.trackingOptOut,
      limit
    );
    return sendSuccess(res, result, 'Home recommendations retrieved');
  })
);

router.get(
  '/similar/:productId',
  asyncHandler(async (req, res) => {
    const limit = Math.min(16, Math.max(2, Number(req.query.limit) || 6));
    const products = await getSimilarProducts(String(req.params.productId), limit);
    return sendSuccess(res, products, 'Similar products retrieved');
  })
);

router.get(
  '/trending',
  asyncHandler(async (req, res) => {
    const limit = Math.min(20, Math.max(4, Number(req.query.limit) || 10));
    const products = await getTrendingProducts(limit);
    return sendSuccess(res, products, 'Trending products retrieved');
  })
);

router.get(
  '/recently-viewed',
  resolveAnonymousVisitor,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const limit = Math.min(16, Math.max(2, Number(req.query.limit) || 8));
    const products = await getRecentlyViewedProducts(
      req.visitor!.visitorId,
      req.visitor!.trackingOptOut,
      limit
    );
    return sendSuccess(res, products, 'Recently viewed products retrieved');
  })
);

router.get(
  '/search',
  resolveAnonymousVisitor,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const limit = Math.min(16, Math.max(2, Number(req.query.limit) || 8));
    const products = await getSearchBasedRecommendations(req.visitor!.visitorId, q, limit);
    return sendSuccess(res, products, 'Search recommendations retrieved');
  })
);

// Admin: recommendation analytics (aggregate only)
router.get(
  '/analytics',
  requireAuth,
  requireRole('admin', 'super_admin', 'support_staff'),
  asyncHandler(async (_req, res) => {
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [eventCounts, topRecommendedProducts, categoryPerformance] = await Promise.all([
      BehaviorEventModel.aggregate([
        {
          $match: {
            createdAt: { $gte: since },
            eventType: {
              $in: ['recommendation_impression', 'recommendation_click', 'product_view', 'inquiry_submitted'],
            },
          },
        },
        { $group: { _id: '$eventType', count: { $sum: 1 } } },
      ]),
      BehaviorEventModel.aggregate([
        {
          $match: {
            createdAt: { $gte: since },
            eventType: 'recommendation_click',
            productId: { $ne: null },
          },
        },
        { $group: { _id: '$productId', clicks: { $sum: 1 } } },
        { $sort: { clicks: -1 } },
        { $limit: 10 },
        {
          $lookup: {
            from: 'products',
            localField: '_id',
            foreignField: '_id',
            as: 'product',
          },
        },
        { $unwind: { path: '$product', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            productId: '$_id',
            clicks: 1,
            title: '$product.title',
            slug: '$product.slug',
          },
        },
      ]),
      BehaviorEventModel.aggregate([
        {
          $match: {
            createdAt: { $gte: since },
            categoryId: { $ne: null },
            eventType: { $in: ['product_view', 'recommendation_click', 'inquiry_submitted'] },
          },
        },
        {
          $group: {
            _id: '$categoryId',
            views: { $sum: { $cond: [{ $eq: ['$eventType', 'product_view'] }, 1, 0] } },
            recClicks: { $sum: { $cond: [{ $eq: ['$eventType', 'recommendation_click'] }, 1, 0] } },
            inquiries: { $sum: { $cond: [{ $eq: ['$eventType', 'inquiry_submitted'] }, 1, 0] } },
          },
        },
        { $sort: { views: -1 } },
        { $limit: 10 },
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
            views: 1,
            recClicks: 1,
            inquiries: 1,
          },
        },
      ]),
    ]);

    const countsMap: Record<string, number> = {};
    for (const row of eventCounts) countsMap[row._id] = row.count;

    const impressions = countsMap.recommendation_impression || 0;
    const clicks = countsMap.recommendation_click || 0;
    const ctr = impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0;

    return sendSuccess(
      res,
      {
        windowDays: 30,
        impressions,
        clicks,
        ctrPercent: ctr,
        productViews: countsMap.product_view || 0,
        inquiries: countsMap.inquiry_submitted || 0,
        topRecommendedProducts,
        categoryPerformance,
      },
      'Recommendation analytics retrieved'
    );
  })
);

router.get(
  '/config',
  requireAuth,
  requireRole('admin', 'super_admin'),
  asyncHandler(async (_req, res) => {
    const config = await getRecommendationConfig();
    return sendSuccess(res, config, 'Recommendation config retrieved');
  })
);

const updateConfigSchema = z.object({
  signalWeights: z.record(z.string(), z.number()).optional(),
  rankingWeights: z.record(z.string(), z.number().min(0).max(1)).optional(),
  decayHalfLifeDays: z.number().min(1).max(90).optional(),
  maxPerVendorInTop10: z.number().int().min(1).max(10).optional(),
  minSignalsForPersonalization: z.number().int().min(1).max(20).optional(),
});

router.put(
  '/config',
  requireAuth,
  requireRole('admin', 'super_admin'),
  validateBody(updateConfigSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof updateConfigSchema>;
    const current = await getRecommendationConfig();

    const updated = await RecommendationConfigModel.findOneAndUpdate(
      { key: 'default' },
      {
        $set: {
          signalWeights: { ...DEFAULT_RECOMMENDATION_CONFIG.signalWeights, ...current.signalWeights, ...body.signalWeights },
          rankingWeights: { ...DEFAULT_RECOMMENDATION_CONFIG.rankingWeights, ...current.rankingWeights, ...body.rankingWeights },
          decayHalfLifeDays: body.decayHalfLifeDays ?? current.decayHalfLifeDays,
          maxPerVendorInTop10: body.maxPerVendorInTop10 ?? current.maxPerVendorInTop10,
          minSignalsForPersonalization:
            body.minSignalsForPersonalization ?? current.minSignalsForPersonalization,
          updatedBy: req.auth!.sub,
        },
      },
      { upsert: true, new: true }
    ).lean();

    await recordAuditLog({
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'recommendation_config_updated',
      targetType: 'RecommendationConfig',
      targetId: 'default',
      details: body,
      req,
    });

    return sendSuccess(res, updated, 'Recommendation config updated');
  })
);

export default router;
