import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IInventoryLog extends Document {
  productId: Types.ObjectId;
  actorId: Types.ObjectId;
  actorRole: string;
  previousQuantity?: number | null;
  newQuantity?: number | null;
  previousAvailability: string;
  newAvailability: string;
  reason?: string;
  createdAt: Date;
}

const inventoryLogSchema = new Schema<IInventoryLog>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    actorRole: { type: String, required: true },
    previousQuantity: { type: Number, default: null },
    newQuantity: { type: Number, default: null },
    previousAvailability: { type: String, required: true },
    newAvailability: { type: String, required: true },
    reason: { type: String, maxlength: 400 },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'inventory_logs' }
);

inventoryLogSchema.index({ productId: 1, createdAt: -1 });

export const InventoryLogModel = mongoose.model<IInventoryLog>('InventoryLog', inventoryLogSchema);
