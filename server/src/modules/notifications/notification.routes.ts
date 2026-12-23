import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { NotificationModel } from '../../database/models/Notification';
import { InquiryModel } from '../../database/models/Inquiry';
import { OrderModel } from '../../database/models/Order';
import { ProductModel } from '../../database/models/Product';
import { ConversationModel, CHAT_TTL_MS } from '../../database/models/Conversation';
import { PushSubscriptionModel } from '../../database/models/PushSubscription';
import { asyncHandler, validateBody } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest, isAdminRole, requireAuth } from '../../middleware/authMiddleware';
import { AppError, sendSuccess } from '../../utils/apiResponse';
import { getVapidPublicKey } from './push.service';

const router = Router();

router.get(
  '/unread-summary',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (!isAdminRole(req.auth!.role)) {
      const unreadInquiries = await InquiryModel.countDocuments({
        vendorId: new Types.ObjectId(req.auth!.vendorId!),
        entryType: 'inquiry',
        status: 'new',
      });
      return sendSuccess(
        res,
        { unreadInquiries, unreadChats: 0 },
        'Unread counts retrieved'
      );
    }

    const now = new Date();
    const cutoff = new Date(Date.now() - CHAT_TTL_MS);

    const [unreadInquiries, unreadChatAgg, unreadApprovals, unreadOrders] = await Promise.all([
      InquiryModel.countDocuments({
        seenByAdmin: { $ne: true },
        status: 'new',
      }),
      ConversationModel.aggregate([
        {
          $match: {
            unreadByVendor: { $gt: 0 },
            lastMessagePreview: { $exists: true, $ne: '' },
            $or: [
              { expiresAt: { $gt: now } },
              { expiresAt: { $exists: false }, lastMessageAt: { $gt: cutoff } },
            ],
          },
        },
        {
          $group: {
            _id: null,
            total: { $sum: '$unreadByVendor' },
          },
        },
      ]),
      ProductModel.countDocuments({
        $or: [
          { status: 'pending_review' },
          { status: 'approved', hasPendingRevision: true },
          { status: 'approved', pendingRenewal: true },
        ],
        seenByAdmin: { $ne: true },
      }),
      OrderModel.countDocuments({
        seenByAdmin: { $ne: true },
      }),
    ]);

    return sendSuccess(
      res,
      {
        unreadInquiries,
        unreadChats: unreadChatAgg[0]?.total ?? 0,
        unreadApprovals,
        unreadOrders,
      },
      'Admin unread summary retrieved'
    );
  })
);

const ALLOWED_WEB_PUSH_HOST_SUFFIXES = [
  'fcm.googleapis.com',
  '.googleapis.com',
  '.push.services.mozilla.com',
  '.mozilla.com',
  '.push.apple.com',
  '.notify.windows.com',
];

function isValidWebPushEndpoint(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' || parsed.port !== '') return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_WEB_PUSH_HOST_SUFFIXES.some((suffix) =>
      suffix.startsWith('.') ? host.endsWith(suffix) : host === suffix
    );
  } catch {
    return false;
  }
}

const pushSubscribeSchema = z.object({
  endpoint: z
    .string()
    .url()
    .max(2048)
    .refine(isValidWebPushEndpoint, 'Unsupported or untrusted Web Push endpoint domain'),
  keys: z.object({
    p256dh: z.string().min(10).max(512),
    auth: z.string().min(6).max(512),
  }),
});

router.get(
  '/push/vapid-key',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (!isAdminRole(req.auth!.role)) {
      throw new AppError(403, 'Admin access required', 'FORBIDDEN');
    }
    const publicKey = await getVapidPublicKey();
    return sendSuccess(res, { publicKey }, 'VAPID public key retrieved');
  })
);

router.post(
  '/push/subscribe',
  requireAuth,
  validateBody(pushSubscribeSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (!isAdminRole(req.auth!.role)) {
      throw new AppError(403, 'Admin access required', 'FORBIDDEN');
    }
    const body = req.body as z.infer<typeof pushSubscribeSchema>;
    await PushSubscriptionModel.findOneAndUpdate(
      { endpoint: body.endpoint },
      {
        $set: {
          userId: new Types.ObjectId(req.auth!.sub),
          endpoint: body.endpoint,
          keys: body.keys,
          userAgent: req.get('user-agent') || undefined,
        },
      },
      { upsert: true, new: true }
    );
    return sendSuccess(res, { subscribed: true }, 'Push subscription saved');
  })
);

router.post(
  '/push/unsubscribe',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (!isAdminRole(req.auth!.role)) {
      throw new AppError(403, 'Admin access required', 'FORBIDDEN');
    }
    const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint : '';
    if (endpoint) {
      await PushSubscriptionModel.deleteOne({
        endpoint,
        userId: new Types.ObjectId(req.auth!.sub),
      });
    }
    return sendSuccess(res, { unsubscribed: true }, 'Push subscription removed');
  })
);

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const userId = new Types.ObjectId(req.auth!.sub);
    const [notifications, unreadCount] = await Promise.all([
      NotificationModel.find({ recipientUserId: userId }).sort({ createdAt: -1 }).limit(30).lean(),
      NotificationModel.countDocuments({ recipientUserId: userId, isRead: false }),
    ]);

    return sendSuccess(res, { notifications, unreadCount }, 'Notifications retrieved');
  })
);

router.patch(
  '/:id/read',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    await NotificationModel.updateOne(
      { _id: req.params.id, recipientUserId: new Types.ObjectId(req.auth!.sub) },
      { $set: { isRead: true } }
    );
    return sendSuccess(res, { read: true }, 'Notification marked read');
  })
);

router.post(
  '/read-all',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    await NotificationModel.updateMany(
      { recipientUserId: new Types.ObjectId(req.auth!.sub), isRead: false },
      { $set: { isRead: true } }
    );
    return sendSuccess(res, { readAll: true }, 'All notifications marked read');
  })
);

export default router;
