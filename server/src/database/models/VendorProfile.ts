import mongoose, { Schema, Document, Types } from 'mongoose';

export type VendorStatus = 'pending' | 'active' | 'suspended' | 'rejected';

export interface IVendorProfile extends Document {
  userId: Types.ObjectId;
  businessName: string;
  slug: string;
  contactPerson: string;
  email: string;
  phone: string;
  district: string;
  area?: string;
  address?: string;
  description?: string;
  logoUrl?: string;
  publicContactPhone?: string;
  publicContactEmail?: string;
  whatsapp?: string;
  businessHours?: string;
  showPublicContact: boolean;
  status: VendorStatus;
  rejectionReason?: string;
  approvedBy?: Types.ObjectId;
  approvedAt?: Date;
  isPopular: boolean;
  approvedProductCount: number;
  inquiryCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const vendorProfileSchema = new Schema<IVendorProfile>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    businessName: { type: String, required: true, trim: true, maxlength: 150 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    contactPerson: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    phone: { type: String, required: true, trim: true },
    district: { type: String, required: true, trim: true, default: 'Dhaka', index: true },
    area: { type: String, trim: true, maxlength: 120 },
    address: { type: String, trim: true, maxlength: 300 },
    description: { type: String, trim: true, maxlength: 2000 },
    logoUrl: { type: String, trim: true },
    publicContactPhone: { type: String, trim: true },
    publicContactEmail: { type: String, trim: true, lowercase: true },
    whatsapp: { type: String, trim: true },
    businessHours: { type: String, trim: true, maxlength: 150 },
    showPublicContact: { type: Boolean, default: true },
    status: {
      type: String,
      enum: ['pending', 'active', 'suspended', 'rejected'],
      default: 'pending',
      index: true,
    },
    rejectionReason: { type: String, trim: true, maxlength: 500 },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    isPopular: { type: Boolean, default: false, index: true },
    approvedProductCount: { type: Number, default: 0, min: 0 },
    inquiryCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true, collection: 'vendor_profiles' }
);

vendorProfileSchema.index({ businessName: 'text', description: 'text', district: 'text' });

export const VendorProfileModel = mongoose.model<IVendorProfile>('VendorProfile', vendorProfileSchema);
