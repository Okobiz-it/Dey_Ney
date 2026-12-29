import { Request, Router } from 'express';
import { z } from 'zod';
import { CourierShipmentModel } from '../../database/models/CourierShipment';
import { OrderModel } from '../../database/models/Order';
import { asyncHandler, validateBody } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest, requireAuth, requireRole } from '../../middleware/authMiddleware';
import { AppError, parsePagination, sendSuccess } from '../../utils/apiResponse';
import { isValidBdPhone, normalizeBdPhone, sanitizePlainText } from '../../utils/sanitize';
import {
  SteadfastCourierProvider,
  getCourierIntegrationsStatus,
  getCourierProvider,
  mapSteadfastDeliveryStatus,
} from './courierProvider';
import { recordAuditLog } from '../../services/auditService';
import { getIO } from '../../sockets/chatSocket';
import { env } from '../../config/env';

const router = Router();

const createShipmentSchema = z.object({
  idempotencyKey: z.string().min(6).max(100),
  provider: z.enum(['auto', 'steadfast' /* , 'pathao' */]).default('steadfast'),
  referenceType: z.enum(['inquiry', 'manual']).default('manual'),
  referenceId: z.string().max(100).optional(),
  productId: z.string().optional(),
  vendorId: z.string().optional(),
  recipientName: z.string().min(2).max(120),
  recipientPhone: z.string().refine(isValidBdPhone, 'Invalid Bangladeshi phone number'),
  recipientAddress: z.string().min(5).max(400),
  recipientDistrict: z.string().min(2).max(80),
  codAmount: z.number().min(0).default(0),
  weightKg: z.number().min(0.1).max(100).default(0.5),
  note: z.string().max(500).optional(),
});

router.get(
  '/status',
  requireAuth,
  requireRole('admin', 'super_admin', 'support_staff'),
  asyncHandler(async (_req, res) => {
    const integrations = getCourierIntegrationsStatus();
    return sendSuccess(
      res,
      {
        provider: integrations.activeProvider,
        configured: integrations.configured,
        providers: integrations.providers,
        hasWebhookSecret: Boolean(env.COURIER_WEBHOOK_SECRET),
        message: integrations.configured
          ? `Courier integration ready (${integrations.activeProvider.toUpperCase()}).`
          : 'Set STEADFAST_API_KEY / STEADFAST_API_SECRET in server/.env to enable live courier dispatch.',
      },
      'Courier configuration status retrieved'
    );
  })
);

router.get(
  '/steadfast/ping',
  requireAuth,
  requireRole('admin', 'super_admin', 'support_staff'),
  asyncHandler(async (_req, res) => {
    const steadfast = new SteadfastCourierProvider();
    const result = await steadfast.ping();
    return sendSuccess(res, result, result.ok ? 'Steadfast API reachable' : 'Steadfast ping failed');
  })
);

router.get(
  '/steadfast/balance',
  requireAuth,
  requireRole('admin', 'super_admin'),
  asyncHandler(async (_req, res) => {
    const steadfast = new SteadfastCourierProvider();
    const balance = await steadfast.getBalance();
    return sendSuccess(res, balance, 'Steadfast balance retrieved');
  })
);

router.get(
  '/shipments',
  requireAuth,
  requireRole('admin', 'super_admin', 'support_staff'),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 20, 100);
    const [shipments, total] = await Promise.all([
      CourierShipmentModel.find()
        .populate('productId', 'title slug')
        .populate('vendorId', 'businessName')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      CourierShipmentModel.countDocuments(),
    ]);
    return sendSuccess(res, shipments, 'Shipments retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  })
);

router.post(
  '/shipments',
  requireAuth,
  requireRole('admin', 'super_admin'),
  validateBody(createShipmentSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof createShipmentSchema>;

    // Idempotency guard
    const existing = await CourierShipmentModel.findOne({ idempotencyKey: body.idempotencyKey }).lean();
    if (existing) {
      return sendSuccess(res, existing, 'Existing shipment returned for idempotency key');
    }

    const provider = getCourierProvider(body.provider);
    if (!provider.isConfigured()) {
      throw new AppError(
        503,
        'Selected courier provider credentials are not configured in server/.env. Cannot dispatch live shipment without provider credentials.',
        'COURIER_NOT_CONFIGURED'
      );
    }

    const shipment = await CourierShipmentModel.create({
      provider: provider.providerName,
      idempotencyKey: body.idempotencyKey,
      referenceType: body.referenceType,
      referenceId: body.referenceId,
      productId: body.productId || null,
      vendorId: body.vendorId || null,
      createdBy: req.auth!.sub,
      recipientName: sanitizePlainText(body.recipientName, 120),
      recipientPhone: normalizeBdPhone(body.recipientPhone),
      recipientAddress: sanitizePlainText(body.recipientAddress, 400),
      recipientDistrict: sanitizePlainText(body.recipientDistrict, 80),
      codAmount: body.codAmount,
      weightKg: body.weightKg,
      note: body.note ? sanitizePlainText(body.note, 500) : undefined,
      status: 'created',
      statusHistory: [{ status: 'created', message: 'Submitting to courier provider', timestamp: new Date() }],
    });

    try {
      const result = await provider.createShipment({
        idempotencyKey: body.idempotencyKey,
        recipientName: shipment.recipientName,
        recipientPhone: shipment.recipientPhone,
        recipientAddress: shipment.recipientAddress,
        recipientDistrict: shipment.recipientDistrict,
        codAmount: shipment.codAmount,
        weightKg: shipment.weightKg,
        note: shipment.note,
      });

      shipment.consignmentId = result.consignmentId;
      shipment.trackingCode = result.trackingCode;
      shipment.status = result.status;
      shipment.statusHistory.push({
        status: result.status,
        message: `Booked via ${provider.providerName} (${result.rawStatus})`,
        timestamp: new Date(),
      });
      await shipment.save();

      await recordAuditLog({
        actorId: req.auth!.sub,
        actorRole: req.auth!.role,
        action: 'courier_shipment_created',
        targetType: 'CourierShipment',
        targetId: String(shipment._id),
        details: { trackingCode: shipment.trackingCode, provider: provider.providerName },
        req,
      });

      return sendSuccess(res, shipment, 'Courier shipment created', 201);
    } catch (err) {
      shipment.status = 'failed';
      shipment.lastError = (err as Error).message;
      shipment.statusHistory.push({
        status: 'failed',
        message: (err as Error).message,
        timestamp: new Date(),
      });
      await shipment.save();
      throw new AppError(502, (err as Error).message, 'COURIER_BOOKING_FAILED');
    }
  })
);

router.post(
  '/shipments/:id/sync',
  requireAuth,
  requireRole('admin', 'super_admin', 'support_staff'),
  asyncHandler(async (req, res) => {
    const shipment = await CourierShipmentModel.findById(req.params.id);
    if (!shipment) throw new AppError(404, 'Shipment not found', 'NOT_FOUND');

    const preferred =
      shipment.provider === 'steadfast' ? 'steadfast' : 'auto';
    // Pathao temporarily disabled:
    // const preferred = shipment.provider === 'pathao' ? 'pathao' : shipment.provider === 'steadfast' ? 'steadfast' : 'auto';
    const provider = getCourierProvider(preferred);
    if (!provider.isConfigured() || !shipment.trackingCode) {
      throw new AppError(503, 'Courier provider not configured or tracking code missing', 'COURIER_NOT_CONFIGURED');
    }

    const statusRes = await provider.getShipmentStatus(shipment.trackingCode);
    if (statusRes.status !== shipment.status) {
      shipment.status = statusRes.status;
      shipment.statusHistory.push({
        status: statusRes.status,
        message: `Synced from provider: ${statusRes.rawStatus}`,
        timestamp: new Date(),
      });
      await shipment.save();
    }

    // Keep linked Order status and courierStatus synchronized
    const mappedOrderStatus =
      statusRes.status === 'delivered'
        ? 'delivered'
        : statusRes.status === 'cancelled'
        ? 'cancelled'
        : statusRes.status === 'in_transit'
        ? 'dispatched'
        : undefined;
    await OrderModel.updateOne(
      { courierShipmentId: shipment._id },
      {
        $set: {
          courierStatus: statusRes.status,
          ...(mappedOrderStatus ? { status: mappedOrderStatus } : {}),
        },
      }
    );

    getIO()?.to('admin:support').emit('order:updated', {
      shipmentId: String(shipment._id),
      courierStatus: statusRes.status,
      status: mappedOrderStatus,
    });

    return sendSuccess(res, shipment, 'Shipment status synced');
  })
);

router.post(
  '/webhooks/:provider',
  asyncHandler(async (req, res) => {
    const reqProv = String(req.params.provider || '').toLowerCase();
    if (!['steadfast' /* , 'pathao' */].includes(reqProv)) {
      throw new AppError(400, 'Unsupported courier webhook provider', 'INVALID_PROVIDER');
    }
    if (!env.COURIER_WEBHOOK_SECRET) {
      throw new AppError(503, 'Webhook secret not configured', 'WEBHOOK_NOT_CONFIGURED');
    }
    const provider = getCourierProvider(reqProv as 'steadfast');
    const sigHeader = req.headers['x-courier-signature'] as string | undefined;
      // Pathao temporarily disabled: || (req.headers['x-pathao-signature'] as string | undefined);
    const rawBody = (req as Request & { rawBody?: string }).rawBody ?? JSON.stringify(req.body);
    if (!provider.verifyWebhookSignature || !provider.verifyWebhookSignature(rawBody, sigHeader)) {
      throw new AppError(401, 'Invalid webhook signature', 'INVALID_SIGNATURE');
    }

    const trackingCode = typeof req.body?.tracking_code === 'string' ? req.body.tracking_code : '';
    const newStatus = typeof req.body?.status === 'string' ? req.body.status : '';
    if (!trackingCode || !newStatus) {
      throw new AppError(400, 'Invalid webhook payload', 'INVALID_PAYLOAD');
    }

    const shipment = await CourierShipmentModel.findOne({
      trackingCode,
      provider: provider.providerName,
    });
    if (shipment) {
      const mapped = mapSteadfastDeliveryStatus(newStatus);

      if (shipment.status !== mapped) {
        shipment.status = mapped;
        shipment.statusHistory.push({
          status: mapped,
          message: `Webhook status update: ${newStatus}`,
          timestamp: new Date(),
        });
        await shipment.save();
      }

      const nextOrderStatus =
        mapped === 'delivered' ? 'delivered' : mapped === 'cancelled' ? 'cancelled' : 'dispatched';
      await OrderModel.updateOne(
        { courierShipmentId: shipment._id },
        {
          $set: {
            courierStatus: mapped,
            status: nextOrderStatus,
          },
        }
      );

      getIO()?.to('admin:support').emit('order:updated', {
        shipmentId: String(shipment._id),
        courierStatus: mapped,
        status: nextOrderStatus,
      });
    }

    return sendSuccess(res, { acknowledged: true }, 'Webhook processed');
  })
);

export default router;
