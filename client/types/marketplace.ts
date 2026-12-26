export interface CategoryItem {
  _id: string;
  name: string;
  nameBn?: string;
  slug: string;
  parentId?: string | null;
  description?: string;
  imageUrl?: string;
  isFeatured?: boolean;
  seoTitle?: string;
  seoDescription?: string;
  children?: CategoryItem[];
}

export interface VendorSummary {
  _id: string;
  businessName: string;
  slug: string;
  district?: string;
  area?: string;
  address?: string;
  description?: string;
  logoUrl?: string;
  publicContactPhone?: string;
  publicContactEmail?: string;
  whatsapp?: string;
  businessHours?: string;
  showPublicContact?: boolean;
  isPopular?: boolean;
  approvedProductCount?: number;
}

export interface SellerInfo {
  name: string;
  mobile: string;
  email?: string;
  whatsapp?: string;
  messenger?: string;
}

export interface ProductImageItem {
  url: string;
  key?: string;
  alt?: string;
  type?: 'image' | 'video';
  videoId?: string;
  isMain?: boolean;
  variants?: {
    thumb?: string;
    medium?: string;
  };
}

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

export interface PublicStockVariant {
  _id?: string;
  label: string;
  color?: string;
  inStock: boolean;
}

export interface ProductItem {
  _id: string;
  title: string;
  titleBn?: string;
  slug: string;
  shortDescription: string;
  description: string;
  categoryId: CategoryItem | string;
  subcategoryId?: CategoryItem | string | null;
  categoryTrail?: CategoryItem[];
  vendorId?: VendorSummary | null;
  sellerInfo?: SellerInfo | null;
  ownershipType: 'vendor' | 'admin';
  condition?: ProductCondition;
  listingType?: ListingType;
  priceType: 'fixed' | 'starting' | 'on_request';
  price?: number | null;
  discountType?: 'percent' | 'fixed';
  discountValue?: number | null;
  discountPercent?: number | null;
  currency: 'BDT';
  specifications?: Record<string, string>;
  images: ProductImageItem[];
  availability: 'in_stock' | 'out_of_stock' | 'made_to_order' | 'discontinued';
  inventoryQuantity?: number | null;
  stockOptionType?: StockOptionType;
  stockVariants?: PublicStockVariant[];
  searchKeywords?: string[];
  seoTitle?: string;
  seoDescription?: string;
  deliveryAvailable?: boolean;
  hasWarranty?: boolean;
  warrantyDays?: number | null;
  locationDivision?: string;
  locationDistrict?: string;
  streetAddress?: string;
  publishedAt?: string;
  expiresAt?: string | null;
  recommendationMeta?: {
    score: number;
    reasons: string[];
  };
}

export interface PromotionItem {
  _id: string;
  title?: string;
  titleBn?: string;
  subtitle?: string;
  subtitleBn?: string;
  badgeText?: string;
  imageUrl?: string;
  targetUrl: string;
  placement: 'hero' | 'mid_banner' | 'sidebar';
}
