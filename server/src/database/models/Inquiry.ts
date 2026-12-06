import mongoose, { Schema, Document, Types } from 'mongoose';

export type InquiryStatus = 'new' | 'replied' | 'closed' | 'spam';

export interface IInquiry extends Document {
  productId: Types.ObjectId;
  productTitleSnapshot: string;
  vendorId?: Types.ObjectId | null;
  ownershipType: 'vendor' | 'admin';
  visitorId: string;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  message: string;
  status: InquiryStatus;
  vendorReply?: string;
  repliedAt?: Date;
  repliedBy?: Types.ObjectId;
  source: 'product_page' | 'offline_chat_fallback';
  createdAt: Date;
  updatedAt: Date;
}

const inquirySchema = new Schema<IInquiry>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    productTitleSnapshot: { type: String, required: true, maxlength: 200 },
    vendorId: { type: Schema.Types.ObjectId, ref: 'VendorProfile', default: null, index: true },
    ownershipType: { type: String, enum: ['vendor', 'admin'], required: true },
    visitorId: { type: String, required: true, index: true },
    customerName: { type: String, required: true, trim: true, maxlength: 120 },
    customerPhone: { type: String, trim: true, maxlength: 30 },
    customerEmail: { type: String, trim: true, lowercase: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 3000 },
    status: { type: String, enum: ['new', 'replied', 'closed', 'spam'], default: 'new', index: true },
    vendorReply: { type: String, trim: true, maxlength: 3000 },
    repliedAt: { type: Date },
    repliedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    source: {
      type: String,
      enum: ['product_page', 'offline_chat_fallback'],
      default: 'product_page',
    },
  },
  { timestamps: true, collection: 'inquiries' }
);

inquirySchema.index({ vendorId: 1, status: 1, createdAt: -1 });

export const InquiryModel = mongoose.model<IInquiry>('Inquiry', inquirySchema);
