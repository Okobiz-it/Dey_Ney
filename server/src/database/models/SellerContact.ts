import mongoose, { Schema, Document } from 'mongoose';

export interface ISellerContact extends Document {
  name: string;
  mobile: string;
  whatsapp?: string;
  email?: string;
  messenger?: string;
  district: string;
  totalListings: number;
  approvedListings: number;
  lastListingTitle?: string;
  lastSubmittedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const sellerContactSchema = new Schema<ISellerContact>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    mobile: { type: String, required: true, unique: true, trim: true, maxlength: 30, index: true },
    whatsapp: { type: String, trim: true, maxlength: 40 },
    email: { type: String, trim: true, maxlength: 140 },
    messenger: { type: String, trim: true, maxlength: 200 },
    district: { type: String, trim: true, default: 'Dhaka', maxlength: 80 },
    totalListings: { type: Number, default: 1, min: 0 },
    approvedListings: { type: Number, default: 0, min: 0 },
    lastListingTitle: { type: String, trim: true, maxlength: 200 },
    lastSubmittedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true, collection: 'seller_contacts' }
);

export const SellerContactModel = mongoose.model<ISellerContact>(
  'SellerContact',
  sellerContactSchema
);
