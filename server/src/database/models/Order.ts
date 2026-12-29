import mongoose, { Document, Schema, Types } from 'mongoose';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'packed'
  | 'dispatched'
  | 'delivered'
  | 'cancelled';

export interface IOrder extends Document {
  orderNumber: string;
  productId?: Types.ObjectId | null;
  productTitle: string;
  variantId?: string | null;
  variantLabel?: string | null;
  variantColor?: string | null;
  variantOptionType?: string | null;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerDistrict: string;
  status: OrderStatus;
  paymentMethod: 'cod' | 'paid' | 'bkash';
  codAmount: number;
  bkashDetails?: {
    senderNumber: string;
    amount: number;
    transactionId: string;
    screenshotUrl?: string;
    verified?: boolean;
  } | null;
  weightKg: number;
  courierShipmentId?: Types.ObjectId | null;
  courierProvider?: 'steadfast' | 'pathao' | null;
  trackingCode?: string;
  courierStatus?: string;
  notes?: string;
  customerEmail?: string;
  customerDivision?: string;
  customerArea?: string;
  deliveryZone?: 'inside_dhaka' | 'outside_dhaka';
  deliveryFee?: number;
  seenByAdmin?: boolean;
  createdBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const OrderSchema = new Schema<IOrder>(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', default: null },
    productTitle: { type: String, required: true },
    variantId: { type: String, default: null },
    variantLabel: { type: String, trim: true, maxlength: 140, default: null },
    variantColor: { type: String, trim: true, maxlength: 60, default: null },
    variantOptionType: { type: String, trim: true, maxlength: 40, default: null },
    quantity: { type: Number, required: true, min: 1, default: 1 },
    unitPrice: { type: Number, required: true, min: 0, default: 0 },
    totalAmount: { type: Number, required: true, min: 0, default: 0 },
    customerName: { type: String, required: true },
    customerPhone: { type: String, required: true },
    customerAddress: { type: String, required: true },
    customerDistrict: { type: String, required: true, default: 'Dhaka' },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'packed', 'dispatched', 'delivered', 'cancelled'],
      default: 'pending',
      index: true,
    },
    paymentMethod: { type: String, enum: ['cod', 'paid', 'bkash'], default: 'cod' },
    codAmount: { type: Number, min: 0, default: 0 },
    bkashDetails: {
      type: new Schema(
        {
          senderNumber: { type: String, required: true, trim: true, maxlength: 30 },
          amount: { type: Number, required: true, min: 0 },
          transactionId: { type: String, required: true, trim: true, maxlength: 80 },
          screenshotUrl: { type: String, trim: true, maxlength: 500 },
          verified: { type: Boolean, default: false },
        },
        { _id: false }
      ),
      default: null,
    },
    weightKg: { type: Number, min: 0.1, default: 0.5 },
    courierShipmentId: { type: Schema.Types.ObjectId, ref: 'CourierShipment', default: null },
    courierProvider: { type: String, enum: ['steadfast', 'pathao', null], default: null },
    trackingCode: { type: String },
    courierStatus: { type: String },
    notes: { type: String },
    customerEmail: { type: String, trim: true, maxlength: 160 },
    customerDivision: { type: String, trim: true, maxlength: 60 },
    customerArea: { type: String, trim: true, maxlength: 120 },
    deliveryZone: { type: String, enum: ['inside_dhaka', 'outside_dhaka'] },
    deliveryFee: { type: Number, min: 0, default: 0 },
    seenByAdmin: { type: Boolean, default: false, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: false, default: null },
  },
  { timestamps: true }
);

OrderSchema.index({ createdAt: -1 });
OrderSchema.index({ status: 1, createdAt: -1 });
OrderSchema.index({ courierShipmentId: 1 });
OrderSchema.index({ trackingCode: 1 });

export const OrderModel = mongoose.model<IOrder>('Order', OrderSchema);