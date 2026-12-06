import mongoose, { Schema, Document, Types } from 'mongoose';
import { CHAT_TTL_MS } from './Conversation';

export type MessageSenderType = 'visitor' | 'vendor' | 'admin' | 'system';

export interface IMessage extends Document {
  conversationId: Types.ObjectId;
  clientMessageId: string;
  senderType: MessageSenderType;
  senderId: string;
  body: string;
  productId?: Types.ObjectId | null;
  productTitle?: string;
  readAt?: Date;
  expiresAt: Date;
  createdAt: Date;
}

const messageSchema = new Schema<IMessage>(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true, index: true },
    clientMessageId: { type: String, required: true },
    senderType: { type: String, enum: ['visitor', 'vendor', 'admin', 'system'], required: true },
    senderId: { type: String, required: true },
    body: { type: String, required: true, trim: true, maxlength: 2500 },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', default: null },
    productTitle: { type: String, trim: true, maxlength: 200 },
    readAt: { type: Date },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + CHAT_TTL_MS),
    },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'messages' }
);

messageSchema.index({ conversationId: 1, createdAt: 1 });
messageSchema.index({ conversationId: 1, clientMessageId: 1 }, { unique: true });
messageSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const MessageModel = mongoose.model<IMessage>('Message', messageSchema);
