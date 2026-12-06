import mongoose, { Schema, Document } from 'mongoose';

export interface IAnonymousSession extends Document {
  sessionId: string;
  visitorId: string;
  searchHistory: { normalizedQuery: string; timestamp: Date }[];
  startedAt: Date;
  lastActivityAt: Date;
  expiresAt: Date;
}

const anonymousSessionSchema = new Schema<IAnonymousSession>(
  {
    sessionId: { type: String, required: true, unique: true, index: true },
    visitorId: { type: String, required: true, index: true },
    searchHistory: {
      type: [
        {
          normalizedQuery: { type: String, required: true },
          timestamp: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    startedAt: { type: Date, default: Date.now },
    lastActivityAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { collection: 'anonymous_sessions' }
);

export const AnonymousSessionModel = mongoose.model<IAnonymousSession>(
  'AnonymousSession',
  anonymousSessionSchema
);
