import mongoose, { Document, Schema, Types } from 'mongoose';

export type LegalPageSlug = 'privacy' | 'terms';

export interface LegalLocaleContent {
  eyebrow: string;
  title: string;
  updated: string;
  intro: string;
  content: string;
}

export interface ILegalPage extends Document {
  slug: LegalPageSlug;
  en: LegalLocaleContent;
  bn: LegalLocaleContent;
  updatedBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const LegalLocaleSchema = new Schema<LegalLocaleContent>(
  {
    eyebrow: { type: String, required: true, trim: true, maxlength: 120 },
    title: { type: String, required: true, trim: true, maxlength: 240 },
    updated: { type: String, required: true, trim: true, maxlength: 120 },
    intro: { type: String, trim: true, default: '', maxlength: 2000 },
    content: { type: String, required: true, default: '', maxlength: 100000 },
  },
  { _id: false }
);

const LegalPageSchema = new Schema<ILegalPage>(
  {
    slug: {
      type: String,
      enum: ['privacy', 'terms'],
      required: true,
      unique: true,
      index: true,
    },
    en: { type: LegalLocaleSchema, required: true },
    bn: { type: LegalLocaleSchema, required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, collection: 'legal_pages' }
);

export const LegalPageModel = mongoose.model<ILegalPage>('LegalPage', LegalPageSchema);
