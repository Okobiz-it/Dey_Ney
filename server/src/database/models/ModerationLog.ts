import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IProductModerationLog extends Document {
  productId: Types.ObjectId;
  vendorId?: Types.ObjectId | null;
  action:
    | 'submitted'
    | 'approved'
    | 'rejected'
    | 'revision_submitted'
    | 'revision_approved'
    | 'revision_rejected'
    | 'renewal_requested'
    | 'renewal_approved'
    | 'renewal_rejected'
    | 'suspended'
    | 'archived'
    | 'admin_published';
  actorId: Types.ObjectId;
  actorRole: string;
  reason?: string;
  previousStatus?: string;
  newStatus?: string;
  createdAt: Date;
}

const moderationLogSchema = new Schema<IProductModerationLog>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    vendorId: { type: Schema.Types.ObjectId, ref: 'VendorProfile', default: null },
    action: {
      type: String,
      enum: [
        'submitted',
        'approved',
        'rejected',
        'revision_submitted',
        'revision_approved',
        'revision_rejected',
        'renewal_requested',
        'renewal_approved',
        'renewal_rejected',
        'suspended',
        'archived',
        'admin_published',
      ],
      required: true,
    },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    actorRole: { type: String, required: true },
    reason: { type: String, maxlength: 1000 },
    previousStatus: { type: String },
    newStatus: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'product_moderation_logs' }
);

moderationLogSchema.index({ productId: 1, createdAt: -1 });

export const ProductModerationLogModel = mongoose.model<IProductModerationLog>(
  'ProductModerationLog',
  moderationLogSchema
);
