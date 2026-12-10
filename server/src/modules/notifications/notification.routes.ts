import { Router } from 'express';
import { Types } from 'mongoose';
import { NotificationModel } from '../../database/models/Notification';
import { InquiryModel } from '../../database/models/Inquiry';
import { ConversationModel, CHAT_TTL_MS } from '../../database/models/Conversation';
import { asyncHandler } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest, isAdminRole, requireAuth } from '../../middleware/authMiddleware';
import { sendSuccess } from '../../utils/apiResponse';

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

    const [unreadInquiries, unreadChatAgg] = await Promise.all([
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
    ]);

    return sendSuccess(
      res,
      {
        unreadInquiries,
        unreadChats: unreadChatAgg[0]?.total ?? 0,
      },
      'Admin unread summary retrieved'
    );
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
