import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { ConversationModel, CHAT_TTL_MS } from '../../database/models/Conversation';
import { MessageModel } from '../../database/models/Message';
import { ProductModel } from '../../database/models/Product';
import { asyncHandler, validateBody } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest, isAdminRole, requireAuth } from '../../middleware/authMiddleware';
import { chatMessageRateLimiter } from '../../middleware/securityMiddleware';
import { resolveAnonymousVisitor } from '../../middleware/visitorMiddleware';
import { AppError, parsePagination, sendSuccess } from '../../utils/apiResponse';
import { sanitizePlainText } from '../../utils/sanitize';
import { generateOpaqueToken } from '../../utils/crypto';
import { getIO, isAdminOnline } from '../../sockets/chatSocket';
import { sendAdminWebPush } from '../notifications/push.service';
import { sendFirstMessageAutoReplyIfNeeded } from './autoReply';
import { ingestBehaviorEvents } from '../recommendations/recommendation.service';
import { activePublicFilter } from '../products/product.routes';

const router = Router();

const lastChatPushSentAt = new Map<string, number>();

export function shouldSendChatWebPush(conversationId: string): boolean {
  const now = Date.now();
  const prev = lastChatPushSentAt.get(conversationId) || 0;
  if (now - prev < 30_000) return false;
  lastChatPushSentAt.set(conversationId, now);
  if (lastChatPushSentAt.size > 500) {
    for (const [k, ts] of lastChatPushSentAt) {
      if (now - ts > 120_000) lastChatPushSentAt.delete(k);
    }
  }
  return true;
}

function next24hExpiry(): Date {
  return new Date(Date.now() + CHAT_TTL_MS);
}

function notExpiredConvFilter(): Record<string, unknown> {
  const now = new Date();
  const cutoff = new Date(Date.now() - CHAT_TTL_MS);
  return {
    $or: [
      { expiresAt: { $gt: now } },
      { expiresAt: { $exists: false }, lastMessageAt: { $gt: cutoff } },
    ],
  };
}

function notExpiredMsgFilter(): Record<string, unknown> {
  const now = new Date();
  const cutoff = new Date(Date.now() - CHAT_TTL_MS);
  return {
    $or: [
      { expiresAt: { $gt: now } },
      { expiresAt: { $exists: false }, createdAt: { $gt: cutoff } },
    ],
  };
}

const startConversationSchema = z.object({
  productId: z.string().min(1),
  guestDisplayName: z.string().max(80).optional(),
  guestContactOptional: z.string().max(120).optional(),
});

const sendMessageSchema = z.object({
  clientMessageId: z.string().min(4).max(100),
  body: z.string().min(1).max(2500),
  productId: z.string().optional(),
  productTitle: z.string().max(200).optional(),
  lang: z.enum(['bn', 'en']).optional(),
});

// Guest: start or resume unified Admin Support conversation (live chat is Admin-only)
router.post(
  '/start',
  chatMessageRateLimiter,
  resolveAnonymousVisitor,
  validateBody(startConversationSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof startConversationSchema>;
    if (!Types.ObjectId.isValid(body.productId)) {
      throw new AppError(400, 'Invalid product ID', 'INVALID_PRODUCT');
    }

    const product = await ProductModel.findOne({ _id: body.productId, ...activePublicFilter() }).lean();
    if (!product) throw new AppError(404, 'Product not found', 'PRODUCT_NOT_FOUND');

    const visitorId = req.visitor!.visitorId;

    // Live chat is exclusively with DeyNey Admin — unified per anonymous visitor.
    // Use an atomic upsert so StrictMode double-invocations or concurrent tabs never create duplicate sessions.
    const now = new Date();
    const expiry = next24hExpiry();
    const setFields: Record<string, unknown> = {
      productId: product._id,
      productTitleSnapshot: product.title,
      expiresAt: expiry,
    };
    if (body.guestDisplayName) {
      setFields.guestDisplayName = sanitizePlainText(body.guestDisplayName, 80);
    }
    if (body.guestContactOptional) {
      setFields.guestContactOptional = sanitizePlainText(body.guestContactOptional, 120);
    }

    const setOnInsertFields: Record<string, unknown> = {
      visitorId,
      vendorId: null,
      ownershipType: 'admin',
      status: 'open',
      lastMessageAt: now,
    };
    if (!body.guestDisplayName) {
      setOnInsertFields.guestDisplayName = `Guest-${visitorId.slice(0, 6).toUpperCase()}`;
    }

    const rawResult = await ConversationModel.findOneAndUpdate(
      {
        visitorId,
        vendorId: null,
        ownershipType: 'admin',
        status: 'open',
        ...notExpiredConvFilter(),
      },
      {
        $set: setFields,
        $setOnInsert: setOnInsertFields,
      },
      {
        upsert: true,
        new: true,
        sort: { lastMessageAt: -1 },
        includeResultMetadata: true,
      }
    );

    const conversation = rawResult.value!;
    const isNew = !rawResult.lastErrorObject?.updatedExisting;

    if (isNew) {
      await ProductModel.updateOne(
        { _id: product._id },
        { $inc: { chatCount: 1, popularityScore: 2 } }
      );

      await ingestBehaviorEvents({
        visitorId,
        trackingOptOut: req.visitor!.trackingOptOut,
        events: [
          {
            eventId: `chat-${generateOpaqueToken(8)}`,
            sessionId: visitorId.slice(0, 16),
            eventType: 'chat_open',
            productId: String(product._id),
            categoryId: String(product.categoryId),
          },
        ],
      });
    }

    const vendorOnline = isAdminOnline();
    return sendSuccess(res, { conversation, isNew, vendorOnline }, 'Conversation ready', isNew ? 201 : 200);
  })
);

// Guest: list own conversations in current anonymous browser session (within 24h)
router.get(
  '/guest',
  resolveAnonymousVisitor,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const conversations = await ConversationModel.find({
      visitorId: req.visitor!.visitorId,
      ...notExpiredConvFilter(),
    })
      .populate('productId', 'title slug images')
      .populate('vendorId', 'businessName slug')
      .sort({ lastMessageAt: -1 })
      .limit(30)
      .lean();

    return sendSuccess(res, conversations, 'Guest conversations retrieved');
  })
);

// Guest: read messages for own conversation (within 24h)
router.get(
  '/guest/:id/messages',
  resolveAnonymousVisitor,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const convId = String(req.params.id);
    if (!Types.ObjectId.isValid(convId)) throw new AppError(400, 'Invalid conversation ID', 'INVALID_ID');
    const conv = await ConversationModel.findOne({ _id: convId, ...notExpiredConvFilter() })
      .populate('productId', 'title slug images price priceType')
      .populate('vendorId', 'businessName slug')
      .lean();
    if (!conv || conv.visitorId !== req.visitor!.visitorId) {
      throw new AppError(403, 'Unauthorized to access this conversation', 'FORBIDDEN');
    }

    const nowReadAt = new Date();
    const readUpdate = await MessageModel.updateMany(
      {
        conversationId: conv._id,
        senderType: { $ne: 'visitor' },
        $or: [{ readAt: null }, { readAt: { $exists: false } }],
      },
      { $set: { readAt: nowReadAt } }
    );

    const messages = await MessageModel.find({
      conversationId: conv._id,
      ...notExpiredMsgFilter(),
    })
      .sort({ createdAt: 1 })
      .limit(200)
      .lean();

    await ConversationModel.updateOne({ _id: conv._id }, { $set: { unreadByVisitor: 0 } });
    if (readUpdate.modifiedCount > 0) {
      getIO()?.to(`conv:${conv._id}`).emit('messages:read', {
        conversationId: String(conv._id),
        readerType: 'visitor',
        readAt: nowReadAt.toISOString(),
      });
    }
    return sendSuccess(
      res,
      { conversation: conv, messages, vendorOnline: isAdminOnline() },
      'Messages retrieved'
    );
  })
);

// Guest: REST send message (works even when seller is offline)
router.post(
  '/guest/:id/messages',
  chatMessageRateLimiter,
  resolveAnonymousVisitor,
  validateBody(sendMessageSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { clientMessageId, body, productId, lang } = req.body as z.infer<typeof sendMessageSchema>;
    const convId = String(req.params.id);
    if (!Types.ObjectId.isValid(convId)) {
      throw new AppError(400, 'Invalid conversation ID', 'INVALID_ID');
    }
    const conv = await ConversationModel.findOne({
      _id: convId,
      visitorId: req.visitor!.visitorId,
      status: 'open',
      ...notExpiredConvFilter(),
    });
    if (!conv) {
      throw new AppError(403, 'Unauthorized or expired conversation', 'FORBIDDEN');
    }

    const cleanBody = sanitizePlainText(body, 2500);
    if (!cleanBody) throw new AppError(400, 'Message cannot be empty', 'EMPTY_MESSAGE');

    const existing = await MessageModel.findOne({ conversationId: conv._id, clientMessageId }).lean();
    if (existing) {
      return sendSuccess(res, existing, 'Message acknowledged');
    }

    const expiresAt = next24hExpiry();
    let validProductId: Types.ObjectId | null = null;
    let cleanProductTitle: string | undefined;
    if (productId && Types.ObjectId.isValid(productId)) {
      const prod = await ProductModel.findOne({ _id: productId, ...activePublicFilter() })
        .select('_id title')
        .lean();
      if (prod) {
        validProductId = prod._id as Types.ObjectId;
        cleanProductTitle = prod.title;
      }
    }

    const msg = await MessageModel.create({
      conversationId: conv._id,
      clientMessageId,
      senderType: 'visitor',
      senderId: req.visitor!.visitorId,
      body: cleanBody,
      productId: validProductId,
      productTitle: cleanProductTitle,
      expiresAt,
    });

    conv.lastMessageAt = new Date();
    conv.lastMessagePreview = cleanBody.slice(0, 120);
    conv.unreadByVendor += 1;
    conv.expiresAt = expiresAt;
    if (validProductId && cleanProductTitle) {
      conv.productId = validProductId;
      conv.productTitleSnapshot = cleanProductTitle;
    }
    await conv.save();

    const io = getIO();
    if (io) {
      io.to(`conv:${conv._id}`).emit('message:new', msg);
      if (conv.vendorId) {
        io.to(`vendor:${conv.vendorId}`).emit('conversation:updated', {
          conversationId: String(conv._id),
          lastMessagePreview: conv.lastMessagePreview,
          unreadByVendor: conv.unreadByVendor,
        });
      } else {
        const guestDisplayName =
          conv.guestDisplayName || `Guest-${conv.visitorId.slice(0, 6).toUpperCase()}`;
        io.to('admin:support').emit('conversation:updated', {
          conversationId: String(conv._id),
          guestDisplayName,
          productTitle: conv.productTitleSnapshot,
          lastMessagePreview: conv.lastMessagePreview,
          unreadByVendor: conv.unreadByVendor,
          isNewVisitorMessage: true,
        });
        if (!isAdminOnline() && shouldSendChatWebPush(String(conv._id))) {
          void sendAdminWebPush({
            title: `New Live Chat · ${guestDisplayName}`,
            body: conv.lastMessagePreview || conv.productTitleSnapshot || 'Sent a new message',
            url: '/admin/chats',
            tag: `chat-${String(conv._id)}`,
          });
        }
      }
    }

    const autoReply = await sendFirstMessageAutoReplyIfNeeded({
      conv,
      lang,
      productId: validProductId,
      productTitle: cleanProductTitle,
      expiresAt,
      io,
    });

    return sendSuccess(res, msg, 'Message sent', 201, autoReply ? { autoReply } : undefined);
  })
);

// Portal (Admin only): list conversations (within 24h)
router.get(
  '/portal',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (!isAdminRole(req.auth!.role)) {
      throw new AppError(403, 'Live chat is managed exclusively by administrators', 'FORBIDDEN');
    }
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 25, 100);
    const filter: Record<string, unknown> = {
      ...notExpiredConvFilter(),
      lastMessagePreview: { $exists: true, $ne: '' },
    };

    const [conversations, total] = await Promise.all([
      ConversationModel.find(filter)
        .populate('productId', 'title slug images')
        .populate('vendorId', 'businessName slug')
        .sort({ lastMessageAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      ConversationModel.countDocuments(filter),
    ]);

    return sendSuccess(res, conversations, 'Portal conversations retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  })
);

// Portal: get messages for an authorized conversation (within 24h)
router.get(
  '/portal/:id/messages',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const convId = String(req.params.id);
    if (!Types.ObjectId.isValid(convId)) throw new AppError(400, 'Invalid ID', 'INVALID_ID');
    const conv = await ConversationModel.findOne({ _id: convId, ...notExpiredConvFilter() })
      .populate('productId', 'title slug images')
      .populate('vendorId', 'businessName slug')
      .lean();
    if (!conv) throw new AppError(404, 'Conversation not found', 'NOT_FOUND');

    if (!isAdminRole(req.auth!.role)) {
      throw new AppError(403, 'Live chat is managed exclusively by administrators', 'FORBIDDEN');
    }

    const nowReadAt = new Date();
    const readUpdate = await MessageModel.updateMany(
      {
        conversationId: conv._id,
        senderType: 'visitor',
        $or: [{ readAt: null }, { readAt: { $exists: false } }],
      },
      { $set: { readAt: nowReadAt } }
    );

    const messages = await MessageModel.find({
      conversationId: conv._id,
      ...notExpiredMsgFilter(),
    })
      .sort({ createdAt: 1 })
      .limit(200)
      .lean();

    await ConversationModel.updateOne({ _id: conv._id }, { $set: { unreadByVendor: 0 } });
    const io = getIO();
    if (readUpdate.modifiedCount > 0) {
      io?.to(`conv:${conv._id}`).emit('messages:read', {
        conversationId: String(conv._id),
        readerType: 'admin',
        readAt: nowReadAt.toISOString(),
      });
    }
    io?.to('admin:support').emit('admin:counts_changed');
    return sendSuccess(res, { conversation: conv, messages }, 'Messages retrieved');
  })
);

// Portal: REST send message
router.post(
  '/portal/:id/messages',
  requireAuth,
  validateBody(sendMessageSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { clientMessageId, body } = req.body as z.infer<typeof sendMessageSchema>;
    const conv = await ConversationModel.findById(req.params.id);
    if (!conv) throw new AppError(404, 'Conversation not found', 'NOT_FOUND');

    const isAdmin = isAdminRole(req.auth!.role);
    if (!isAdmin) {
      throw new AppError(403, 'Live chat is managed exclusively by administrators', 'FORBIDDEN');
    }

    const cleanBody = sanitizePlainText(body, 2500);
    if (!cleanBody) throw new AppError(400, 'Message cannot be empty', 'EMPTY_MESSAGE');

    const existing = await MessageModel.findOne({ conversationId: conv._id, clientMessageId }).lean();
    if (existing) return sendSuccess(res, existing, 'Message acknowledged');

    const expiresAt = next24hExpiry();
    const msg = await MessageModel.create({
      conversationId: conv._id,
      clientMessageId,
      senderType: isAdmin ? 'admin' : 'vendor',
      senderId: req.auth!.sub,
      body: cleanBody,
      expiresAt,
    });

    conv.lastMessageAt = new Date();
    conv.lastMessagePreview = cleanBody.slice(0, 120);
    conv.unreadByVisitor += 1;
    conv.unreadByVendor = 0;
    conv.expiresAt = expiresAt;
    await conv.save();

    const io = getIO();
    if (io) {
      io.to(`conv:${conv._id}`).emit('message:new', msg);
      io.to('admin:support').emit('admin:counts_changed');
    }

    return sendSuccess(res, msg, 'Message sent', 201);
  })
);

export default router;
