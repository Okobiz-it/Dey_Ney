import mongoose, { Schema, Document, Types } from 'mongoose';

export type InquiryStatus = 'new' | 'replied' | 'closed' | 'spam';
export type InquiryEntryType = 'inquiry' | 'report';

export interface ReportedSellerSnapshot {
  name?: string;
  mobile?: string;
  whatsapp?: string;
  email?: string;
  district?: string;
}

export interface IInquiry extends Document {
  entryType: InquiryEntryType;
  reportReason?: string;
  reportedSeller?: ReportedSellerSnapshot;
  productId?: Types.ObjectId | null;
  productTitleSnapshot: string;
  vendorId?: Types.ObjectId | null;
  ownershipType: 'vendor' | 'admin';
  visitorId: string;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  message: string;
  status: InquiryStatus;
  seenByAdmin: boolean;
  vendorReply?: string;
  repliedAt?: Date;
  repliedBy?: Types.ObjectId;
  source: 'product_page' | 'offline_chat_fallback' | 'seller_report' | 'contact_page';
  createdAt: Date;
  updatedAt: Date;
}

const inquirySchema = new Schema<IInquiry>(
  {
    entryType: {
      type: String,
      enum: ['inquiry', 'report'],
      default: 'inquiry',
      index: true,
    },
    reportReason: { type: String, trim: true, maxlength: 160 },
    reportedSeller: {
      name: { type: String, trim: true, maxlength: 120 },
      mobile: { type: String, trim: true, maxlength: 30 },
      whatsapp: { type: String, trim: true, maxlength: 40 },
      email: { type: String, trim: true, maxlength: 160 },
      district: { type: String, trim: true, maxlength: 80 },
    },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: false, default: null, index: true },
    productTitleSnapshot: { type: String, required: true, maxlength: 200 },
    vendorId: { type: Schema.Types.ObjectId, ref: 'VendorProfile', default: null, index: true },
    ownershipType: { type: String, enum: ['vendor', 'admin'], required: true },
    visitorId: { type: String, required: true, index: true },
    customerName: { type: String, required: true, trim: true, maxlength: 120 },
    customerPhone: { type: String, trim: true, maxlength: 30 },
    customerEmail: { type: String, trim: true, lowercase: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 3000 },
    status: { type: String, enum: ['new', 'replied', 'closed', 'spam'], default: 'new', index: true },
    seenByAdmin: { type: Boolean, default: false, index: true },
    vendorReply: { type: String, trim: true, maxlength: 3000 },
    repliedAt: { type: Date },
    repliedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    source: {
      type: String,
      enum: ['product_page', 'offline_chat_fallback', 'seller_report', 'contact_page'],
      default: 'product_page',
    },
  },
  { timestamps: true, collection: 'inquiries' }
);

inquirySchema.index({ vendorId: 1, status: 1, createdAt: -1 });

export const InquiryModel = mongoose.model<IInquiry>('Inquiry', inquirySchema);
