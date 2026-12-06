import mongoose, { Schema, Document } from 'mongoose';

export interface CategoryAffinityEntry {
  categoryId: string;
  interestScore: number;
  lastInteractedAt: Date;
}

export interface RecentSearchEntry {
  normalizedQuery: string;
  timestamp: Date;
}

export interface RecentProductViewEntry {
  productId: string;
  categoryId: string;
  vendorId?: string;
  price?: number | null;
  viewCount: number;
  timestamp: Date;
}

export interface VendorInteractionEntry {
  vendorId: string;
  score: number;
  timestamp: Date;
}

export interface IVisitorPreferenceProfile extends Document {
  visitorId: string;
  preferredCategories: CategoryAffinityEntry[];
  preferredAttributes: Map<string, number>;
  recentSearches: RecentSearchEntry[];
  recentProductViews: RecentProductViewEntry[];
  recentVendorInteractions: VendorInteractionEntry[];
  totalSignalCount: number;
  updatedAt: Date;
}

const visitorPreferenceProfileSchema = new Schema<IVisitorPreferenceProfile>(
  {
    visitorId: { type: String, required: true, unique: true, index: true },
    preferredCategories: {
      type: [
        {
          categoryId: { type: String, required: true },
          interestScore: { type: Number, default: 0 },
          lastInteractedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    preferredAttributes: { type: Map, of: Number, default: {} },
    recentSearches: {
      type: [
        {
          normalizedQuery: { type: String, required: true },
          timestamp: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    recentProductViews: {
      type: [
        {
          productId: { type: String, required: true },
          categoryId: { type: String, required: true },
          vendorId: { type: String },
          price: { type: Number, default: null },
          viewCount: { type: Number, default: 1 },
          timestamp: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    recentVendorInteractions: {
      type: [
        {
          vendorId: { type: String, required: true },
          score: { type: Number, default: 0 },
          timestamp: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    totalSignalCount: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: false, updatedAt: true }, collection: 'visitor_preference_profiles' }
);

export const VisitorPreferenceProfileModel = mongoose.model<IVisitorPreferenceProfile>(
  'VisitorPreferenceProfile',
  visitorPreferenceProfileSchema
);
