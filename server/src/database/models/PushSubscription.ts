import { Schema, model, models, Types } from 'mongoose';

export interface IPushSubscription {
  userId: Types.ObjectId;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent?: string;
  createdAt: Date;
  updatedAt: Date;
}

const pushSubscriptionSchema = new Schema<IPushSubscription>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    endpoint: { type: String, required: true, unique: true },
    keys: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true },
    },
    userAgent: { type: String },
  },
  { timestamps: true }
);

export const PushSubscriptionModel =
  models.PushSubscription || model<IPushSubscription>('PushSubscription', pushSubscriptionSchema);

interface IWebPushConfig {
  key: string;
  publicKey: string;
  privateKey: string;
}

const webPushConfigSchema = new Schema<IWebPushConfig>(
  {
    key: { type: String, required: true, unique: true, default: 'vapid' },
    publicKey: { type: String, required: true },
    privateKey: { type: String, required: true },
  },
  { timestamps: true }
);

export const WebPushConfigModel =
  models.WebPushConfig || model<IWebPushConfig>('WebPushConfig', webPushConfigSchema);
