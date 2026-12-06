import http from 'http';
import { Server, Socket } from 'socket.io';
import { Types } from 'mongoose';
import { env } from '../config/env';
import { verifyAccessToken, verifyVisitorCookie, UserRole } from '../utils/crypto';
import { UserModel } from '../database/models/User';
import { VendorProfileModel } from '../database/models/VendorProfile';
import { ConversationModel, CHAT_TTL_MS } from '../database/models/Conversation';
import { MessageModel } from '../database/models/Message';
import { sanitizePlainText } from '../utils/sanitize';
import { isAdminRole } from '../middleware/authMiddleware';
import { logger } from '../utils/logger';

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
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    result[key] = val;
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
  });

  ioInstance = io;

  // Authentication middleware: verifies JWT (for portal) or signed bh_vid cookie (for guests)
  io.use(async (socket: Socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers.cookie);
      const clientType = socket.handshake.auth?.clientType as string | undefined;
      const tokenFromAuth = typeof socket.handshake.auth?.token === 'string' ? socket.handshake.auth.token : undefined;

      // Public client explicitly connects as guest so shared localhost portal cookies never hijack guest chat
      if (clientType === 'guest') {
        const verifiedVisitorId = verifyVisitorCookie(cookies.bh_vid);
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
        const user = await UserModel.findById(decoded.sub).select('role status').lean();
        if (!user || user.status === 'suspended' || user.status === 'rejected') {
          return next(new Error('Account suspended or invalid'));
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

      // Guest authentication strictly via signed first-party cookie
      const verifiedVisitorId = verifyVisitorCookie(cookies.bh_vid);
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
      onlineAdmins.add(socket.id);
      io.emit('vendor:presence', { vendorId: 'admin', online: true });
    }

    async function authorizeConversation(conversationId: string) {
      if (!Types.ObjectId.isValid(conversationId)) return null;
      const conv = await ConversationModel.findById(conversationId);
      if (!conv) return null;

      if (identity.kind === 'guest') {
        return conv.visitorId === identity.visitorId ? conv : null;
      }
      if (identity.role && isAdminRole(identity.role)) {
        return conv;
      }
      return null;
    }

    socket.on('conversation:join', async (payload: { conversationId: string }, ack?: (res: any) => void) => {
      try {
        const conv = await authorizeConversation(payload?.conversationId);
        if (!conv) {
          ack?.({ ok: false, error: 'Unauthorized or conversation not found' });
          return;
        }
        socket.join(`conv:${conv._id}`);
        ack?.({
          ok: true,
          vendorOnline: conv.vendorId ? isVendorOnline(String(conv.vendorId)) : isAdminOnline(),
        });
      } catch {
        ack?.({ ok: false, error: 'Failed to join room' });
      }
    });

    socket.on(
      'message:send',
      async (
        payload: {
          conversationId: string;
          clientMessageId: string;
          body: string;
          productId?: string;
          productTitle?: string;
        },
        ack?: (res: any) => void
      ) => {
        try {
          const conv = await authorizeConversation(payload?.conversationId);
          if (!conv) {
            ack?.({ ok: false, error: 'Unauthorized conversation' });
            return;
          }

          const cleanBody = sanitizePlainText(String(payload?.body || ''), 2500);
          if (!cleanBody || !payload?.clientMessageId) {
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

          const cleanProductTitle = payload.productTitle
            ? sanitizePlainText(String(payload.productTitle), 200)
            : undefined;
          const validProductId =
            payload.productId && Types.ObjectId.isValid(payload.productId)
              ? new Types.ObjectId(payload.productId)
              : null;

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
              io.to('admin:support').emit('conversation:updated', {
                conversationId: String(conv._id),
                lastMessagePreview: conv.lastMessagePreview,
                unreadByVendor: conv.unreadByVendor,
              });
            }
          }

          ack?.({ ok: true, message: msg });
        } catch (err) {
          logger.error({ err }, 'Socket message:send error');
          ack?.({ ok: false, error: 'Message delivery failed' });
        }
      }
    );

    socket.on('typing:start', async (payload: { conversationId: string }) => {
      const conv = await authorizeConversation(payload?.conversationId);
      if (!conv) return;
      socket.to(`conv:${conv._id}`).emit('typing:update', {
        conversationId: String(conv._id),
        senderType: identity.kind === 'guest' ? 'visitor' : 'vendor',
        isTyping: true,
      });
    });

    socket.on('typing:stop', async (payload: { conversationId: string }) => {
      const conv = await authorizeConversation(payload?.conversationId);
      if (!conv) return;
      socket.to(`conv:${conv._id}`).emit('typing:update', {
        conversationId: String(conv._id),
        senderType: identity.kind === 'guest' ? 'visitor' : 'vendor',
        isTyping: false,
      });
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
        if (onlineAdmins.size === 0) {
          io.emit('vendor:presence', { vendorId: 'admin', online: false });
        }
      }
    });
  });

  return io;
}
