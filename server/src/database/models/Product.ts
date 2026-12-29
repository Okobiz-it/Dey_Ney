import mongoose, { Schema, Document, Types } from 'mongoose';

export type ProductStatus =
  | 'draft'
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'archived'
  | 'suspended';

export type PriceType = 'fixed' | 'starting' | 'on_request';
export type AvailabilityStatus = 'in_stock' | 'out_of_stock' | 'made_to_order' | 'discontinued';
export type OwnershipType = 'vendor' | 'admin';
export type ProductCondition = 'new' | 'like_new' | 'good' | 'fair' | 'used';
export type ListingType = 'sell' | 'deal' | 'donate';
export type StockOptionType =
  | 'simple'
  | 'size'
  | 'color'
  | 'size_color'
  | 'weight'
  | 'weight_color'
  | 'year'
  | 'year_color'
  | 'volume'
  | 'pack'
  | 'custom';

export interface StockVariant {
  _id?: Types.ObjectId;
  label: string;
  color?: string;
  quantity: number;
}

export interface SellerInfo {
  name: string;
  mobile: string;
  email?: string;
  whatsapp?: string;
  messenger?: string;
}

export function addTwoMonths(from: Date = new Date()): Date {
  const next = new Date(from.getTime());
  next.setMonth(next.getMonth() + 2);
  return next;
}

export interface ProductImage {
  url: string;
  key?: string;
  alt?: string;
  type?: 'image' | 'video';
  videoId?: string;
  isMain: boolean;
  variants?: {
    thumb?: string;
    medium?: string;
  };
}

export interface ProductRevisionSnapshot {
  title: string;
  titleBn?: string;
  shortDescription: string;
  description: string;
  categoryId: Types.ObjectId;
  subcategoryId?: Types.ObjectId | null;
  priceType: PriceType;
  price?: number | null;
  listingType?: ListingType;
  condition?: ProductCondition;
  discountType?: 'percent' | 'fixed';
  discountValue?: number | null;
  discountPercent?: number | null;
  deliveryAvailable?: boolean;
  hasWarranty?: boolean;
  warrantyDays?: number | null;
  locationDivision?: string;
  locationDistrict?: string;
  streetAddress?: string;
  specifications: Record<string, string>;
  images: ProductImage[];
  searchKeywords: string[];
  seoTitle?: string;
  seoDescription?: string;
  submittedAt: Date;
}

export interface IProduct extends Document {
  title: string;
  titleBn?: string;
  slug: string;
  shortDescription: string;
  description: string;
  categoryId: Types.ObjectId;
  subcategoryId?: Types.ObjectId | null;
  vendorId?: Types.ObjectId | null;
  ownershipType: OwnershipType;
  priceType: PriceType;
  price?: number | null;
  discountType?: 'percent' | 'fixed';
  discountValue?: number | null;
  discountPercent?: number | null;
  currency: 'BDT';
  specifications: Map<string, string>;
  images: ProductImage[];
  availability: AvailabilityStatus;
  inventoryQuantity?: number | null;
  stockOptionType?: StockOptionType;
  stockVariants?: StockVariant[];
  lowStockThreshold: number;
  searchKeywords: string[];
  seoTitle?: string;
  seoDescription?: string;
  status: ProductStatus;
  rejectionReason?: string;
  approvedBy?: Types.ObjectId;
  approvedAt?: Date;
  publishedAt?: Date;
  pendingRevision?: ProductRevisionSnapshot | null;
  hasPendingRevision: boolean;
  pendingRenewal: boolean;
  renewalRequestedAt?: Date | null;
  viewCount: number;
  clickCount: number;
  inquiryCount: number;
  chatCount: number;
  popularityScore: number;
  isFeatured: boolean;
  isPromoted: boolean;
  deliveryAvailable: boolean;
  hasWarranty: boolean;
  warrantyDays?: number | null;
  locationDivision?: string;
  locationDistrict?: string;
  streetAddress?: string;
  condition: ProductCondition;
  listingType: ListingType;
  sellerInfo?: SellerInfo | null;
  productCode?: string | null;
  managePasswordHash?: string | null;
  submittedByVisitorId?: string | null;
  seenByAdmin?: boolean;
  expiresAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const sellerInfoSchema = new Schema<SellerInfo>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    mobile: { type: String, required: true, trim: true, maxlength: 30 },
    email: { type: String, trim: true, maxlength: 140 },
    whatsapp: { type: String, trim: true, maxlength: 40 },
    messenger: { type: String, trim: true, maxlength: 200 },
  },
  { _id: false }
);

const productImageSchema = new Schema<ProductImage>(
  {
    url: { type: String, required: true },
    key: { type: String },
    alt: { type: String, maxlength: 200 },
    type: { type: String, enum: ['image', 'video'], default: 'image' },
    videoId: { type: String, maxlength: 20 },
    isMain: { type: Boolean, default: false },
    variants: {
      thumb: { type: String },
      medium: { type: String },
    },
  },
  { _id: false }
);

const stockVariantSchema = new Schema<StockVariant>(
  {
    label: { type: String, required: true, trim: true, maxlength: 80 },
    color: { type: String, trim: true, maxlength: 60 },
    quantity: { type: Number, required: true, min: 0, default: 0 },
  },
  { _id: true }
);

const productSchema = new Schema<IProduct>(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    titleBn: { type: String, trim: true, maxlength: 220 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    shortDescription: { type: String, default: '', trim: true, maxlength: 400 },
    description: { type: String, required: true, trim: true, maxlength: 10000 },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    subcategoryId: { type: Schema.Types.ObjectId, ref: 'Category', default: null, index: true },
    vendorId: { type: Schema.Types.ObjectId, ref: 'VendorProfile', default: null, index: true },
    ownershipType: { type: String, enum: ['vendor', 'admin'], required: true, index: true },
    priceType: { type: String, enum: ['fixed', 'starting', 'on_request'], default: 'fixed' },
    price: { type: Number, min: 0, default: null, index: true },
    currency: { type: String, default: 'BDT' },
    specifications: { type: Map, of: String, default: {} },
    images: { type: [productImageSchema], default: [] },
    availability: {
      type: String,
      enum: ['in_stock', 'out_of_stock', 'made_to_order', 'discontinued'],
      default: 'in_stock',
      index: true,
    },
    inventoryQuantity: { type: Number, min: 0, default: null },
    stockOptionType: {
      type: String,
      enum: [
        'simple',
        'size',
        'color',
        'size_color',
        'weight',
        'weight_color',
        'year',
        'year_color',
        'volume',
        'pack',
        'custom',
      ],
      default: 'simple',
    },
    stockVariants: { type: [stockVariantSchema], default: [] },
    lowStockThreshold: { type: Number, min: 0, default: 5 },
    searchKeywords: { type: [String], default: [] },
    seoTitle: { type: String, trim: true, maxlength: 160 },
    seoDescription: { type: String, trim: true, maxlength: 320 },
    status: {
      type: String,
      enum: ['draft', 'pending_review', 'approved', 'rejected', 'archived', 'suspended'],
      default: 'draft',
      index: true,
    },
    rejectionReason: { type: String, trim: true, maxlength: 1000 },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    publishedAt: { type: Date, index: true },
    pendingRevision: { type: Schema.Types.Mixed, default: null },
    hasPendingRevision: { type: Boolean, default: false, index: true },
    pendingRenewal: { type: Boolean, default: false, index: true },
    renewalRequestedAt: { type: Date, default: null },
    viewCount: { type: Number, default: 0, min: 0 },
    clickCount: { type: Number, default: 0, min: 0 },
    inquiryCount: { type: Number, default: 0, min: 0 },
    chatCount: { type: Number, default: 0, min: 0 },
    popularityScore: { type: Number, default: 0, index: true },
    isFeatured: { type: Boolean, default: false, index: true },
    isPromoted: { type: Boolean, default: false },
    deliveryAvailable: { type: Boolean, default: true },
    hasWarranty: { type: Boolean, default: false },
    warrantyDays: { type: Number, min: 1, max: 3650, default: null },
    locationDivision: { type: String, trim: true, index: true },
    locationDistrict: { type: String, trim: true, index: true },
    streetAddress: { type: String, trim: true, maxlength: 300 },
    condition: {
      type: String,
      enum: ['new', 'like_new', 'good', 'fair', 'used'],
      default: 'new',
      index: true,
    },
    listingType: {
      type: String,
      enum: ['sell', 'deal', 'donate'],
      default: 'sell',
      index: true,
    },
    discountType: {
      type: String,
      enum: ['percent', 'fixed'],
      default: 'percent',
    },
    discountValue: { type: Number, default: 0, min: 0 },
    discountPercent: { type: Number, default: 0, min: 0, max: 99, index: true },
    sellerInfo: { type: sellerInfoSchema, default: null },
    productCode: { type: String, trim: true, uppercase: true, unique: true, sparse: true, index: true },
    managePasswordHash: { type: String, default: null, select: false },
    submittedByVisitorId: { type: String, default: null, index: true },
    seenByAdmin: { type: Boolean, default: false, index: true },
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'products' }
);

// Standard non-TTL index so our scheduled cleanup job archives expired listings
// and deletes their Cloudinary/disk images cleanly without MongoDB silently orphaning assets.
productSchema.index({ expiresAt: 1 });

productSchema.index({ status: 1, categoryId: 1, publishedAt: -1 });
productSchema.index({ status: 1, expiresAt: 1, publishedAt: -1 });
productSchema.index({ status: 1, discountPercent: -1, discountValue: -1 });
productSchema.index({ ownershipType: 1, status: 1, updatedAt: -1 });
productSchema.index({ status: 1, vendorId: 1, updatedAt: -1 });
productSchema.index({ status: 1, availability: 1, price: 1 });
productSchema.index({ status: 1, popularityScore: -1 });
productSchema.index(
  { title: 'text', titleBn: 'text', shortDescription: 'text', description: 'text', searchKeywords: 'text' },
  { weights: { title: 10, titleBn: 8, searchKeywords: 6, shortDescription: 4, description: 2 } }
);

export const ProductModel = mongoose.model<IProduct>('Product', productSchema);
