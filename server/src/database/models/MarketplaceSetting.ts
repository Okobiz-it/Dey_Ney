import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IMarketplaceSetting extends Document {
  key: string;
  siteName: string;
  siteTagline: string;
  supportEmail: string;
  supportPhone: string;
  requireVendorEmailVerification: boolean;
  autoApproveVendors: boolean;
  allowVendorCourierDispatch: boolean;
  behaviorRetentionDays: number;
  defaultDivision?: string;
  defaultDistrict?: string;
  defaultStreetAddress?: string;
  updatedBy?: Types.ObjectId;
  updatedAt: Date;
}

const marketplaceSettingSchema = new Schema<IMarketplaceSetting>(
  {
    key: { type: String, required: true, unique: true, default: 'global' },
    siteName: { type: String, default: 'BongoHaat' },
    siteTagline: { type: String, default: 'Trusted Bangladeshi Multivendor Marketplace' },
    supportEmail: { type: String, default: 'support@bongohaat.local' },
    supportPhone: { type: String, default: '+8801700000000' },
    requireVendorEmailVerification: { type: Boolean, default: true },
    autoApproveVendors: { type: Boolean, default: false },
    allowVendorCourierDispatch: { type: Boolean, default: false },
    behaviorRetentionDays: { type: Number, default: 90, min: 7, max: 365 },
    defaultDivision: { type: String, default: 'Dhaka', trim: true, maxlength: 80 },
    defaultDistrict: { type: String, default: 'Dhaka', trim: true, maxlength: 80 },
    defaultStreetAddress: { type: String, default: '', trim: true, maxlength: 300 },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: { createdAt: false, updatedAt: true }, collection: 'marketplace_settings' }
);

export const MarketplaceSettingModel = mongoose.model<IMarketplaceSetting>(
  'MarketplaceSetting',
  marketplaceSettingSchema
);
