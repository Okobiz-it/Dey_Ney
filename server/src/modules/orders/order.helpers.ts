import crypto from 'crypto';
import { Request } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { IOrder } from '../../database/models/Order';
import { ProductModel } from '../../database/models/Product';
import { CourierShipmentModel } from '../../database/models/CourierShipment';
import { AppError } from '../../utils/apiResponse';
import { isValidBdPhone } from '../../utils/sanitize';
import { getCourierProvider } from '../couriers/courierProvider';
import { recordAuditLog } from '../../services/auditService';

export function generateOrderNumber(): string {
  return `DN-${Date.now().toString().slice(-6)}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

export function isOrderDispatchedOrLocked(order: {
  courierShipmentId?: unknown;
  trackingCode?: string | null;
  status: string;
}): boolean {
  return Boolean(
    order.courierShipmentId ||
      order.trackingCode ||
      ['dispatched', 'delivered', 'cancelled'].includes(order.status)
  );
}

export async function restoreOrderInventoryIfTracked(productId: unknown, quantity: number) {
  if (!productId || !quantity || quantity <= 0) return;
  const prod = await ProductModel.findById(productId).select('inventoryQuantity availability').lean();
  if (prod && typeof prod.inventoryQuantity === 'number') {
    await ProductModel.updateOne(
      { _id: prod._id },
      {
        $inc: { inventoryQuantity: quantity },
        ...(prod.availability === 'out_of_stock' ? { $set: { availability: 'in_stock' } } : {}),
      }
    );
  }
}

export const createOrderSchema = z.object({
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

export const updateOrderSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'packed', 'cancelled']).optional(),
  notes: z.string().max(500).optional(),
});

export const dispatchSchema = z.object({
  provider: z.enum(['auto', 'steadfast', 'pathao']).default('auto'),
});

export const bulkDispatchSchema = z.object({
  orderIds: z.array(z.string().min(1)).min(1).max(50),
  provider: z.enum(['auto', 'steadfast', 'pathao']).default('auto'),
});

export const bulkDeleteSchema = z.object({
  orderIds: z.array(z.string().min(1)).min(1).max(100),
});

export const bkashDetailsSchema = z.object({
  senderNumber: z
    .string()
    .trim()
    .refine(isValidBdPhone, 'Please enter a valid bKash mobile number (e.g. 017XXXXXXXX)'),
  amount: z.coerce.number().finite().positive('Please enter a valid bKash payment amount'),
  transactionId: z
    .string()
    .trim()
    .min(3, 'Please enter a valid bKash Transaction ID')
    .max(80, 'Transaction ID is too long'),
  screenshotUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .or(z.literal(''))
    .refine(
      (val) => !val || val.startsWith('/') || /^https?:\/\//i.test(val),
      'Invalid screenshot URL'
    ),
});

export const publicOrderSchema = z
  .object({
    productSlug: z.string().min(1).max(200).optional(),
    productId: z.string().optional(),
    variantId: z.string().max(60).optional(),
    variantLabel: z.string().max(140).optional(),
    variantColor: z.string().max(60).optional(),
    variantOptionType: z.string().max(40).optional(),
    quantity: z.number().int().min(1).max(50).default(1),
    customerName: z.string().min(2).max(120),
    customerPhone: z
      .string()
      .refine(isValidBdPhone, 'Please enter a valid Bangladeshi mobile number (e.g. 017XXXXXXXX)'),
    customerEmail: z.string().email().max(160).optional().or(z.literal('')),
    customerDivision: z.string().min(2).max(60),
    customerArea: z.string().min(2).max(120),
    customerAddress: z.string().min(5).max(400),
    deliveryZone: z.enum(['inside_dhaka', 'outside_dhaka']),
    paymentMethod: z.enum(['cod', 'bkash']).default('cod'),
    bkashDetails: bkashDetailsSchema.optional(),
    notes: z.string().max(500).optional(),
    website: z.string().max(100).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.paymentMethod === 'bkash' && !data.bkashDetails) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['bkashDetails'],
        message: 'bKash mobile number, amount, and transaction ID are required',
      });
    }
  });

export async function dispatchOrderWithCourier(params: {
  order: IOrder;
  providerChoice: 'auto' | 'steadfast' | 'pathao';
  actorId: string;
  actorRole: string;
  req: Request;
}) {
  const { order, providerChoice, actorId, actorRole, req } = params;

  if (isOrderDispatchedOrLocked(order)) {
    throw new AppError(
      409,
      `Order ${order.orderNumber} is already ${order.status} or linked to a courier shipment`,
      'ALREADY_DISPATCHED'
    );
  }

  const provider = getCourierProvider(providerChoice);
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
    createdBy: actorId,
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
    order.seenByAdmin = true;
    await order.save();

    await recordAuditLog({
      actorId,
      actorRole,
      action: 'admin_order_dispatched',
      targetType: 'Order',
      targetId: String(order._id),
      details: { provider: provider.providerName, trackingCode: dispatchRes.trackingCode },
      req,
    });

    return { order, shipment };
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
}
