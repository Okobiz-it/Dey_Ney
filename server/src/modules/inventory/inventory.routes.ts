import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { ProductModel } from '../../database/models/Product';
import { InventoryLogModel } from '../../database/models/InventoryLog';
import { asyncHandler, validateBody } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest, isAdminRole, requireAuth } from '../../middleware/authMiddleware';
import { AppError, parsePagination, sendSuccess } from '../../utils/apiResponse';
import { sanitizePlainText } from '../../utils/sanitize';

const router = Router();

const adjustInventorySchema = z.object({
  inventoryQuantity: z.number().int().min(0).nullable().optional(),
  delta: z.number().int().optional(),
  availability: z.enum(['in_stock', 'out_of_stock', 'made_to_order', 'discontinued']),
  lowStockThreshold: z.number().int().min(0).optional(),
  reason: z.string().max(400).optional(),
});

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 50, 100);
    const filter: Record<string, unknown> = {};

    if (!isAdminRole(req.auth!.role)) {
      filter.vendorId = new Types.ObjectId(req.auth!.vendorId!);
      filter.ownershipType = 'vendor';
    } else if (req.query.scope !== 'all') {
      filter.ownershipType = 'admin';
    }

    if (req.query.lowStock === 'true') {
      filter.inventoryQuantity = { $ne: null };
      filter.$expr = { $lte: ['$inventoryQuantity', '$lowStockThreshold'] };
    }
    if (typeof req.query.availability === 'string' && req.query.availability) {
      filter.availability = req.query.availability;
    }
    if (typeof req.query.q === 'string' && req.query.q.trim()) {
      filter.title = new RegExp(req.query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    }

    const baseAdminScope = isAdminRole(req.auth!.role)
      ? req.query.scope === 'all'
        ? {}
        : { ownershipType: 'admin' }
      : { vendorId: new Types.ObjectId(req.auth!.vendorId!), ownershipType: 'vendor' };

    const [items, total, allScopeItems] = await Promise.all([
      ProductModel.find(filter)
        .select('title slug ownershipType vendorId sellerInfo availability inventoryQuantity lowStockThreshold status price priceType categoryId updatedAt')
        .populate('categoryId', 'name slug')
        .sort({ inventoryQuantity: 1, updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      ProductModel.countDocuments(filter),
      ProductModel.find(baseAdminScope)
        .select('availability inventoryQuantity lowStockThreshold')
        .lean(),
    ]);

    const summary = allScopeItems.reduce(
      (acc, p) => {
        acc.totalProducts += 1;
        if (typeof p.inventoryQuantity === 'number') {
          acc.trackedProducts += 1;
          acc.totalUnits += p.inventoryQuantity;
          if (p.inventoryQuantity <= (p.lowStockThreshold ?? 5)) acc.lowStockCount += 1;
        }
        if (p.availability === 'in_stock') acc.inStockCount += 1;
        if (p.availability === 'out_of_stock') acc.outOfStockCount += 1;
        return acc;
      },
      {
        totalProducts: 0,
        trackedProducts: 0,
        totalUnits: 0,
        inStockCount: 0,
        lowStockCount: 0,
        outOfStockCount: 0,
      }
    );

    return sendSuccess(res, items, 'Inventory items retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
      summary,
    });
  })
);

router.patch(
  '/:productId',
  requireAuth,
  validateBody(adjustInventorySchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof adjustInventorySchema>;
    const product = await ProductModel.findById(req.params.productId);
    if (!product) throw new AppError(404, 'Product not found', 'NOT_FOUND');

    if (req.auth!.role === 'support_staff') {
      throw new AppError(403, 'Support staff cannot modify inventory records', 'FORBIDDEN');
    }

    if (!isAdminRole(req.auth!.role)) {
      if (req.auth!.vendorStatus !== 'active') {
        throw new AppError(403, 'Active vendor required', 'VENDOR_PENDING_APPROVAL');
      }
      if (product.ownershipType !== 'vendor' || String(product.vendorId) !== req.auth!.vendorId) {
        throw new AppError(403, 'Cannot update inventory for another seller', 'FORBIDDEN');
      }
    }

    const prevQty = product.inventoryQuantity;
    const prevAvail = product.availability;

    if (typeof body.delta === 'number') {
      const current = product.inventoryQuantity ?? 0;
      product.inventoryQuantity = Math.max(0, current + body.delta);
    } else if (body.inventoryQuantity !== undefined) {
      product.inventoryQuantity = body.inventoryQuantity;
    }

    product.availability = body.availability;
    if (body.lowStockThreshold !== undefined) {
      product.lowStockThreshold = body.lowStockThreshold;
    }

    // Automatically keep availability in sync with tracked numeric stock
    if (product.inventoryQuantity === 0 && product.availability === 'in_stock') {
      product.availability = 'out_of_stock';
    } else if (
      typeof product.inventoryQuantity === 'number' &&
      product.inventoryQuantity > 0 &&
      product.availability === 'out_of_stock' &&
      body.availability === 'out_of_stock' &&
      typeof body.delta === 'number' &&
      body.delta > 0
    ) {
      product.availability = 'in_stock';
    }

    await product.save();

    await InventoryLogModel.create({
      productId: product._id,
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      previousQuantity: prevQty,
      newQuantity: product.inventoryQuantity,
      previousAvailability: prevAvail,
      newAvailability: product.availability,
      reason: body.reason ? sanitizePlainText(body.reason, 400) : 'Manual inventory adjustment',
    });

    return sendSuccess(res, product, 'Inventory updated');
  })
);

router.get(
  '/:productId/logs',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const product = await ProductModel.findById(req.params.productId).select('vendorId ownershipType').lean();
    if (!product) throw new AppError(404, 'Product not found', 'NOT_FOUND');
    if (!isAdminRole(req.auth!.role) && String(product.vendorId) !== req.auth!.vendorId) {
      throw new AppError(403, 'Forbidden', 'FORBIDDEN');
    }

    const actorFields = isAdminRole(req.auth!.role) ? 'name email role' : 'role';
    const logs = await InventoryLogModel.find({ productId: req.params.productId })
      .populate('actorId', actorFields)
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    return sendSuccess(res, logs, 'Inventory logs retrieved');
  })
);

export default router;
