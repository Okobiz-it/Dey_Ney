import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { OrderModel } from '../../database/models/Order';
import { ProductModel } from '../../database/models/Product';
import { CourierShipmentModel } from '../../database/models/CourierShipment';
import { NotificationModel } from '../../database/models/Notification';
import { UserModel } from '../../database/models/User';
import { asyncHandler, validateBody } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest, requireAuth, requireRole } from '../../middleware/authMiddleware';
import { inquiryRateLimiter } from '../../middleware/securityMiddleware';
import { AppError, parsePagination, sendSuccess } from '../../utils/apiResponse';
import { isValidBdPhone, normalizeBdPhone, sanitizePlainText } from '../../utils/sanitize';
import { getCourierProvider } from '../couriers/courierProvider';
import { recordAuditLog } from '../../services/auditService';
import { activePublicFilter } from '../products/product.routes';

const router = Router();

const createOrderSchema = z.object({
  productId: z.string().optional(),
  productTitle: z.string().min(2).max(200),
  quantity: z.number().int().min(1).max(1000).default(1),
  unitPrice: z.number().min(0).default(0),
  customerName: z.string().min(2).max(120),
  customerPhone: z.string().refine(isValidBdPhone, 'Invalid Bangladeshi phone number'),
  customerAddress: z.string().min(5).max(400),
  customerDistrict: z.string().min(2).max(80).default('Dhaka'),
  paymentMethod: z.enum(['cod', 'paid']).default('cod'),
  codAmount: z.number().min(0).optional(),
  weightKg: z.number().min(0.1).max(100).default(0.5),
  notes: z.string().max(500).optional(),
});

const updateOrderSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'packed', 'dispatched', 'delivered', 'cancelled']).optional(),
  notes: z.string().max(500).optional(),
});

const dispatchSchema = z.object({
  provider: z.enum(['auto', 'steadfast', 'pathao']).default('auto'),
});

const publicOrderSchema = z.object({
  productSlug: z.string().min(1).max(200).optional(),
  productId: z.string().optional(),
  quantity: z.number().int().min(1).max(50).default(1),
  customerName: z.string().min(2).max(120),
  customerPhone: z.string().refine(isValidBdPhone, 'Please enter a valid Bangladeshi mobile number (e.g. 017XXXXXXXX)'),
  customerEmail: z.string().email().max(160).optional().or(z.literal('')),
  customerDivision: z.string().min(2).max(60),
  customerArea: z.string().min(2).max(120),
  customerAddress: z.string().min(5).max(400),
  deliveryZone: z.enum(['inside_dhaka', 'outside_dhaka']),
  paymentMethod: z.enum(['cod']).default('cod'),
  notes: z.string().max(500).optional(),
  website: z.string().max(100).optional(),
});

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

    // Atomically check and decrement tracked inventory before creating order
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

    // Derive delivery zone server-side from division & district so buyers cannot spoof inside-Dhaka rates
    const isDhakaCity =
      body.customerDivision.trim().toLowerCase() === 'dhaka' &&
      body.customerArea.trim().toLowerCase() === 'dhaka';
    const effectiveDeliveryZone: 'inside_dhaka' | 'outside_dhaka' = isDhakaCity
      ? 'inside_dhaka'
      : 'outside_dhaka';
    const deliveryRate = effectiveDeliveryZone === 'inside_dhaka' ? 60 : 120;
    const deliveryFee = deliveryRate * body.quantity;
    const totalAmount = Math.max(0, unitPrice * body.quantity + deliveryFee);
    const orderNumber = `DN-${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 89)}`;

    let order;
    try {
      order = await OrderModel.create({
        orderNumber,
        productId: product._id,
        productTitle: product.title,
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
        paymentMethod: 'cod',
        codAmount: totalAmount,
        weightKg: 0.5,
        notes: body.notes ? sanitizePlainText(body.notes, 500) : undefined,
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
          message: `${order.orderNumber}: ${order.customerName} ordered ${order.quantity}x ${order.productTitle} (৳${order.totalAmount})`,
          link: '/admin/orders',
        }))
      );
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
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    const filter: Record<string, unknown> = {};
    if (status) filter.status = status;
    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { orderNumber: regex },
        { productTitle: regex },
        { customerName: regex },
        { customerPhone: regex },
        { trackingCode: regex },
      ];
    }

    const [orders, filteredTotal, total, pending, dispatched, delivered] = await Promise.all([
      OrderModel.find(filter)
        .populate('productId', 'title slug images')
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
    const orderNumber = `DN-${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 89)}`;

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

    if (order.courierShipmentId || ['dispatched', 'delivered', 'cancelled'].includes(order.status)) {
      throw new AppError(
        409,
        `Order ${order.orderNumber} is already ${order.status} or linked to a courier shipment`,
        'ALREADY_DISPATCHED'
      );
    }

    if (body.status) order.status = body.status;
    if (body.notes !== undefined) order.notes = sanitizePlainText(body.notes, 500);
    await order.save();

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

    if (order.courierShipmentId || ['dispatched', 'delivered', 'cancelled'].includes(order.status)) {
      throw new AppError(
        409,
        `Order ${order.orderNumber} is already ${order.status} or linked to a courier shipment`,
        'ALREADY_DISPATCHED'
      );
    }

    const provider = getCourierProvider(body.provider);
    if (!provider.isConfigured()) {
      throw new AppError(
        503,
        'Selected courier provider credentials are not configured in server/.env. Set STEADFAST_API_KEY/SECRET or PATHAO_* credentials to dispatch.',
        'COURIER_NOT_CONFIGURED'
      );
    }

    const shipment = await CourierShipmentModel.create({
      provider: provider.providerName as 'steadfast' | 'pathao',
      idempotencyKey: `order-${String(order._id)}-${Date.now().toString(36)}`,
      referenceType: 'manual',
      referenceId: order.orderNumber,
      productId: order.productId || null,
      createdBy: req.auth!.sub,
      recipientName: order.customerName,
      recipientPhone: order.customerPhone,
      recipientAddress: order.customerAddress,
      recipientDistrict: order.customerDistrict,
      codAmount: order.codAmount,
      weightKg: order.weightKg,
      note: order.notes || `Order ${order.orderNumber} (${order.productTitle})`,
      status: 'created',
      statusHistory: [{ status: 'created', message: 'Submitting to courier provider', timestamp: new Date() }],
    });

    try {
      const dispatchRes = await provider.createShipment({
        idempotencyKey: shipment.idempotencyKey,
        recipientName: order.customerName,
        recipientPhone: order.customerPhone,
        recipientAddress: order.customerAddress,
        recipientDistrict: order.customerDistrict,
        codAmount: order.codAmount,
        weightKg: order.weightKg,
        note: order.notes,
      });

      shipment.consignmentId = dispatchRes.consignmentId;
      shipment.trackingCode = dispatchRes.trackingCode;
      shipment.status = dispatchRes.status;
      shipment.statusHistory.push({
        status: dispatchRes.status,
        message: `Booked via ${provider.providerName} (${dispatchRes.rawStatus})`,
        timestamp: new Date(),
      });
      await shipment.save();

      order.courierShipmentId = shipment._id as Types.ObjectId;
      order.courierProvider = provider.providerName as 'steadfast' | 'pathao';
      order.trackingCode = dispatchRes.trackingCode;
      order.courierStatus = dispatchRes.status;
      order.status = 'dispatched';
      await order.save();

      await recordAuditLog({
        actorId: req.auth!.sub,
        actorRole: req.auth!.role,
        action: 'admin_order_dispatched',
        targetType: 'Order',
        targetId: String(order._id),
        details: { provider: provider.providerName, trackingCode: dispatchRes.trackingCode },
        req,
      });

      return sendSuccess(res, { order, shipment }, 'Order dispatched via courier', 201);
    } catch (err) {
      shipment.status = 'failed';
      shipment.lastError = (err as Error).message;
      shipment.statusHistory.push({
        status: 'failed',
        message: (err as Error).message,
        timestamp: new Date(),
      });
      await shipment.save();
      throw err;
    }
  })
);

router.delete(
  '/:id',
  requireAuth,
  requireRole('admin', 'super_admin'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const order = await OrderModel.findByIdAndDelete(req.params.id).lean();
    if (!order) throw new AppError(404, 'Order not found', 'NOT_FOUND');
    return sendSuccess(res, { deleted: true }, 'Order deleted');
  })
);

export default router;
