import { Router } from 'express';
import { z } from 'zod';
import { PromotionModel } from '../../database/models/Promotion';
import { MarketplaceSettingModel } from '../../database/models/MarketplaceSetting';
import { CategoryModel } from '../../database/models/Category';
import { asyncHandler, validateBody } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest, requireAuth, requireRole } from '../../middleware/authMiddleware';
import { sendSuccess } from '../../utils/apiResponse';
import { isSafeUrl, sanitizePlainText } from '../../utils/sanitize';
import { recordAuditLog } from '../../services/auditService';

const router = Router();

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
