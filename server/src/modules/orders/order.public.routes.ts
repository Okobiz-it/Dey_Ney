import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { OrderModel } from '../../database/models/Order';
import { ProductModel } from '../../database/models/Product';
import { NotificationModel } from '../../database/models/Notification';
import { UserModel } from '../../database/models/User';
import { asyncHandler, validateBody } from '../../middleware/errorMiddleware';
import { inquiryRateLimiter } from '../../middleware/securityMiddleware';
import { AppError, sendSuccess } from '../../utils/apiResponse';
import { normalizeBdPhone, sanitizePlainText } from '../../utils/sanitize';
import { activePublicFilter } from '../products/product.routes';
import { getIO, isAdminOnline } from '../../sockets/chatSocket';
import { sendAdminWebPush } from '../notifications/push.service';
import { generateOrderNumber, publicOrderSchema } from './order.helpers';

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

    const matchedVariant = Array.isArray(product.stockVariants)
      ? product.stockVariants.find(
          (v) => body.variantId && v._id && String(v._id) === body.variantId
        ) ||
        product.stockVariants.find((v) => {
          const formatted = v.color ? `${v.label} · ${v.color}` : v.label;
          return body.variantLabel && formatted === body.variantLabel;
        })
      : undefined;

    let decrementedStock = false;
    let decrementedVariant = false;
    const variantObjectId = matchedVariant?._id ? new Types.ObjectId(String(matchedVariant._id)) : null;

    if (variantObjectId && typeof matchedVariant?.quantity === 'number') {
      const updatedProd = await ProductModel.findOneAndUpdate(
        {
          _id: product._id,
          stockVariants: {
            $elemMatch: { _id: variantObjectId, quantity: { $gte: body.quantity } },
          },
        },
        {
          $inc: {
            'stockVariants.$.quantity': -body.quantity,
            ...(typeof product.inventoryQuantity === 'number' ? { inventoryQuantity: -body.quantity } : {}),
          },
        },
        { new: true }
      ).lean();
      if (!updatedProd) {
        throw new AppError(400, 'Requested quantity exceeds available stock for this option', 'INSUFFICIENT_STOCK');
      }
      decrementedStock = typeof product.inventoryQuantity === 'number';
      decrementedVariant = true;
      const totalRemaining = Array.isArray(updatedProd.stockVariants)
        ? updatedProd.stockVariants.reduce((sum, v) => sum + Math.max(0, Number(v.quantity) || 0), 0)
        : updatedProd.inventoryQuantity;
      if (totalRemaining === 0 && updatedProd.availability === 'in_stock') {
        await ProductModel.updateOne({ _id: product._id }, { $set: { availability: 'out_of_stock' } });
      }
    } else if (typeof product.inventoryQuantity === 'number') {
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
    const deliveryFee = effectiveDeliveryZone === 'inside_dhaka' ? 60 : 120;
    const totalAmount = Math.max(0, unitPrice * body.quantity + deliveryFee);
    const orderNumber = generateOrderNumber();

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
          verified: false, // Server-controlled; admin must verify TrxID before final settlement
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
      if (decrementedVariant && variantObjectId) {
        await ProductModel.updateOne(
          { _id: product._id, 'stockVariants._id': variantObjectId },
          {
            $inc: {
              'stockVariants.$.quantity': body.quantity,
              ...(decrementedStock ? { inventoryQuantity: body.quantity } : {}),
            },
            $set: { availability: product.availability },
          }
        ).catch(() => undefined);
      } else if (decrementedStock) {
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

export default router;
