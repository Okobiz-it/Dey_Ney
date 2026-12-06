import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IRecommendationConfig extends Document {
  key: string;
  signalWeights: {
    product_impression: number;
    product_click: number;
    product_view: number;
    product_dwell: number;
    repeat_product_view: number;
    search_click: number;
    category_view: number;
    vendor_view: number;
    chat_open: number;
    inquiry_submitted: number;
    immediate_bounce: number;
  };
  rankingWeights: {
    categoryAffinity: number;
    productSimilarity: number;
    searchRelevance: number;
    popularity: number;
    freshness: number;
    vendorQuality: number;
  };
  decayHalfLifeDays: number;
  maxPerVendorInTop10: number;
  minSignalsForPersonalization: number;
  updatedBy?: Types.ObjectId;
  updatedAt: Date;
}

export const DEFAULT_RECOMMENDATION_CONFIG = {
  signalWeights: {
    product_impression: 0,
    product_click: 1,
    product_view: 2,
    product_dwell: 1,
    repeat_product_view: 1.5,
    search_click: 3,
    category_view: 1.5,
    vendor_view: 1,
    chat_open: 3,
    inquiry_submitted: 5,
    immediate_bounce: -0.75,
  },
  rankingWeights: {
    categoryAffinity: 0.3,
    productSimilarity: 0.25,
    searchRelevance: 0.2,
    popularity: 0.1,
    freshness: 0.1,
    vendorQuality: 0.05,
  },
  decayHalfLifeDays: 7,
  maxPerVendorInTop10: 2,
  minSignalsForPersonalization: 2,
};

const recommendationConfigSchema = new Schema<IRecommendationConfig>(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    signalWeights: { type: Schema.Types.Mixed, required: true },
    rankingWeights: { type: Schema.Types.Mixed, required: true },
    decayHalfLifeDays: { type: Number, default: 7, min: 1, max: 90 },
    maxPerVendorInTop10: { type: Number, default: 2, min: 1, max: 10 },
    minSignalsForPersonalization: { type: Number, default: 2, min: 1, max: 20 },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: { createdAt: false, updatedAt: true }, collection: 'recommendation_configs' }
);

export const RecommendationConfigModel = mongoose.model<IRecommendationConfig>(
  'RecommendationConfig',
  recommendationConfigSchema
);
