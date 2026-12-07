import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { OrderModel } from '../../database/models/Order';
import { ProductModel } from '../../database/models/Product';
import { CourierShipmentModel } from '../../database/models/CourierShipment';
import { asyncHandler, validateBody } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest, requireAuth, requireRole } from '../../middleware/authMiddleware';
import { AppError, parsePagination, sendSuccess } from '../../utils/apiResponse';
import { isValidBdPhone, normalizeBdPhone, sanitizePlainText } from '../../utils/sanitize';
import { getCourierProvider } from '../couriers/courierProvider';
import { recordAuditLog } from '../../services/auditService';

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
        .populate('courierShipmentId', 'trackingCode courierStatus provider')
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
