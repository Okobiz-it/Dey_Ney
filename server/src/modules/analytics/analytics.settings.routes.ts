import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { PromotionModel } from '../../database/models/Promotion';
import { MarketplaceSettingModel } from '../../database/models/MarketplaceSetting';
import { CategoryModel } from '../../database/models/Category';
import { asyncHandler, validateBody } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest, requireAuth, requireRole } from '../../middleware/authMiddleware';
import { AppError, sendSuccess } from '../../utils/apiResponse';
import { isSafeUrl, sanitizePlainText } from '../../utils/sanitize';
import { recordAuditLog } from '../../services/auditService';
import { deleteStoredImage } from '../uploads/storageAdapter';

const router = Router();

const promotionSchema = z
  .object({
    title: z.string().trim().max(160).optional().default(''),
    titleBn: z.string().trim().max(160).optional().default(''),
    subtitle: z.string().trim().max(300).optional().default(''),
    subtitleBn: z.string().trim().max(300).optional().default(''),
    badgeText: z.string().max(50).optional(),
    imageUrl: z
      .string()
      .trim()
      .min(1, 'Banner image is required')
      .max(500)
      .refine(isSafeUrl, 'Invalid image URL'),
    targetUrl: z
      .string()
      .max(300)
      .refine((v) => !v || isSafeUrl(v), 'Invalid target URL')
      .optional()
      .default('/'),
    placement: z.enum(['hero', 'mid_banner', 'sidebar']).default('hero'),
    displayOrder: z.number().int().min(0).optional(),
    isActive: z.boolean().default(true),
  })
  .refine(
    (d) => (d.title.length >= 2 && d.subtitle.length >= 2) || (d.titleBn.length >= 2 && d.subtitleBn.length >= 2),
    { message: 'Provide Heading and Subheading in English, Bangla, or both.' }
  );

const promotionUpdateSchema = z.object({
  title: z.string().trim().max(160).optional(),
  titleBn: z.string().trim().max(160).optional(),
  subtitle: z.string().trim().max(300).optional(),
  subtitleBn: z.string().trim().max(300).optional(),
  badgeText: z.string().max(50).optional(),
  imageUrl: z
    .string()
    .trim()
    .min(1, 'Banner image is required')
    .max(500)
    .refine(isSafeUrl, 'Invalid image URL')
    .optional(),
  targetUrl: z
    .string()
    .max(300)
    .refine((v) => !v || isSafeUrl(v), 'Invalid target URL')
    .optional(),
  placement: z.enum(['hero', 'mid_banner', 'sidebar']).optional(),
  displayOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

router.get(
  '/promotions/all',
  requireAuth,
  requireRole('admin', 'super_admin'),
  asyncHandler(async (_req, res) => {
    const promos = await PromotionModel.find({})
      .sort({ displayOrder: 1, createdAt: 1 })
      .lean();
    return sendSuccess(res, promos, 'All banners retrieved');
  })
);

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
      .sort({ displayOrder: 1, createdAt: 1 })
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
    if (body.placement === 'hero') {
      const existingHeroCount = await PromotionModel.countDocuments({ placement: 'hero' });
      if (existingHeroCount >= 5) {
        throw new AppError(400, 'Maximum 5 hero banners are allowed. Delete one before adding another.', 'MAX_BANNERS_REACHED');
      }
    }
    // Automatically assign displayOrder after existing banners
    let nextOrder = body.displayOrder;
    if (nextOrder === undefined) {
      const last = await PromotionModel.findOne({ placement: body.placement })
        .sort({ displayOrder: -1 })
        .select('displayOrder')
        .lean();
      nextOrder = last ? (last.displayOrder ?? 0) + 1 : 1;
    }

    const promo = await PromotionModel.create({
      title: body.title ? sanitizePlainText(body.title, 160) : '',
      titleBn: body.titleBn ? sanitizePlainText(body.titleBn, 160) : undefined,
      subtitle: body.subtitle ? sanitizePlainText(body.subtitle, 300) : '',
      subtitleBn: body.subtitleBn ? sanitizePlainText(body.subtitleBn, 300) : undefined,
      badgeText: body.badgeText ? sanitizePlainText(body.badgeText, 50) : undefined,
      imageUrl: body.imageUrl,
      targetUrl: body.targetUrl || '/',
      placement: body.placement,
      displayOrder: nextOrder,
      isActive: body.isActive,
    });
    await recordAuditLog({
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'promotion_created',
      targetType: 'Promotion',
      targetId: String(promo._id),
      details: { title: promo.title },
      req,
    });
    return sendSuccess(res, promo, 'Banner created', 201);
  })
);

const reorderPromotionsSchema = z.object({
  orderedIds: z.array(z.string().min(1)).min(1).max(100),
});

router.put(
  '/promotions/reorder',
  requireAuth,
  requireRole('admin', 'super_admin'),
  validateBody(reorderPromotionsSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { orderedIds } = req.body as z.infer<typeof reorderPromotionsSchema>;
    const validIds = orderedIds.filter((id) => Types.ObjectId.isValid(id));
    if (validIds.length === 0) {
      throw new AppError(400, 'No valid banner IDs provided', 'INVALID_IDS');
    }

    await PromotionModel.bulkWrite(
      validIds.map((id, idx) => ({
        updateOne: {
          filter: { _id: new Types.ObjectId(id) },
          update: { $set: { displayOrder: idx + 1 } },
        },
      }))
    );

    const updated = await PromotionModel.find({})
      .sort({ displayOrder: 1, createdAt: 1 })
      .lean();
    return sendSuccess(res, updated, 'Banner order updated');
  })
);

router.patch(
  '/promotions/:id',
  requireAuth,
  requireRole('admin', 'super_admin'),
  validateBody(promotionUpdateSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      throw new AppError(400, 'Invalid banner ID', 'INVALID_ID');
    }
    const promo = await PromotionModel.findById(id);
    if (!promo) throw new AppError(404, 'Banner not found', 'NOT_FOUND');

    const body = req.body as z.infer<typeof promotionUpdateSchema>;
    const oldImageUrl = promo.imageUrl;

    if (body.displayOrder !== undefined && body.displayOrder !== promo.displayOrder) {
      const targetPlacement = body.placement ?? promo.placement;
      const conflict = await PromotionModel.findOne({
        _id: { $ne: promo._id },
        placement: targetPlacement,
        displayOrder: body.displayOrder,
      })
        .select('_id title')
        .lean();
      if (conflict) {
        throw new AppError(
          409,
          `Order #${body.displayOrder} is already used by another banner. Each banner must have a unique order.`,
          'DUPLICATE_DISPLAY_ORDER'
        );
      }
      promo.displayOrder = body.displayOrder;
    }

    if (body.title !== undefined) promo.title = body.title ? sanitizePlainText(body.title, 160) : '';
    if (body.titleBn !== undefined) promo.titleBn = body.titleBn ? sanitizePlainText(body.titleBn, 160) : undefined;
    if (body.subtitle !== undefined) promo.subtitle = body.subtitle ? sanitizePlainText(body.subtitle, 300) : '';
    if (body.subtitleBn !== undefined) promo.subtitleBn = body.subtitleBn ? sanitizePlainText(body.subtitleBn, 300) : undefined;
    if (body.badgeText !== undefined) promo.badgeText = sanitizePlainText(body.badgeText, 50);
    if (body.imageUrl !== undefined) promo.imageUrl = body.imageUrl;
    if (body.targetUrl !== undefined) promo.targetUrl = body.targetUrl || '/';
    if (body.placement !== undefined) promo.placement = body.placement;
    if (body.isActive !== undefined) promo.isActive = body.isActive;

    await promo.save();
    if (body.imageUrl !== undefined && oldImageUrl && oldImageUrl !== promo.imageUrl) {
      await deleteStoredImage(oldImageUrl).catch(() => undefined);
    }

    await recordAuditLog({
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'promotion_updated',
      targetType: 'Promotion',
      targetId: String(promo._id),
      details: { title: promo.title },
      req,
    });

    return sendSuccess(res, promo, 'Banner updated');
  })
);

router.delete(
  '/promotions/:id',
  requireAuth,
  requireRole('admin', 'super_admin'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      throw new AppError(400, 'Invalid banner ID', 'INVALID_ID');
    }
    const promo = await PromotionModel.findById(id);
    if (!promo) throw new AppError(404, 'Banner not found', 'NOT_FOUND');

    const oldImageUrl = promo.imageUrl;
    await promo.deleteOne();
    if (oldImageUrl) {
      await deleteStoredImage(oldImageUrl).catch(() => undefined);
    }

    await recordAuditLog({
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'promotion_deleted',
      targetType: 'Promotion',
      targetId: id,
      details: { title: promo.title },
      req,
    });

    return sendSuccess(res, { deleted: true }, 'Banner deleted');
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
