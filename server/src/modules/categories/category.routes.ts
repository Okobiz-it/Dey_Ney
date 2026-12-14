import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { CategoryModel } from '../../database/models/Category';
import { ProductModel } from '../../database/models/Product';
import { asyncHandler, validateBody } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest, isAdminRole, requireAuth, requireRole } from '../../middleware/authMiddleware';
import { AppError, sendSuccess } from '../../utils/apiResponse';
import { verifyAccessToken } from '../../utils/crypto';
import { isSafeUrl, sanitizePlainText, slugify } from '../../utils/sanitize';
import { recordAuditLog } from '../../services/auditService';
import { deleteStoredImage } from '../uploads/storageAdapter';

const router = Router();

const categoryBodySchema = z.object({
  name: z.string().min(2).max(100),
  nameBn: z.string().max(120).optional(),
  slug: z.string().max(120).optional(),
  parentId: z.string().nullable().optional(),
  description: z.string().max(600).optional(),
  imageUrl: z
    .string()
    .max(500)
    .refine((v) => !v || isSafeUrl(v), 'Invalid category image URL')
    .nullable()
    .optional(),
  displayOrder: z.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  seoTitle: z.string().max(160).optional(),
  seoDescription: z.string().max(320).optional(),
  attributeSchema: z.array(z.string().max(60)).max(25).default([]),
});

// Public: active categories tree & flat list (includeInactive requires valid admin token)
router.get(
  '/',
  asyncHandler(async (req, res) => {
    let canIncludeInactive = false;
    if (req.query.includeInactive === 'true') {
      const authHeader = req.headers.authorization;
      const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
      const token = (req.cookies?.bh_access_token as string | undefined) || bearer;
      if (token) {
        try {
          const decoded = verifyAccessToken(token);
          canIncludeInactive = isAdminRole(decoded.role);
        } catch {
          canIncludeInactive = false;
        }
      }
    }
    const filter = canIncludeInactive ? {} : { isActive: true };
    const categories = await CategoryModel.find(filter)
      .sort({ displayOrder: 1, name: 1 })
      .lean();

    const buildTree = (parentId: string | null): any[] =>
      categories
        .filter((c) => (parentId === null ? !c.parentId : String(c.parentId) === parentId))
        .map((c) => ({
          ...c,
          children: buildTree(String(c._id)),
        }));

    const tree = buildTree(null);

    return sendSuccess(res, { categories, tree }, 'Categories retrieved');
  })
);

router.get(
  '/slug/:slug',
  asyncHandler(async (req, res) => {
    const category = await CategoryModel.findOne({
      slug: String(req.params.slug).toLowerCase(),
      isActive: true,
    }).lean();
    if (!category) throw new AppError(404, 'Category not found', 'CATEGORY_NOT_FOUND');

    const directChildren = await CategoryModel.find({ parentId: category._id, isActive: true })
      .sort({ displayOrder: 1, name: 1 })
      .lean();

    const childIds = directChildren.map((c) => c._id);
    const grandChildren = childIds.length
      ? await CategoryModel.find({ parentId: { $in: childIds }, isActive: true })
          .sort({ displayOrder: 1, name: 1 })
          .lean()
      : [];

    const children = directChildren.map((sub) => ({
      ...sub,
      children: grandChildren.filter((gc) => String(gc.parentId) === String(sub._id)),
    }));

    return sendSuccess(res, { category, children }, 'Category retrieved');
  })
);

// Admin: create category
router.post(
  '/',
  requireAuth,
  requireRole('admin', 'super_admin'),
  validateBody(categoryBodySchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof categoryBodySchema>;
    const baseSlug = slugify(body.slug || body.name);
    let slug = baseSlug;
    let i = 1;
    while (await CategoryModel.exists({ slug })) {
      slug = `${baseSlug}-${i++}`;
    }

    if (body.parentId) {
      const parentExists = await CategoryModel.exists({ _id: body.parentId });
      if (!parentExists) throw new AppError(400, 'Parent category does not exist', 'INVALID_PARENT');
    }

    const category = await CategoryModel.create({
      name: sanitizePlainText(body.name, 100),
      nameBn: body.nameBn ? sanitizePlainText(body.nameBn, 120) : undefined,
      slug,
      parentId: body.parentId || null,
      description: body.description ? sanitizePlainText(body.description, 600) : undefined,
      imageUrl: body.imageUrl,
      displayOrder: body.displayOrder,
      isActive: body.isActive,
      isFeatured: body.isFeatured,
      seoTitle: body.seoTitle ? sanitizePlainText(body.seoTitle, 160) : undefined,
      seoDescription: body.seoDescription ? sanitizePlainText(body.seoDescription, 320) : undefined,
      attributeSchema: body.attributeSchema.map((a) => sanitizePlainText(a, 60)).filter(Boolean),
    });

    await recordAuditLog({
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'category_created',
      targetType: 'Category',
      targetId: String(category._id),
      details: { name: category.name, slug: category.slug },
      req,
    });

    return sendSuccess(res, category, 'Category created', 201);
  })
);

router.patch(
  '/:id',
  requireAuth,
  requireRole('admin', 'super_admin'),
  validateBody(categoryBodySchema.partial()),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as Partial<z.infer<typeof categoryBodySchema>>;
    const category = await CategoryModel.findById(req.params.id);
    if (!category) throw new AppError(404, 'Category not found', 'NOT_FOUND');

    if (body.name !== undefined) category.name = sanitizePlainText(body.name, 100);
    if (body.nameBn !== undefined) category.nameBn = sanitizePlainText(body.nameBn, 120);
    if (body.parentId !== undefined) {
      if (body.parentId) {
        if (!Types.ObjectId.isValid(body.parentId)) {
          throw new AppError(400, 'Invalid parent category ID', 'INVALID_PARENT');
        }
        if (body.parentId === String(category._id)) {
          throw new AppError(400, 'Category cannot be its own parent', 'INVALID_PARENT');
        }
        // Verify target parent exists and does not create a cycle in the category hierarchy
        let cursorId: string | null = body.parentId;
        const visited = new Set<string>([String(category._id)]);
        for (let depth = 0; depth < 12 && cursorId; depth += 1) {
          if (visited.has(cursorId)) {
            throw new AppError(400, 'Circular category hierarchy is not allowed', 'CATEGORY_CYCLE');
          }
          visited.add(cursorId);
          const ancestor: { parentId?: Types.ObjectId | null } | null = await CategoryModel.findById(cursorId)
            .select('parentId')
            .lean();
          if (depth === 0 && !ancestor) {
            throw new AppError(400, 'Parent category does not exist', 'INVALID_PARENT');
          }
          cursorId = ancestor?.parentId ? String(ancestor.parentId) : null;
        }
      }
      category.parentId = (body.parentId || null) as typeof category.parentId;
    }
    if (body.description !== undefined) category.description = sanitizePlainText(body.description, 600);
    const oldImageUrl = category.imageUrl;
    if (body.imageUrl !== undefined) {
      category.imageUrl = body.imageUrl ? body.imageUrl : undefined;
    }
    if (body.displayOrder !== undefined) category.displayOrder = body.displayOrder;
    if (body.isActive !== undefined) category.isActive = body.isActive;
    if (body.isFeatured !== undefined) category.isFeatured = body.isFeatured;
    if (body.seoTitle !== undefined) category.seoTitle = sanitizePlainText(body.seoTitle, 160);
    if (body.seoDescription !== undefined) category.seoDescription = sanitizePlainText(body.seoDescription, 320);
    if (body.attributeSchema !== undefined) {
      category.attributeSchema = body.attributeSchema.map((a) => sanitizePlainText(a, 60)).filter(Boolean);
    }

    await category.save();
    if (body.imageUrl !== undefined && oldImageUrl && oldImageUrl !== category.imageUrl) {
      await deleteStoredImage(oldImageUrl);
    }

    await recordAuditLog({
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'category_updated',
      targetType: 'Category',
      targetId: String(category._id),
      req,
    });

    return sendSuccess(res, category, 'Category updated');
  })
);

// Admin: safe category delete (blocks deletion if products or child categories exist unless archived)
router.delete(
  '/:id',
  requireAuth,
  requireRole('admin', 'super_admin'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const category = await CategoryModel.findById(req.params.id);
    if (!category) throw new AppError(404, 'Category not found', 'NOT_FOUND');

    const [productCount, childCount] = await Promise.all([
      ProductModel.countDocuments({
        $or: [{ categoryId: category._id }, { subcategoryId: category._id }],
      }),
      CategoryModel.countDocuments({ parentId: category._id }),
    ]);

    if (productCount > 0 || childCount > 0) {
      throw new AppError(
        409,
        `Cannot delete category while ${productCount} product(s) and ${childCount} subcategory(ies) reference it. Archive/deactivate it or reassign products first.`,
        'CATEGORY_IN_USE'
      );
    }

    await category.deleteOne();
    if (category.imageUrl) {
      await deleteStoredImage(category.imageUrl);
    }

    await recordAuditLog({
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'category_deleted',
      targetType: 'Category',
      targetId: String(req.params.id),
      details: { name: category.name },
      req,
    });

    return sendSuccess(res, { deleted: true }, 'Category deleted');
  })
);

export default router;
