import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { OrderModel } from '../../database/models/Order';
import { ProductModel } from '../../database/models/Product';
import { asyncHandler, validateBody } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest, requireAuth, requireRole } from '../../middleware/authMiddleware';
import { AppError, parsePagination, sendSuccess } from '../../utils/apiResponse';
import { normalizeBdPhone, sanitizePlainText } from '../../utils/sanitize';
import { recordAuditLog } from '../../services/auditService';
import { getIO } from '../../sockets/chatSocket';
import publicOrderRoutes from './order.public.routes';
import {
  bulkDeleteSchema,
  bulkDispatchSchema,
  createOrderSchema,
  dispatchOrderWithCourier,
  dispatchSchema,
  generateOrderNumber,
  isOrderDispatchedOrLocked,
  reconcileRemovedSteadfastOrder,
  removeParcelFromCourier,
  restoreOrderInventoryIfTracked,
  updateOrderSchema,
} from './order.helpers';

const router = Router();

// Public guest checkout endpoint (POST /api/v1/orders/public)
router.use(publicOrderRoutes);

router.get(
  '/',
  requireAuth,
  requireRole('admin', 'super_admin', 'support_staff'),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 20, 100);
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';

    const filter: Record<string, unknown> = {};
    if (status) filter.status = status;
    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { orderNumber: regex },
        { productTitle: regex },
        { variantLabel: regex },
        { customerName: regex },
        { customerPhone: regex },
        { trackingCode: regex },
      ];
    }

    let [orders, filteredTotal, total, pending, dispatched, delivered] = await Promise.all([
      OrderModel.find(filter)
        .populate('productId', 'title slug images stockOptionType stockVariants productCode')
        .populate('courierShipmentId', 'trackingCode consignmentId status provider')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      OrderModel.countDocuments(filter),
      OrderModel.countDocuments(),
      OrderModel.countDocuments({ status: { $in: ['pending', 'confirmed', 'packed'] } }),
      OrderModel.countDocuments({ status: 'dispatched' }),
      OrderModel.countDocuments({ status: 'delivered' }),
    ]);

    // Check dispatched Steadfast parcels sequentially once on refresh (stops immediately on 401/429)
    let anyReverted = false;
    for (const o of orders) {
      const check = await reconcileRemovedSteadfastOrder(o);
      if (check.reverted) anyReverted = true;
      if (check.authOrRateError) break;
    }
    if (anyReverted) {
      [orders, filteredTotal, pending, dispatched] = await Promise.all([
        OrderModel.find(filter)
          .populate('productId', 'title slug images stockOptionType stockVariants productCode')
          .populate('courierShipmentId', 'trackingCode consignmentId status provider')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        OrderModel.countDocuments(filter),
        OrderModel.countDocuments({ status: { $in: ['pending', 'confirmed', 'packed'] } }),
        OrderModel.countDocuments({ status: 'dispatched' }),
      ]);
      getIO()?.to('admin:support').emit('admin:counts_changed');
    }

    return sendSuccess(
      res,
      { orders, summary: { total, pending, dispatched, delivered } },
      'Orders retrieved',
      200,
      { page, limit, total: filteredTotal, totalPages: Math.ceil(filteredTotal / limit) || 1 }
    );
  })
);

router.post(
  '/bulk-dispatch',
  requireAuth,
  requireRole('admin', 'super_admin'),
  validateBody(bulkDispatchSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { orderIds, provider } = req.body as z.infer<typeof bulkDispatchSchema>;
    const validIds = orderIds.filter((id) => Types.ObjectId.isValid(id));
    if (validIds.length === 0) {
      throw new AppError(400, 'No valid order IDs provided', 'INVALID_IDS');
    }

    const orders = await OrderModel.find({ _id: { $in: validIds } });
    let dispatchedCount = 0;
    const skipped: { orderId: string; orderNumber: string; reason: string }[] = [];
    const failed: { orderId: string; orderNumber: string; error: string }[] = [];

    for (const order of orders) {
      if (isOrderDispatchedOrLocked(order)) {
        skipped.push({
          orderId: String(order._id),
          orderNumber: order.orderNumber,
          reason: `Already ${order.status} or dispatched`,
        });
        continue;
      }

      try {
        await dispatchOrderWithCourier({
          order,
          providerChoice: provider,
          actorId: req.auth!.sub,
          actorRole: req.auth!.role,
          req,
        });
        dispatchedCount += 1;
      } catch (err) {
        failed.push({
          orderId: String(order._id),
          orderNumber: order.orderNumber,
          error: (err as Error).message || 'Dispatch failed',
        });
      }
    }

    getIO()?.to('admin:support').emit('admin:counts_changed');

    return sendSuccess(
      res,
      { dispatchedCount, skipped, failed },
      `Dispatched ${dispatchedCount} of ${orders.length} selected order(s)`
    );
  })
);

router.post(
  '/bulk-delete',
  requireAuth,
  requireRole('admin', 'super_admin'),
  validateBody(bulkDeleteSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { orderIds } = req.body as z.infer<typeof bulkDeleteSchema>;
    const validIds = orderIds.filter((id) => Types.ObjectId.isValid(id));
    if (validIds.length === 0) {
      throw new AppError(400, 'No valid order IDs provided', 'INVALID_IDS');
    }

    const orders = await OrderModel.find({ _id: { $in: validIds } }).lean();
    if (orders.length === 0) {
      return sendSuccess(res, { deletedCount: 0 }, 'No matching orders found');
    }

    await OrderModel.deleteMany({ _id: { $in: orders.map((o) => o._id) } });

    await Promise.all(
      orders
        .filter((o) => o.createdBy === null && !['cancelled', 'delivered'].includes(o.status))
        .map((o) => restoreOrderInventoryIfTracked(o.productId, o.quantity))
    );

    await recordAuditLog({
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'admin_orders_bulk_deleted',
      targetType: 'Order',
      targetId: orders.map((o) => String(o._id)).join(',').slice(0, 180),
      details: { count: orders.length, orderNumbers: orders.map((o) => o.orderNumber) },
      req,
    });

    getIO()?.to('admin:support').emit('admin:counts_changed');

    return sendSuccess(res, { deletedCount: orders.length }, `Deleted ${orders.length} selected order(s)`);
  })
);

router.get(
  '/:id',
  requireAuth,
  requireRole('admin', 'super_admin', 'support_staff'),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      throw new AppError(400, 'Invalid order ID', 'INVALID_ID');
    }

    let order = await OrderModel.findById(id)
      .populate(
        'productId',
        'title titleBn slug images price priceType discountType discountValue discountPercent locationDistrict productCode condition availability inventoryQuantity stockOptionType stockVariants'
      )
      .populate(
        'courierShipmentId',
        'provider consignmentId trackingCode status statusHistory codAmount weightKg lastError createdAt updatedAt'
      )
      .lean();

    if (!order) {
      throw new AppError(404, 'Order not found', 'NOT_FOUND');
    }

    const check = await reconcileRemovedSteadfastOrder(order);
    if (check.reverted) {
      order = await OrderModel.findById(id)
        .populate(
          'productId',
          'title titleBn slug images price priceType discountType discountValue discountPercent locationDistrict productCode condition availability inventoryQuantity stockOptionType stockVariants'
        )
        .populate(
          'courierShipmentId',
          'provider consignmentId trackingCode status statusHistory codAmount weightKg lastError createdAt updatedAt'
        )
        .lean();
      if (!order) throw new AppError(404, 'Order not found', 'NOT_FOUND');
      getIO()?.to('admin:support').emit('admin:counts_changed');
    }

    if (!order.seenByAdmin) {
      await OrderModel.updateOne({ _id: order._id }, { $set: { seenByAdmin: true } });
      order.seenByAdmin = true;
      getIO()?.to('admin:support').emit('admin:counts_changed');
    }

    return sendSuccess(res, order, 'Order details retrieved');
  })
);

router.post(
  '/',
  requireAuth,
  requireRole('admin', 'super_admin'),
  validateBody(createOrderSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof createOrderSchema>;
    let validProductId: Types.ObjectId | null = null;
    if (body.productId && Types.ObjectId.isValid(body.productId)) {
      const exists = await ProductModel.exists({ _id: body.productId });
      if (exists) validProductId = new Types.ObjectId(body.productId);
    }

    const totalAmount = Math.max(0, body.unitPrice * body.quantity);
    const codAmount = body.paymentMethod === 'cod' ? body.codAmount ?? totalAmount : 0;
    const orderNumber = generateOrderNumber();

    const order = await OrderModel.create({
      orderNumber,
      productId: validProductId,
      productTitle: sanitizePlainText(body.productTitle, 200),
      quantity: body.quantity,
      unitPrice: body.unitPrice,
      totalAmount,
      customerName: sanitizePlainText(body.customerName, 120),
      customerPhone: normalizeBdPhone(body.customerPhone),
      customerAddress: sanitizePlainText(body.customerAddress, 400),
      customerDistrict: sanitizePlainText(body.customerDistrict, 80),
      paymentMethod: body.paymentMethod,
      codAmount,
      weightKg: body.weightKg,
      notes: body.notes ? sanitizePlainText(body.notes, 500) : undefined,
      seenByAdmin: true,
      createdBy: req.auth!.sub,
    });

    await recordAuditLog({
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'admin_order_created',
      targetType: 'Order',
      targetId: String(order._id),
      details: { orderNumber: order.orderNumber, totalAmount },
      req,
    });

    return sendSuccess(res, order, 'Order created', 201);
  })
);

router.patch(
  '/:id',
  requireAuth,
  requireRole('admin', 'super_admin'),
  validateBody(updateOrderSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof updateOrderSchema>;
    const order = await OrderModel.findById(req.params.id);
    if (!order) throw new AppError(404, 'Order not found', 'NOT_FOUND');

    if (isOrderDispatchedOrLocked(order)) {
      throw new AppError(
        409,
        `Order ${order.orderNumber} is already ${order.status} or dispatched via courier. Status updates are synced automatically via courier webhook.`,
        'ALREADY_DISPATCHED'
      );
    }

    const prevStatus = order.status;
    if (body.status) order.status = body.status;
    if (body.notes !== undefined) order.notes = sanitizePlainText(body.notes, 500);
    await order.save();

    if (body.status === 'cancelled' && prevStatus !== 'cancelled' && order.createdBy === null) {
      await restoreOrderInventoryIfTracked(order.productId, order.quantity);
    }

    await recordAuditLog({
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'admin_order_updated',
      targetType: 'Order',
      targetId: String(order._id),
      details: { orderNumber: order.orderNumber, prevStatus, newStatus: order.status },
      req,
    });

    return sendSuccess(res, order, 'Order updated');
  })
);

router.post(
  '/:id/dispatch',
  requireAuth,
  requireRole('admin', 'super_admin'),
  validateBody(dispatchSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof dispatchSchema>;
    const order = await OrderModel.findById(req.params.id);
    if (!order) throw new AppError(404, 'Order not found', 'NOT_FOUND');

    const { order: updatedOrder, shipment } = await dispatchOrderWithCourier({
      order,
      providerChoice: body.provider,
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      req,
    });

    getIO()?.to('admin:support').emit('admin:counts_changed');

    return sendSuccess(res, { order: updatedOrder, shipment }, 'Order dispatched via courier', 201);
  })
);

router.post(
  '/:id/remove-parcel',
  requireAuth,
  requireRole('admin', 'super_admin'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const order = await OrderModel.findById(req.params.id);
    if (!order) throw new AppError(404, 'Order not found', 'NOT_FOUND');

    const reason =
      typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 300) : undefined;
    const { order: updatedOrder, result } = await removeParcelFromCourier({
      order,
      reason,
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      req,
    });

    getIO()?.to('admin:support').emit('admin:counts_changed');
    getIO()?.to('admin:support').emit('order:updated', {
      orderId: String(order._id),
      status: 'pending',
    });

    return sendSuccess(res, { order: updatedOrder, result }, result.message);
  })
);

router.delete(
  '/:id',
  requireAuth,
  requireRole('admin', 'super_admin'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const order = await OrderModel.findByIdAndDelete(req.params.id).lean();
    if (!order) throw new AppError(404, 'Order not found', 'NOT_FOUND');

    if (order.createdBy === null && !['cancelled', 'delivered'].includes(order.status)) {
      await restoreOrderInventoryIfTracked(order.productId, order.quantity);
    }

    await recordAuditLog({
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'admin_order_deleted',
      targetType: 'Order',
      targetId: String(order._id),
      details: { orderNumber: order.orderNumber, status: order.status },
      req,
    });

    getIO()?.to('admin:support').emit('admin:counts_changed');

    return sendSuccess(res, { deleted: true }, 'Order deleted');
  })
);

export default router;
