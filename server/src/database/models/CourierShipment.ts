import mongoose, { Schema, Document, Types } from 'mongoose';

export type ShipmentStatus =
  | 'pending_config'
  | 'created'
  | 'in_transit'
  | 'delivered'
  | 'cancelled'
  | 'failed';

export interface ICourierShipment extends Document {
  provider: string;
  idempotencyKey: string;
  referenceType: 'inquiry' | 'manual';
  referenceId?: string;
  productId?: Types.ObjectId | null;
  vendorId?: Types.ObjectId | null;
  createdBy: Types.ObjectId;
  recipientName: string;
  recipientPhone: string;
  recipientAddress: string;
  recipientDistrict: string;
  codAmount: number;
  weightKg: number;
  note?: string;
  trackingCode?: string;
  consignmentId?: string;
  status: ShipmentStatus;
  statusHistory: { status: string; message: string; timestamp: Date }[];
  lastError?: string;
  createdAt: Date;
  updatedAt: Date;
}

const courierShipmentSchema = new Schema<ICourierShipment>(
  {
    provider: { type: String, required: true },
    idempotencyKey: { type: String, required: true, unique: true, index: true },
    referenceType: { type: String, enum: ['inquiry', 'manual'], required: true },
    referenceId: { type: String },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', default: null },
    vendorId: { type: Schema.Types.ObjectId, ref: 'VendorProfile', default: null, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    recipientName: { type: String, required: true, maxlength: 120 },
    recipientPhone: { type: String, required: true, maxlength: 30 },
    recipientAddress: { type: String, required: true, maxlength: 400 },
    recipientDistrict: { type: String, required: true, maxlength: 80 },
    codAmount: { type: Number, default: 0, min: 0 },
    weightKg: { type: Number, default: 0.5, min: 0.1 },
    note: { type: String, maxlength: 500 },
    trackingCode: { type: String, index: true },
    consignmentId: { type: String },
    status: {
      type: String,
      enum: ['pending_config', 'created', 'in_transit', 'delivered', 'cancelled', 'failed'],
      default: 'created',
      index: true,
    },
    statusHistory: {
      type: [
        {
          status: { type: String, required: true },
          message: { type: String, required: true },
          timestamp: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    lastError: { type: String, maxlength: 500 },
  },
  { timestamps: true, collection: 'courier_shipments' }
);

export const CourierShipmentModel = mongoose.model<ICourierShipment>(
  'CourierShipment',
  courierShipmentSchema
);
