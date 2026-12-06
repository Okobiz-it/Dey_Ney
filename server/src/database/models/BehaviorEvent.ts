import mongoose, { Schema, Document, Types } from 'mongoose';

export type BehaviorEventType =
  | 'product_impression'
  | 'product_click'
  | 'product_view'
  | 'product_dwell'
  | 'search'
  | 'filter_applied'
  | 'sort_changed'
  | 'category_view'
  | 'vendor_view'
  | 'contact_click'
  | 'chat_open'
  | 'inquiry_submitted'
  | 'recommendation_impression'
  | 'recommendation_click';

export interface IBehaviorEvent extends Document {
  eventId: string;
  visitorId: string;
  sessionId: string;
  eventType: BehaviorEventType;
  productId?: Types.ObjectId | null;
  categoryId?: Types.ObjectId | null;
  vendorId?: Types.ObjectId | null;
  normalizedQuery?: string;
  sourceSection?: string;
  dwellMs?: number;
  isBounce?: boolean;
  metadata?: Record<string, string | number | boolean>;
  createdAt: Date;
  expiresAt: Date;
}

const behaviorEventSchema = new Schema<IBehaviorEvent>(
  {
    eventId: { type: String, required: true, unique: true, index: true },
    visitorId: { type: String, required: true, index: true },
    sessionId: { type: String, required: true, index: true },
    eventType: {
      type: String,
      enum: [
        'product_impression',
        'product_click',
        'product_view',
        'product_dwell',
        'search',
        'filter_applied',
        'sort_changed',
        'category_view',
        'vendor_view',
        'contact_click',
        'chat_open',
        'inquiry_submitted',
        'recommendation_impression',
        'recommendation_click',
      ],
      required: true,
      index: true,
    },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', default: null, index: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', default: null, index: true },
    vendorId: { type: Schema.Types.ObjectId, ref: 'VendorProfile', default: null },
    normalizedQuery: { type: String, maxlength: 200 },
    sourceSection: { type: String, maxlength: 80 },
    dwellMs: { type: Number, min: 0, max: 3600000 },
    isBounce: { type: Boolean, default: false },
    metadata: { type: Schema.Types.Mixed },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'behavior_events' }
);

behaviorEventSchema.index({ visitorId: 1, createdAt: -1 });
behaviorEventSchema.index({ eventType: 1, createdAt: -1 });

export const BehaviorEventModel = mongoose.model<IBehaviorEvent>('BehaviorEvent', behaviorEventSchema);
