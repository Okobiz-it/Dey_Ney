import mongoose, { Schema, Document } from 'mongoose';

export interface IPromotion extends Document {
  title?: string;
  titleBn?: string;
  subtitle?: string;
  subtitleBn?: string;
  badgeText?: string;
  imageUrl?: string;
  targetUrl: string;
  placement: 'hero' | 'mid_banner' | 'sidebar';
  displayOrder: number;
  isActive: boolean;
  startsAt?: Date;
  endsAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const promotionSchema = new Schema<IPromotion>(
  {
    title: { type: String, default: '', trim: true, maxlength: 160 },
    titleBn: { type: String, trim: true, maxlength: 160 },
    subtitle: { type: String, trim: true, maxlength: 300 },
    subtitleBn: { type: String, trim: true, maxlength: 300 },
    badgeText: { type: String, trim: true, maxlength: 50 },
    imageUrl: { type: String, trim: true },
    targetUrl: { type: String, default: '/', trim: true },
    placement: { type: String, enum: ['hero', 'mid_banner', 'sidebar'], default: 'hero', index: true },
    displayOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
    startsAt: { type: Date },
    endsAt: { type: Date },
  },
  { timestamps: true, collection: 'promotions' }
);

export const PromotionModel = mongoose.model<IPromotion>('Promotion', promotionSchema);
