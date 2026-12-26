import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { OrderModel } from '../../database/models/Order';
import { ProductModel } from '../../database/models/Product';
import { NotificationModel } from '../../database/models/Notification';
import { UserModel } from '../../database/models/User';
import { asyncHandler, validateBody } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest, requireAuth, requireRole } from '../../middleware/authMiddleware';
import { inquiryRateLimiter } from '../../middleware/securityMiddleware';
import { AppError, parsePagination, sendSuccess } from '../../utils/apiResponse';
import { normalizeBdPhone, sanitizePlainText } from '../../utils/sanitize';
import { recordAuditLog } from '../../services/auditService';
import { activePublicFilter } from '../products/product.routes';
import { getIO, isAdminOnline } from '../../sockets/chatSocket';
import { sendAdminWebPush } from '../notifications/push.service';
import {
  bulkDeleteSchema,
  bulkDispatchSchema,
  createOrderSchema,
  dispatchOrderWithCourier,
  dispatchSchema,
  generateOrderNumber,
  isOrderDispatchedOrLocked,
  publicOrderSchema,
  restoreOrderInventoryIfTracked,
  updateOrderSchema,
} from './order.helpers';

const router = Router();

router.post(
  '/public',
  inquiryRateLimiter,
  validateBody(publicOrderSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof publicOrderSchema>;

    if (body.website && body.website.trim().length > 0) {
      return sendSuccess(res, { received: true }, 'Order received', 202);
    }

    const query: Record<string, unknown> = { ...activePublicFilter(), ownershipType: 'admin' };
    if (body.productId && Types.ObjectId.isValid(body.productId)) {
      query._id = body.productId;
    } else if (body.productSlug) {
      query.slug = body.productSlug.trim();
    } else {
      throw new AppError(400, 'Product reference is required', 'PRODUCT_REQUIRED');
    }

    const product = await ProductModel.findOne(query).lean();
    if (!product) {
      throw new AppError(404, 'Official product not found or unavailable for direct checkout', 'PRODUCT_NOT_FOUND');
    }

    if (product.priceType === 'on_request' || (product.listingType !== 'donate' && product.price == null)) {
      throw new AppError(
        400,
        'Price on request items cannot be ordered via direct checkout. Please chat with DeyNey.',
        'PRICE_ON_REQUEST_UNORDERABLE'
      );
    }

    if (product.availability === 'out_of_stock' || product.availability === 'discontinued') {
      throw new AppError(400, 'This product is currently out of stock or unavailable', 'PRODUCT_OUT_OF_STOCK');
    }

    if (product.deliveryAvailable === false) {
      throw new AppError(400, 'Delivery is not enabled for this listing', 'DELIVERY_UNAVAILABLE');
    }

    let decrementedStock = false;
    if (typeof product.inventoryQuantity === 'number') {
      const updatedProd = await ProductModel.findOneAndUpdate(
        { _id: product._id, inventoryQuantity: { $gte: body.quantity } },
        { $inc: { inventoryQuantity: -body.quantity } },
        { new: true }
      ).lean();
      if (!updatedProd) {
        throw new AppError(400, 'Requested quantity exceeds available stock', 'INSUFFICIENT_STOCK');
      }
      decrementedStock = true;
      if (updatedProd.inventoryQuantity === 0 && updatedProd.availability === 'in_stock') {
        await ProductModel.updateOne({ _id: product._id }, { $set: { availability: 'out_of_stock' } });
      }
    }

    const basePrice = product.listingType === 'donate' ? 0 : Math.max(0, Number(product.price ?? 0));
    let unitPrice = basePrice;
    if (basePrice > 0) {
      if (product.discountType === 'fixed' && product.discountValue && product.discountValue > 0) {
        unitPrice = Math.max(0, Math.round(basePrice - product.discountValue));
      } else if (product.discountPercent && product.discountPercent > 0) {
        unitPrice = Math.max(0, Math.round(basePrice * (1 - product.discountPercent / 100)));
      }
    }

    const isDhakaCity =
      body.customerDivision.trim().toLowerCase() === 'dhaka' &&
      body.customerArea.trim().toLowerCase() === 'dhaka';
    const effectiveDeliveryZone: 'inside_dhaka' | 'outside_dhaka' = isDhakaCity
      ? 'inside_dhaka'
      : 'outside_dhaka';
    const deliveryRate = effectiveDeliveryZone === 'inside_dhaka' ? 60 : 120;
    const deliveryFee = deliveryRate;
    const totalAmount = Math.max(0, unitPrice * body.quantity + deliveryFee);
    const orderNumber = generateOrderNumber();

    const matchedVariant = Array.isArray(product.stockVariants)
      ? product.stockVariants.find(
          (v) => body.variantId && v._id && String(v._id) === body.variantId
        ) ||
        product.stockVariants.find((v) => {
          const formatted = v.color ? `${v.label} · ${v.color}` : v.label;
          return body.variantLabel && formatted === body.variantLabel;
        })
      : undefined;
    const resolvedVariantColor =
      body.variantColor?.trim() ||
      (matchedVariant
        ? product.stockOptionType === 'color'
          ? matchedVariant.label
          : matchedVariant.color
        : undefined);
    const resolvedVariantLabel =
      body.variantLabel?.trim() ||
      (matchedVariant
        ? matchedVariant.color
          ? `${matchedVariant.label} · ${matchedVariant.color}`
          : matchedVariant.label
        : undefined);
    const resolvedOptionType =
      body.variantOptionType?.trim() ||
      (product.stockOptionType && product.stockOptionType !== 'simple'
        ? product.stockOptionType
        : undefined);

    const isBkash = body.paymentMethod === 'bkash' && Boolean(body.bkashDetails);
    const sanitizedBkashDetails = isBkash
      ? {
          senderNumber: normalizeBdPhone(body.bkashDetails!.senderNumber),
          amount: Math.max(0, Number(body.bkashDetails!.amount)),
          transactionId: sanitizePlainText(body.bkashDetails!.transactionId, 80),
          ...(body.bkashDetails!.screenshotUrl?.trim()
            ? { screenshotUrl: body.bkashDetails!.screenshotUrl.trim() }
            : {}),
        }
      : null;
    const codAmount = isBkash
      ? Math.max(0, totalAmount - sanitizedBkashDetails!.amount)
      : totalAmount;

    let order;
    try {
      order = await OrderModel.create({
        orderNumber,
        productId: product._id,
        productTitle: product.title,
        variantId: body.variantId?.trim() || (matchedVariant?._id ? String(matchedVariant._id) : null),
        variantLabel: resolvedVariantLabel ? sanitizePlainText(resolvedVariantLabel, 140) : null,
        variantColor: resolvedVariantColor ? sanitizePlainText(resolvedVariantColor, 60) : null,
        variantOptionType: resolvedOptionType ? sanitizePlainText(resolvedOptionType, 40) : null,
        quantity: body.quantity,
        unitPrice,
        totalAmount,
        customerName: sanitizePlainText(body.customerName, 120),
        customerPhone: normalizeBdPhone(body.customerPhone),
        customerEmail: body.customerEmail?.trim() || undefined,
        customerDivision: sanitizePlainText(body.customerDivision, 60),
        customerArea: sanitizePlainText(body.customerArea, 120),
        customerDistrict: sanitizePlainText(body.customerArea, 80),
        customerAddress: sanitizePlainText(body.customerAddress, 400),
        deliveryZone: effectiveDeliveryZone,
        deliveryFee,
        paymentMethod: isBkash ? 'bkash' : 'cod',
        codAmount,
        bkashDetails: sanitizedBkashDetails,
        weightKg: 0.5,
        notes: body.notes ? sanitizePlainText(body.notes, 500) : undefined,
        seenByAdmin: false,
        createdBy: null,
      });
    } catch (err) {
      if (decrementedStock) {
        await ProductModel.updateOne(
          { _id: product._id },
          { $inc: { inventoryQuantity: body.quantity }, $set: { availability: product.availability } }
        ).catch(() => undefined);
      }
      throw err;
    }

    const admins = await UserModel.find({ role: { $in: ['admin', 'super_admin'] }, status: 'active' })
      .select('_id role')
      .lean();
    if (admins.length > 0) {
      await NotificationModel.insertMany(
        admins.map((a) => ({
          recipientUserId: a._id,
          recipientRole: a.role,
          type: 'new_order',
          title: 'New Customer Order Placed',
          message: `${order.orderNumber}: ${order.customerName} ordered ${order.quantity}x ${order.productTitle} (৳${order.totalAmount})${isBkash ? ` · bKash TrxID: ${sanitizedBkashDetails!.transactionId}` : ''}`,
          link: `/admin/orders/${String(order._id)}`,
        }))
      );
    }

    getIO()?.to('admin:support').emit('order:new', {
      id: String(order._id),
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      productTitle: order.productTitle,
      quantity: order.quantity,
      totalAmount: order.totalAmount,
      createdAt: order.createdAt,
    });
    getIO()?.to('admin:support').emit('admin:counts_changed');

    if (!isAdminOnline()) {
      void sendAdminWebPush({
        title: `New Order · ${order.orderNumber}`,
        body: `${order.customerName} · ${order.productTitle} × ${order.quantity} (৳${order.totalAmount})`,
        url: `/admin/orders/${String(order._id)}`,
        tag: `order-${String(order._id)}`,
      });
    }

    return sendSuccess(
      res,
      {
        orderNumber: order.orderNumber,
        productTitle: order.productTitle,
        quantity: order.quantity,
        unitPrice,
        basePrice,
        deliveryFee,
        totalAmount: order.totalAmount,
        paymentMethod: order.paymentMethod,
        status: order.status,
      },
      'Order confirmed',
      201
    );
  })
);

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

    const [orders, filteredTotal, total, pending, dispatched, delivered] = await Promise.all([
      OrderModel.find(filter)
        .populate('productId', 'title slug images stockOptionType stockVariants productCode')
        .populate('courierShipmentId', 'trackingCode status provider')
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

    return sendSuccess(
      res,
      {
        orders,
        summary: { total, pending, dispatched, delivered },
      },
      'Orders retrieved',
      200,
      {
        page,
        limit,
        total: filteredTotal,
        totalPages: Math.ceil(filteredTotal / limit) || 1,
      }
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

    return sendSuccess(
      res,
      { deletedCount: orders.length },
      `Deleted ${orders.length} selected order(s)`
    );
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

    const order = await OrderModel.findById(id)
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
