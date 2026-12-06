import { Router } from 'express';
import { Types } from 'mongoose';
import { NotificationModel } from '../../database/models/Notification';
import { asyncHandler } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest, requireAuth } from '../../middleware/authMiddleware';
import { sendSuccess } from '../../utils/apiResponse';

const router = Router();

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
