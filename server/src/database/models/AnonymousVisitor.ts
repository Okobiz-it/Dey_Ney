import mongoose, { Schema, Document } from 'mongoose';

export interface IAnonymousVisitor extends Document {
  visitorId: string;
  trackingOptOut: boolean;
  consentUpdatedAt?: Date;
  firstSeenAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
}

const anonymousVisitorSchema = new Schema<IAnonymousVisitor>(
  {
    visitorId: { type: String, required: true, unique: true, index: true },
    trackingOptOut: { type: Boolean, default: false },
    consentUpdatedAt: { type: Date },
    firstSeenAt: { type: Date, default: Date.now },
    lastSeenAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { collection: 'anonymous_visitors' }
);

export const AnonymousVisitorModel = mongoose.model<IAnonymousVisitor>(
  'AnonymousVisitor',
  anonymousVisitorSchema
);
