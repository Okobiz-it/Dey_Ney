import mongoose, { Schema, Document, Types } from 'mongoose';

export const CHAT_TTL_MS = 24 * 60 * 60 * 1000;

export interface IConversation extends Document {
  visitorId: string;
  guestDisplayName: string;
  guestContactOptional?: string;
  productId: Types.ObjectId;
  productTitleSnapshot: string;
  vendorId?: Types.ObjectId | null;
  ownershipType: 'vendor' | 'admin';
  status: 'open' | 'closed';
  lastMessageAt: Date;
  lastMessagePreview?: string;
  unreadByVendor: number;
  unreadByVisitor: number;
  autoReplySentAt?: Date | null;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const conversationSchema = new Schema<IConversation>(
  {
    visitorId: { type: String, required: true, index: true },
    guestDisplayName: { type: String, required: true, trim: true, maxlength: 80 },
    guestContactOptional: { type: String, trim: true, maxlength: 120 },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    productTitleSnapshot: { type: String, required: true, maxlength: 200 },
    vendorId: { type: Schema.Types.ObjectId, ref: 'VendorProfile', default: null, index: true },
    ownershipType: { type: String, enum: ['vendor', 'admin'], required: true },
    status: { type: String, enum: ['open', 'closed'], default: 'open', index: true },
    lastMessageAt: { type: Date, default: Date.now, index: true },
    lastMessagePreview: { type: String, maxlength: 200 },
    unreadByVendor: { type: Number, default: 0, min: 0 },
    unreadByVisitor: { type: Number, default: 0, min: 0 },
    autoReplySentAt: { type: Date, default: null },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + CHAT_TTL_MS),
    },
  },
  { timestamps: true, collection: 'conversations' }
);

conversationSchema.index({ visitorId: 1, vendorId: 1, ownershipType: 1 });
conversationSchema.index({ vendorId: 1, lastMessageAt: -1 });
conversationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const ConversationModel = mongoose.model<IConversation>('Conversation', conversationSchema);
