import http from 'http';
import { Server, Socket } from 'socket.io';
import { Types } from 'mongoose';
import { z } from 'zod';
import { env } from '../config/env';
import { verifyAccessToken, verifyVisitorCookie, UserRole } from '../utils/crypto';
import { UserModel } from '../database/models/User';
import { VendorProfileModel } from '../database/models/VendorProfile';
import { ProductModel } from '../database/models/Product';
import { ConversationModel, CHAT_TTL_MS } from '../database/models/Conversation';
import { MessageModel } from '../database/models/Message';
import { sanitizePlainText } from '../utils/sanitize';
import { isAdminRole } from '../middleware/authMiddleware';
import { activePublicFilter } from '../modules/products/product.routes';
import { sendAdminWebPush } from '../modules/notifications/push.service';
import { shouldSendChatWebPush } from '../modules/conversations/conversation.routes';
import { sendFirstMessageAutoReplyIfNeeded } from '../modules/conversations/autoReply';
import { logger } from '../utils/logger';

const joinPayloadSchema = z.object({
  conversationId: z.string().min(1).max(64),
});

const sendMessagePayloadSchema = z.object({
  conversationId: z.string().min(1).max(64),
  clientMessageId: z.string().min(4).max(100),
  body: z.string().min(1).max(2500),
  productId: z.string().max(64).optional(),
  productTitle: z.string().max(200).optional(),
  lang: z.enum(['bn', 'en']).optional(),
});

interface SocketIdentity {
  kind: 'guest' | 'portal';
  visitorId?: string;
  userId?: string;
  role?: UserRole;
  vendorId?: string;
}

let ioInstance: Server | null = null;
const onlineVendors = new Map<string, Set<string>>();
const onlineAdmins = new Set<string>();
let adminOfflineTimer: ReturnType<typeof setTimeout> | null = null;

export function getIO(): Server | null {
  return ioInstance;
}

export function isVendorOnline(vendorId: string): boolean {
  const sockets = onlineVendors.get(vendorId);
  return Boolean(sockets && sockets.size > 0);
}

export function isAdminOnline(): boolean {
  return onlineAdmins.size > 0;
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

export function attachChatSocket(server: http.Server): Server {
  const io = new Server(server, {
    cors: {
      origin: [env.CLIENT_URL, env.ADMIN_URL],
      credentials: true,
    },
    pingInterval: 25000,
    pingTimeout: 20000,
    maxHttpBufferSize: 64 * 1024,
  });

  ioInstance = io;

  // Authentication middleware: verifies JWT (for portal) or signed bh_vid cookie (for guests)
  io.use(async (socket: Socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers.cookie);
      const clientType = socket.handshake.auth?.clientType as string | undefined;
      const tokenFromAuth = typeof socket.handshake.auth?.token === 'string' ? socket.handshake.auth.token : undefined;
      const visitorTokenFromAuth =
        typeof socket.handshake.auth?.visitorToken === 'string'
          ? socket.handshake.auth.visitorToken
          : undefined;

      // Public client explicitly connects as guest so shared localhost portal cookies never hijack guest chat
      if (clientType === 'guest') {
        const verifiedVisitorId =
          verifyVisitorCookie(visitorTokenFromAuth) || verifyVisitorCookie(cookies.bh_vid);
        if (verifiedVisitorId) {
          (socket.data as { identity: SocketIdentity }).identity = {
            kind: 'guest',
            visitorId: verifiedVisitorId,
          };
          return next();
        }
        return next(new Error('Missing valid guest visitor cookie'));
      }

      const portalToken = tokenFromAuth || cookies.bh_access_token;

      if (portalToken) {
        const decoded = verifyAccessToken(portalToken);
        const user = await UserModel.findById(decoded.sub).select('role status tokenVersion').lean();
        if (
          !user ||
          user.status === 'suspended' ||
          user.status === 'rejected' ||
          (typeof decoded.tokenVersion === 'number' && user.tokenVersion !== decoded.tokenVersion)
        ) {
          return next(new Error('Account suspended or session revoked'));
        }
        let vendorId = decoded.vendorId;
        if (user.role === 'vendor') {
          const vp = await VendorProfileModel.findOne({ userId: user._id }).select('_id status').lean();
          if (!vp || vp.status !== 'active') {
            return next(new Error('Vendor account is not active'));
          }
          vendorId = String(vp._id);
        }
        (socket.data as { identity: SocketIdentity }).identity = {
          kind: 'portal',
          userId: String(user._id),
          role: user.role,
          vendorId,
        };
        return next();
      }

      // Guest authentication strictly via server-signed visitor token or first-party cookie
      const verifiedVisitorId =
        verifyVisitorCookie(visitorTokenFromAuth) || verifyVisitorCookie(cookies.bh_vid);
      if (verifiedVisitorId) {
        (socket.data as { identity: SocketIdentity }).identity = {
          kind: 'guest',
          visitorId: verifiedVisitorId,
        };
        return next();
      }

      return next(new Error('Missing valid visitor session or authentication token'));
    } catch (err) {
      return next(new Error('Socket authentication failed'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const identity = (socket.data as { identity: SocketIdentity }).identity;

    if (identity.kind === 'portal' && identity.vendorId) {
      socket.join(`vendor:${identity.vendorId}`);
      if (!onlineVendors.has(identity.vendorId)) {
        onlineVendors.set(identity.vendorId, new Set());
      }
      onlineVendors.get(identity.vendorId)!.add(socket.id);
      io.emit('vendor:presence', { vendorId: identity.vendorId, online: true });
    } else if (identity.kind === 'portal' && identity.role && isAdminRole(identity.role)) {
      socket.join('admin:support');
      if (adminOfflineTimer) {
        clearTimeout(adminOfflineTimer);
        adminOfflineTimer = null;
      }
      const wasOffline = onlineAdmins.size === 0;
      onlineAdmins.add(socket.id);
      if (wasOffline) {
        io.emit('vendor:presence', { vendorId: 'admin', online: true });
      }
    }

    const recentMessageTimestamps: number[] = [];

    function checkMessageRateLimit(): boolean {
      const now = Date.now();
      while (recentMessageTimestamps.length > 0 && now - recentMessageTimestamps[0] > 10_000) {
        recentMessageTimestamps.shift();
      }
      if (recentMessageTimestamps.length >= 20) {
        return false;
      }
      recentMessageTimestamps.push(now);
      return true;
    }

    async function authorizeConversation(conversationId: string, requireOpenForGuest = false) {
      if (typeof conversationId !== 'string' || !Types.ObjectId.isValid(conversationId)) return null;
      const conv = await ConversationModel.findById(conversationId);
      if (!conv) return null;

      if (identity.kind === 'guest') {
        if (conv.visitorId !== identity.visitorId) return null;
        if (requireOpenForGuest) {
          const isExpired = conv.expiresAt
            ? conv.expiresAt.getTime() <= Date.now()
            : conv.lastMessageAt.getTime() <= Date.now() - CHAT_TTL_MS;
          if (conv.status !== 'open' || isExpired) return null;
        }
        return conv;
      }
      if (identity.role && isAdminRole(identity.role)) {
        return conv;
      }
      return null;
    }

    async function markConversationRead(convId: Types.ObjectId, readerIsVisitor: boolean) {
      const nowReadAt = new Date();
      const senderFilter = readerIsVisitor ? { $ne: 'visitor' } : 'visitor';
      const readUpdate = await MessageModel.updateMany(
        {
          conversationId: convId,
          senderType: senderFilter,
          $or: [{ readAt: null }, { readAt: { $exists: false } }],
        },
        { $set: { readAt: nowReadAt } }
      );

      if (readerIsVisitor) {
        await ConversationModel.updateOne({ _id: convId }, { $set: { unreadByVisitor: 0 } });
      } else {
        await ConversationModel.updateOne({ _id: convId }, { $set: { unreadByVendor: 0 } });
        io.to('admin:support').emit('admin:counts_changed');
      }

      if (readUpdate.modifiedCount > 0) {
        io.to(`conv:${convId}`).emit('messages:read', {
          conversationId: String(convId),
          readerType: readerIsVisitor ? 'visitor' : 'admin',
          readAt: nowReadAt.toISOString(),
        });
      }
    }

    socket.on('conversation:join', async (rawPayload: unknown, ack?: (res: any) => void) => {
      try {
        const parsed = joinPayloadSchema.safeParse(rawPayload);
        if (!parsed.success) {
          ack?.({ ok: false, error: 'Invalid join payload' });
          return;
        }
        const conv = await authorizeConversation(parsed.data.conversationId, true);
        if (!conv) {
          ack?.({ ok: false, error: 'Unauthorized or conversation not found' });
          return;
        }
        socket.join(`conv:${conv._id}`);
        await markConversationRead(conv._id as Types.ObjectId, identity.kind === 'guest');
        ack?.({
          ok: true,
          vendorOnline: conv.vendorId ? isVendorOnline(String(conv.vendorId)) : isAdminOnline(),
        });
      } catch {
        ack?.({ ok: false, error: 'Failed to join room' });
      }
    });

    socket.on('message:send', async (rawPayload: unknown, ack?: (res: any) => void) => {
      try {
        if (!checkMessageRateLimit()) {
          ack?.({ ok: false, error: 'Too many messages. Please slow down.' });
          return;
        }
        const parsed = sendMessagePayloadSchema.safeParse(rawPayload);
        if (!parsed.success) {
          ack?.({ ok: false, error: 'Invalid message payload' });
          return;
        }
        const payload = parsed.data;

        const conv = await authorizeConversation(payload.conversationId, true);
        if (!conv) {
          ack?.({ ok: false, error: 'Unauthorized or closed conversation' });
          return;
        }

        const cleanBody = sanitizePlainText(payload.body, 2500);
        if (!cleanBody) {
          ack?.({ ok: false, error: 'Invalid message payload' });
          return;
        }

        // Deduplicate retries
        const existing = await MessageModel.findOne({
          conversationId: conv._id,
          clientMessageId: payload.clientMessageId,
        }).lean();
        if (existing) {
          ack?.({ ok: true, message: existing });
          return;
        }

        const senderType =
          identity.kind === 'guest'
            ? 'visitor'
            : identity.role && isAdminRole(identity.role)
            ? 'admin'
            : 'vendor';

        let validProductId: Types.ObjectId | null = null;
        let cleanProductTitle: string | undefined;
        if (payload.productId && Types.ObjectId.isValid(payload.productId)) {
          const prod = await ProductModel.findOne({
            _id: payload.productId,
            ...activePublicFilter(),
          })
            .select('_id title')
            .lean();
          if (prod) {
            validProductId = prod._id as Types.ObjectId;
            cleanProductTitle = prod.title;
          }
        }

        const expiresAt = new Date(Date.now() + CHAT_TTL_MS);

        const msg = await MessageModel.create({
          conversationId: conv._id,
          clientMessageId: payload.clientMessageId,
          senderType,
          senderId: identity.visitorId || identity.userId || 'unknown',
          body: cleanBody,
          productId: validProductId,
          productTitle: cleanProductTitle,
          expiresAt,
        });

        conv.lastMessageAt = new Date();
        conv.lastMessagePreview = cleanBody.slice(0, 120);
        conv.expiresAt = expiresAt;
        if (validProductId && cleanProductTitle) {
          conv.productId = validProductId;
          conv.productTitleSnapshot = cleanProductTitle;
        }
        if (senderType === 'visitor') {
          conv.unreadByVendor += 1;
        } else {
          conv.unreadByVisitor += 1;
          conv.unreadByVendor = 0;
        }
        await conv.save();

        io.to(`conv:${conv._id}`).emit('message:new', msg);
        if (senderType === 'visitor') {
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
        } else if (!conv.vendorId) {
          io.to('admin:support').emit('admin:counts_changed');
        }

        ack?.({ ok: true, message: msg });

        if (senderType === 'visitor') {
          await sendFirstMessageAutoReplyIfNeeded({
            conv,
            lang: payload.lang,
            productId: validProductId,
            productTitle: cleanProductTitle,
            expiresAt,
            io,
          });
        }
      } catch (err) {
        logger.error({ err }, 'Socket message:send error');
        ack?.({ ok: false, error: 'Message delivery failed' });
      }
    });

    const typingSenderType =
      identity.kind === 'guest'
        ? 'visitor'
        : identity.role && isAdminRole(identity.role)
        ? 'admin'
        : 'vendor';

    socket.on('typing:start', async (rawPayload: unknown) => {
      const parsed = joinPayloadSchema.safeParse(rawPayload);
      if (!parsed.success) return;
      const conv = await authorizeConversation(parsed.data.conversationId, true);
      if (!conv) return;
      socket.to(`conv:${conv._id}`).emit('typing:update', {
        conversationId: String(conv._id),
        senderType: typingSenderType,
        isTyping: true,
      });
    });

    socket.on('typing:stop', async (rawPayload: unknown) => {
      const parsed = joinPayloadSchema.safeParse(rawPayload);
      if (!parsed.success) return;
      const conv = await authorizeConversation(parsed.data.conversationId, true);
      if (!conv) return;
      socket.to(`conv:${conv._id}`).emit('typing:update', {
        conversationId: String(conv._id),
        senderType: typingSenderType,
        isTyping: false,
      });
    });

    socket.on('conversation:mark_read', async (rawPayload: unknown) => {
      try {
        const parsed = joinPayloadSchema.safeParse(rawPayload);
        if (!parsed.success) return;
        const conv = await authorizeConversation(parsed.data.conversationId, false);
        if (!conv) return;
        await markConversationRead(conv._id as Types.ObjectId, identity.kind === 'guest');
      } catch {
        // Ignore transient mark_read errors
      }
    });

    socket.on('disconnect', () => {
      if (identity.kind === 'portal' && identity.vendorId) {
        const set = onlineVendors.get(identity.vendorId);
        if (set) {
          set.delete(socket.id);
          if (set.size === 0) {
            onlineVendors.delete(identity.vendorId);
            io.emit('vendor:presence', { vendorId: identity.vendorId, online: false });
          }
        }
      } else if (identity.kind === 'portal' && identity.role && isAdminRole(identity.role)) {
        onlineAdmins.delete(socket.id);
        if (onlineAdmins.size === 0 && !adminOfflineTimer) {
          // Grace period prevents client UI flicker during full browser refreshes
          adminOfflineTimer = setTimeout(() => {
            adminOfflineTimer = null;
            if (onlineAdmins.size === 0) {
              io.emit('vendor:presence', { vendorId: 'admin', online: false });
            }
          }, 3000);
        }
      }
    });
  });

  return io;
}
