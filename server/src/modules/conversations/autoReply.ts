import crypto from 'crypto';
import { Server } from 'socket.io';
import { Types } from 'mongoose';
import { CHAT_TTL_MS, ConversationModel, IConversation } from '../../database/models/Conversation';
import { MessageModel } from '../../database/models/Message';
import { ProductModel } from '../../database/models/Product';

export function buildFirstMessageAutoReply(
  lang: 'bn' | 'en',
  productTitle?: string | null
): string {
  const cleanTitle = productTitle?.trim();
  if (lang === 'bn') {
    if (cleanTitle) {
      return `দেইনেই-তে যোগাযোগ করার জন্য ধন্যবাদ! "${cleanTitle}" সম্পর্কে আমাদের একজন কাস্টমার প্রতিনিধি খুব শীঘ্রই আপনার সাথে যোগাযোগ করবেন।`;
    }
    return 'দেইনেই-তে যোগাযোগ করার জন্য ধন্যবাদ! আমাদের একজন কাস্টমার প্রতিনিধি খুব শীঘ্রই আপনার সাথে যোগাযোগ করবেন।';
  }
  if (cleanTitle) {
    return `Thank you for reaching out to DeyNey! A customer support agent will reach out to you shortly regarding "${cleanTitle}".`;
  }
  return 'Thank you for reaching out to DeyNey! A customer support agent will reach out to you shortly.';
}

/**
 * Sends a built-in auto-reply at most ONCE per 24-hour session for a conversation.
 * Uses an atomic MongoDB findOneAndUpdate claim so concurrent/retried messages
 * never produce duplicate auto-replies.
 */
export async function sendFirstMessageAutoReplyIfNeeded(params: {
  conv: IConversation;
  lang?: 'bn' | 'en';
  productId?: Types.ObjectId | null;
  productTitle?: string;
  expiresAt: Date;
  io?: Server | null;
}) {
  const { conv, productId, productTitle, expiresAt, io } = params;
  const lang: 'bn' | 'en' = params.lang === 'en' ? 'en' : 'bn';
  const now = new Date();
  const cutoff24h = new Date(now.getTime() - CHAT_TTL_MS);

  // Atomically claim the 24-hour auto-reply slot on this conversation
  const claimed = await ConversationModel.findOneAndUpdate(
    {
      _id: conv._id,
      $or: [
        { autoReplySentAt: null },
        { autoReplySentAt: { $exists: false } },
        { autoReplySentAt: { $lte: cutoff24h } },
      ],
    },
    { $set: { autoReplySentAt: now } },
    { new: true }
  );

  if (!claimed) return null;

  let displayTitle = productTitle || conv.productTitleSnapshot || '';
  const lookupId = productId || conv.productId;
  if (lang === 'bn' && lookupId && Types.ObjectId.isValid(String(lookupId))) {
    const prod = await ProductModel.findById(lookupId).select('title titleBn').lean();
    if (prod?.titleBn?.trim()) {
      displayTitle = prod.titleBn.trim();
    } else if (prod?.title?.trim()) {
      displayTitle = prod.title.trim();
    }
  }

  const body = buildFirstMessageAutoReply(lang, displayTitle);
  const autoMsg = await MessageModel.create({
    conversationId: conv._id,
    clientMessageId: `auto-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`,
    senderType: 'system',
    senderId: 'deyney-auto-reply',
    body,
    productId: lookupId || null,
    productTitle: displayTitle || undefined,
    expiresAt,
  });

  if (io) {
    io.to(`conv:${conv._id}`).emit('message:new', autoMsg);
  }

  return autoMsg;
}
